// Rod Rage's computer players. A bot works a set of rods: it reads the ball a reaction time late,
// slides a figure into its path, traps what it can, and shoots or passes. The levels differ in how
// quick, accurate and clever each of those is.
import { BALL_R as R, CHARGE_TIME, FH, FOOT_HY, FW, RODS, TICK, attackDir, type Team } from './constants';
import { bestOffset, fold, goalHalf, idleCmd, manY, type Ball, type Orders, type State } from './sim';

export const LEVELS = ['Easy', 'Medium', 'Hard', 'Legend'] as const;

interface Level {
	/** Rod speed (fraction of full), and how much slower on rods away from the ball. */
	speed: number;
	rest: number;
	/** Seconds behind the ball it plays. */
	react: number;
	/** How far off its positioning is. */
	err: number;
	/** Seconds it holds a trapped ball before doing something. */
	think: number;
	trap: number;
	aim: number;
	pass: number;
	/** Chance of a first-time hit on a ball rolling through. */
	snap: number;
}
const LEVEL: Level[] = [
	{ speed: 0.38, rest: 0.55, react: 0.32, err: 26, think: 0.6, trap: 0.05, aim: 0.05, pass: 0.05, snap: 0.04 },
	{ speed: 0.56, rest: 0.65, react: 0.2, err: 15, think: 0.42, trap: 0.3, aim: 0.4, pass: 0.15, snap: 0.14 },
	{ speed: 0.76, rest: 0.78, react: 0.12, err: 7, think: 0.28, trap: 0.6, aim: 0.75, pass: 0.28, snap: 0.3 },
	{ speed: 1, rest: 0.95, react: 0.05, err: 2.5, think: 0.16, trap: 0.88, aim: 0.97, pass: 0.34, snap: 0.5 }
];

interface Mind {
	err: number;
	errT: number;
	/** Seconds left holding the kick before letting go. */
	kick: number;
	cool: number;
	wait: number;
	aim: number;
	curl: number;
	/** Seconds left holding the trap. */
	trap: number;
	/** Decided about the ball now approaching. */
	judged: boolean;
}
type Seen = { x: number; y: number; vx: number; vy: number; id: number };

export class Bot {
	private minds: Mind[] = RODS.map(() => ({ err: 0, errT: 0, kick: 0, cool: 0, wait: 0, aim: 0, curl: 0, trap: 0, judged: false }));
	private history: Seen[][] = [];
	private skill: Level;
	constructor(
		readonly rods: number[],
		level: number
	) {
		this.skill = LEVEL[Math.max(0, Math.min(3, level))];
	}

	/** Fills in this bot's rods' orders for the step about to happen. */
	orders(s: State, out: Orders) {
		const L = this.skill;
		this.history.push(s.balls.map((b) => ({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, id: b.id })));
		const lag = Math.round(L.react / TICK);
		while (this.history.length > lag + 1) this.history.shift();
		const late = this.history[0];
		// What it thinks is happening now: the old sight, run forward (not past any bounce it missed).
		const balls = late.map((b) => {
			const t = (this.history.length - 1) * TICK * 0.8;
			return { ...b, x: Math.max(R, Math.min(FW - R, b.x + b.vx * t)), y: fold(b.y + b.vy * t).y };
		});
		let focus = this.rods[0];
		let near = Infinity;
		for (const i of this.rods)
			for (const b of s.balls) {
				const d = Math.abs(b.x - RODS[i].x);
				if (d < near) {
					near = d;
					focus = i;
				}
			}
		for (const i of this.rods) out[i] = this.rod(s, i, balls, i == focus);
	}

	private rod(s: State, i: number, balls: Seen[], focus: boolean) {
		const L = this.skill;
		const d = RODS[i];
		const dir = attackDir(d.team);
		const m = this.minds[i];
		const c = idleCmd();
		c.s = L.speed * (focus ? 1 : L.rest);
		m.cool = Math.max(0, m.cool - TICK);
		m.errT -= TICK;
		if (m.errT <= 0) {
			m.errT = 0.35 + Math.random() * 0.5;
			m.err = (Math.random() - 0.5) * 2 * L.err;
		}
		const held = s.balls.find((b) => b.hold?.rod == i);
		if (held) {
			m.trap = 0;
			c.y = s.rods[i].off;
			if (m.kick > 0) {
				m.kick -= TICK;
				c.k = m.kick > 0;
				c.aim = m.aim;
				c.curl = c.k ? 0 : m.curl;
				if (!c.k) m.cool = 0.3;
			} else if (m.wait <= 0) {
				m.wait = L.think * (0.6 + Math.random() * 0.9);
			} else if ((m.wait -= TICK) <= 0) {
				if (d.role != 'atk' && Math.random() < L.pass) c.a = Math.random() < 0.3 && d.men.length > 1 ? (Math.random() < 0.5 ? -2 : 2) : 1;
				else {
					m.aim = this.aim(s, i, held);
					m.curl = Math.random() < L.aim * 0.2 ? (Math.random() < 0.5 ? -1 : 1) : 0;
					m.kick = CHARGE_TIME * (0.45 + Math.random() * 0.55);
					c.k = true;
					c.aim = m.aim;
				}
			}
			return c;
		}
		m.wait = 0;
		let ball: Seen | null = null;
		let worth = Infinity;
		for (const b of balls) {
			const coming = (d.x - b.x) * b.vx > 0;
			const w = Math.abs(b.x - d.x) + (coming ? 0 : 90);
			if (w < worth) {
				worth = w;
				ball = b;
			}
		}
		if (!ball) {
			c.y = 0;
			return c;
		}
		const speed = Math.hypot(ball.vx, ball.vy);
		const until = (d.x - ball.x) / ball.vx;
		const coming = Number.isFinite(until) && until > 0;
		const y = coming && until < 1.6 ? fold(ball.y + ball.vy * until).y : fold(ball.y + ball.vy * 0.08).y;
		c.y = bestOffset(s, i, y + m.err).off;
		const ahead = (ball.x - d.x) * dir;
		let gap = Infinity;
		for (let k = 0; k < d.men.length; k++) gap = Math.min(gap, Math.abs(ball.y - manY(s, i, k)));
		if (!coming && Math.abs(ahead) > 70) m.judged = false;
		// Catch what's arriving: the better the bot, the later (and so firmer) it puts the trap on.
		if (coming && until < 0.09 + (1 - L.trap) * 0.2 + Math.random() * 0.06 && speed > 240 && !m.judged) {
			m.judged = true;
			if (Math.random() < L.trap) m.trap = 0.4;
		}
		if (m.kick > 0) {
			m.kick -= TICK;
			c.k = m.kick > 0;
			if (!c.k) m.cool = 0.28;
		} else if (m.cool <= 0 && ahead > -34 && ahead < 42 && gap < FOOT_HY + R - 3) {
			if (speed < 270 && m.trap <= 0) {
				if (Math.random() < L.trap * 0.75) m.trap = 0.7;
				else {
					m.kick = 0.1 + Math.random() * 0.45;
					c.k = true;
				}
			} else if (speed < 800 && ahead > -6 && m.trap <= 0 && Math.random() < L.snap * 0.12) {
				m.kick = 0.04;
				c.k = true;
			}
		}
		if (m.trap > 0) {
			m.trap -= TICK;
			c.t = true;
			if (Math.abs(ball.x - d.x) > 130) m.trap = 0;
		}
		return c;
	}

	/** Which way to send a trapped ball: past the other team's feet and into the goal. */
	private aim(s: State, i: number, b: Ball): number {
		const L = this.skill;
		if (Math.random() > L.aim) return (Math.random() - 0.5) * 1.3;
		const d = RODS[i];
		const dir = attackDir(d.team);
		const x0 = d.x + dir * 17;
		const gx = dir > 0 ? FW : 0;
		const foe = (1 - d.team) as Team;
		let best = 0;
		let top = -Infinity;
		for (const aim of [-0.95, -0.75, -0.55, -0.38, -0.22, -0.1, 0, 0.1, 0.22, 0.38, 0.55, 0.75, 0.95]) {
			const angle = aim * 0.92;
			const slope = Math.tan(angle) * dir;
			const at = (x: number) => fold(b.y + slope * (x - x0)).y;
			let clear = 30;
			RODS.forEach((o, n) => {
				if (o.team != foe || (o.x - x0) * dir <= 0) return;
				const y = at(o.x);
				for (let k = 0; k < o.men.length; k++) clear = Math.min(clear, Math.abs(y - manY(s, n, k)) - FOOT_HY - R);
			});
			const end = Math.abs(at(gx) - FH / 2);
			let score = clear * 1.4 + (end < goalHalf(s, foe) - R ? 46 : -end * 0.25) - Math.abs(aim) * 8 + Math.random() * 6;
			if (s.gold && Math.sign(at(gx) - FH / 2) == s.gold.h[foe]) score += 8;
			if (score > top) {
				top = score;
				best = aim;
			}
		}
		return best + (Math.random() - 0.5) * L.err * 0.004;
	}
}
