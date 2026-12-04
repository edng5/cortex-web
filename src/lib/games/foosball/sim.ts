// Rod Rage: the whole match as plain data and one fixed step. The same code runs single player in
// the browser, the online rooms on the server (which has the last word) and the online client's
// prediction of what the server is about to say.
//
// The ball: rolling friction and drag, side spin that curves its path (and fades), bounces off
// walls, ramps, posts and feet that trade spin for sideways speed. A foot is a block on the end of
// a swinging leg: the swing's speed and the rod's sideways speed both go into the ball, so striking
// while sliding sends it off at an angle with spin on it. A trapped ball is pinned to a foot and
// moves with it, until it's shot, passed, or the shot clock runs out.
import {
	AIM_RATE,
	BALL_R as R,
	CHARGE_TIME,
	CORNER,
	CURVE,
	FH,
	FOOT_HX,
	FOOT_HY,
	FW,
	GOAL_D,
	GOAL_W,
	HOLD_LIMIT,
	ITEMS,
	ITEM_KINDS,
	ITEM_R,
	LEG,
	MAX_SPEED,
	MAX_SPIN,
	PASS_UNDER,
	RODS,
	ROD_ACCEL,
	ROD_H,
	ROD_SPEED,
	SUBSTEPS,
	TEAM_RODS,
	TICK,
	WIN_GOALS,
	attackDir,
	type ItemKind,
	type Team
} from './constants';

/** A rod's swing. */
export const IDLE = 0;
export const COCK = 1;
export const STRIKE = 2;
export const RECOVER = 3;

export interface Rod {
	/** Slid this far from the middle (+ = towards the near wall). */
	off: number;
	v: number;
	/** Swing angle: 0 hanging down, + feet forwards (towards the other goal), - feet back. */
	phi: number;
	om: number;
	mode: number;
	charge: number;
	/** Seconds in this mode. */
	t: number;
	/** The kick button was down last step. */
	kh: boolean;
	power: number;
	aim: number;
	curl: number;
	/** Seconds the trap has been held (-1: not). */
	trap: number;
}

/** What a rod is told to do for one step. */
export interface Cmd {
	/** Slide: -1 towards the far wall … 1 towards the near one. */
	m: number;
	/** Or slide to this offset (mouse, touch, bots). */
	y: number | null;
	/** Kick held: winds up while true, strikes when let go. */
	k: boolean;
	/** Trap held. */
	t: boolean;
	/** Raise the rod. */
	l: boolean;
	/** One-off: 1 pass forwards, -1 pass back, -2 / 2 pass along the rod (up / down). */
	a: number;
	/** Shot angle: -1 up … 1 down. */
	aim: number;
	/** Curl on the shot: -1, 0 or 1. */
	curl: number;
	/** Raise by itself to let your own team's shots through. */
	al: boolean;
	/** Rod speed, as a fraction of full. */
	s: number;
}
export const idleCmd = (): Cmd => ({ m: 0, y: null, k: false, t: false, l: false, a: 0, aim: 0, curl: 0, al: true, s: 1 });
/** One per rod: an order, `null` to guard by itself, or 'coast' (someone else's rod, in prediction). */
export type Orders = (Cmd | null | 'coast')[];

export interface Hold {
	rod: number;
	man: number;
	/** Where the ball is pinned, from the rod (forwards) and from the figure (down the rod). */
	dx: number;
	dy: number;
	t: number;
	/** Sliding over from this figure on the same rod (-1: not). */
	from: number;
	slide: number;
}

export interface Ball {
	id: number;
	x: number;
	y: number;
	vx: number;
	vy: number;
	/** Side spin (rad/s). */
	w: number;
	/** How far it has turned (for drawing). */
	rot: number;
	hold: Hold | null;
	/** A rod it goes through for a moment (just let go by it). */
	ghost: number;
	ghostT: number;
	/** A pass on its way to a figure. */
	pass: { rod: number; man: number; t: number } | null;
	/** The rod that touched it last (-1: none yet). */
	touch: number;
	/** The rod that struck it last (-1: nobody's shot). */
	kick: number;
	/** Since that strike: wall bounces, a post, how far it has curved (radians). */
	walls: number;
	post: boolean;
	bend: number;
	/** The strike was a first-time hit on a team mate's pass. */
	one: boolean;
	/** Passes completed by one team in a row. */
	chain: number;
	fire: boolean;
	sup: boolean;
	/** Seconds nearly still. */
	idle: number;
	/** Who has got in the way of the last strike: the first outfield rod (-1: none), and the goalie. */
	stop: number;
	kept: boolean;
}

export interface Effects {
	/** Next kick is a fireball. */
	fire: number;
	/** Frozen. */
	ice: number;
	magnet: number;
	giant: number;
	turbo: number;
	/** A log guards this team's goal. */
	shield: number;
	/** This team's goal is wider. */
	wide: number;
}
export interface Item {
	id: number;
	kind: ItemKind;
	x: number;
	y: number;
	t: number;
}
export interface Stats {
	shots: number;
	passes: number;
	traps: number;
}
/** The finer points of a team's match, for the record book (kept only where the match is run). */
export interface Tally {
	/** Goals scored from each of its rods: goalie, defence, midfield, attack. */
	rods: [number, number, number, number];
	/** Own goals. */
	own: number;
	/** Goals into a golden corner (each worth two on the board). */
	gold: number;
	/** Shots coming at its goal that the goalie stopped, and that its other rods did. */
	saves: number;
	blocks: number;
	perfect: number;
	/** Power-ups picked up. */
	items: number;
	/** Longest run of passes. */
	chain: number;
	/** Hardest strike (table units a second). */
	top: number;
	/** Seconds the ball was theirs (the last to touch it). */
	hold: number;
	/** Skill shots made, by name. */
	skills: Record<string, number>;
}
export const emptyTally = (): Tally => ({ rods: [0, 0, 0, 0], own: 0, gold: 0, saves: 0, blocks: 0, perfect: 0, items: 0, chain: 0, top: 0, hold: 0, skills: {} });

export interface State {
	n: number;
	phase: 'serve' | 'play' | 'goal' | 'over';
	timer: number;
	score: [number, number];
	/** Who gets the next serve. */
	to: Team;
	rods: Rod[];
	balls: Ball[];
	items: Item[];
	fx: [Effects, Effects];
	/** 0–100: at 100 the next hard shot is a super shot. */
	hype: [number, number];
	/** Skill points. */
	pts: [number, number];
	stats: [Stats, Stats];
	/** (Online, only the final table carries it.) */
	tally?: [Tally, Tally];
	nextItem: number;
	/** Golden corners: which half of each team's goal counts double (-1 far, 1 near). */
	gold: { h: [number, number]; t: number } | null;
	nextGold: number;
	goals: number;
	arcade: boolean;
	winner: number;
	seed: number;
	id: number;
}

export type Ev =
	| { e: 'kick'; x: number; y: number; p: number; rod: number; fire: boolean; sup: boolean }
	| { e: 'tap'; x: number; y: number; v: number; rod: number }
	| { e: 'wall'; x: number; y: number; v: number }
	| { e: 'post'; x: number; y: number }
	| { e: 'trap'; x: number; y: number; rod: number; perfect: boolean }
	| { e: 'pass'; rod: number; along: boolean }
	| { e: 'goal'; team: Team; own: boolean; gold: boolean; x: number; y: number }
	| { e: 'skill'; team: Team; name: string; pts: number }
	| { e: 'item'; kind: ItemKind; x: number; y: number }
	| { e: 'got'; kind: ItemKind; team: Team; x: number; y: number }
	| { e: 'serve' }
	| { e: 'drop'; x: number; y: number; why: 'clock' | 'dead' }
	| { e: 'guard'; x: number; y: number }
	| { e: 'win'; team: Team };

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const toward = (v: number, to: number, by: number) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

function rnd(s: State): number {
	s.seed = (s.seed + 0x6d2b79f5) | 0;
	let t = s.seed;
	t = Math.imul(t ^ (t >>> 15), t | 1);
	t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const manY = (s: State, rod: number, man: number) => FH / 2 + s.rods[rod].off + RODS[rod].men[man];
export const goalHalf = (s: State, team: number) => (GOAL_W / 2) * (s.fx[team].wide > 0 ? 1.45 : 1);
/** Where a ball heading for `y` really ends up, bouncing off the side walls (and whether flipped). */
export function fold(y: number): { y: number; flip: number } {
	const span = FH - 2 * R;
	let u = (y - R) % (2 * span);
	if (u < 0) u += 2 * span;
	return u <= span ? { y: u + R, flip: 1 } : { y: 2 * span - u + R, flip: -1 };
}
/** The log guarding a goal (Goal Guard): its middle, as it sweeps across. */
export const logAt = (s: State, team: number) => ({ x: team == 0 ? 24 : FW - 24, y: FH / 2 + Math.sin(s.n * 0.045 + team * 2) * 52, half: 32 });
const newBall = (s: State, x: number, y: number, vx: number, vy: number): Ball => ({
	id: s.id++,
	x,
	y,
	vx,
	vy,
	w: 0,
	rot: 0,
	hold: null,
	ghost: -1,
	ghostT: 0,
	pass: null,
	touch: -1,
	kick: -1,
	walls: 0,
	post: false,
	bend: 0,
	one: false,
	chain: 0,
	fire: false,
	sup: false,
	idle: 0,
	stop: -1,
	kept: false
});

/** A new ball through the serving hole in a side wall, rolling to the serving team's midfield. */
export function serve(s: State, to: Team) {
	const far = rnd(s) < 0.5;
	const vx = (to == 0 ? -1 : 1) * (44 + rnd(s) * 30);
	const vy = (far ? 1 : -1) * (185 + rnd(s) * 45);
	s.balls = [newBall(s, FW / 2, far ? R + 1 : FH - R - 1, vx, vy)];
	s.to = to;
	s.phase = 'serve';
	s.timer = 1.3;
}

export function createState(opts: { goals?: number; arcade?: boolean; seed?: number } = {}): State {
	const fx = (): Effects => ({ fire: 0, ice: 0, magnet: 0, giant: 0, turbo: 0, shield: 0, wide: 0 });
	const s: State = {
		n: 0,
		phase: 'serve',
		timer: 0,
		score: [0, 0],
		to: 0,
		rods: RODS.map(() => ({ off: 0, v: 0, phi: 0, om: 0, mode: IDLE, charge: 0, t: 0, kh: false, power: 0, aim: 0, curl: 0, trap: -1 })),
		balls: [],
		items: [],
		fx: [fx(), fx()],
		hype: [0, 0],
		pts: [0, 0],
		stats: [
			{ shots: 0, passes: 0, traps: 0 },
			{ shots: 0, passes: 0, traps: 0 }
		],
		tally: [emptyTally(), emptyTally()],
		nextItem: 6,
		gold: null,
		nextGold: 18,
		goals: opts.goals ?? WIN_GOALS,
		arcade: opts.arcade ?? true,
		winner: -1,
		seed: opts.seed ?? (Math.random() * 0x7fffffff) | 0,
		id: 1
	};
	serve(s, rnd(s) < 0.5 ? 0 : 1);
	s.timer = 2.2;
	return s;
}

/** A rod nobody is working: it slides its nearest figure into the ball's way. */
export function guardCmd(s: State, i: number, strength: number): Cmd {
	const d = RODS[i];
	const c = idleCmd();
	c.s = strength;
	if (strength <= 0) return c;
	let ball: Ball | null = null;
	for (const b of s.balls) if (!ball || Math.abs(b.x - d.x) < Math.abs(ball.x - d.x)) ball = b;
	if (!ball) {
		c.y = 0;
		c.s = strength * 0.5;
		return c;
	}
	let y = ball.y;
	const t = (d.x - ball.x) / ball.vx;
	if (Number.isFinite(t) && t > 0 && t < 1.2) y = fold(ball.y + ball.vy * t).y;
	// A shot being wound up in front of it shows where it's pointed.
	c.y = bestOffset(s, i, threat(s, i)?.y ?? y).off;
	return c;
}

/** Where a ball let go from (x0, y0) at shot angle `aim`, attacking `dir`, crosses `x` (curl aside). */
export const shotAt = (x0: number, y0: number, aim: number, dir: number, x: number) => fold(y0 + Math.tan(clamp(aim, -1, 1) * 0.92) * (x - x0) * dir).y;

/** A shot the other team is winding up with a trapped ball, that rod `i` stands in the way of. */
export function threat(s: State, i: number): { b: Ball; y: number } | null {
	const d = RODS[i];
	for (const b of s.balls) {
		if (!b.hold) continue;
		const from = RODS[b.hold.rod];
		const r = s.rods[b.hold.rod];
		if (from.team == d.team || r.mode != COCK) continue;
		const dir = attackDir(from.team);
		const x0 = from.x + dir * 17;
		if ((d.x - x0) * dir > 0) return { b, y: shotAt(x0, b.y, r.aim, dir, d.x) };
	}
	return null;
}

/** The figure (and rod offset) that gets to `y` with the least sliding. */
export function bestOffset(s: State, i: number, y: number): { man: number; off: number } {
	const d = RODS[i];
	let best = { man: 0, off: 0 };
	let cost = Infinity;
	d.men.forEach((m, k) => {
		const want = y - FH / 2 - m;
		const off = clamp(want, -d.travel, d.travel);
		const c = Math.abs(off - s.rods[i].off) + Math.abs(want - off) * 8;
		if (c < cost) {
			cost = c;
			best = { man: k, off };
		}
	});
	return best;
}

/** Should this rod swing up to let its own team's shot through from behind? */
function letThrough(s: State, i: number): boolean {
	const d = RODS[i];
	const dir = attackDir(d.team);
	return s.balls.some((b) => {
		if (b.hold || b.touch < 0 || b.touch == i || RODS[b.touch].team != d.team || b.pass?.rod == i) return false;
		const ahead = (d.x - b.x) * dir;
		return b.vx * dir > 220 && ahead > -46 && ahead < 150;
	});
}

function touched(s: State, b: Ball, rod: number) {
	const team = RODS[rod].team;
	if (b.touch >= 0 && RODS[b.touch].team != team) b.chain = 0;
	if (b.pass && (b.pass.rod == rod || RODS[b.pass.rod].team != team)) b.pass = null;
	b.touch = rod;
	b.idle = 0;
}

function struck(s: State, b: Ball, rod: number, speed: number, fire: boolean, sup: boolean, out: Ev[]) {
	const team = RODS[rod].team;
	b.touch = rod;
	b.kick = rod;
	b.walls = 0;
	b.post = false;
	b.bend = 0;
	b.one = false;
	b.pass = null;
	b.fire = fire;
	b.sup = sup;
	b.idle = 0;
	b.stop = -1;
	b.kept = false;
	if (s.tally) s.tally[team].top = Math.max(s.tally[team].top, speed);
	if (fire) s.fx[team].fire = 0;
	if (sup) s.hype[team] = 0;
	s.stats[team].shots++;
	out.push({ e: 'kick', x: b.x, y: b.y, p: clamp(speed / 1700, 0, 1), rod, fire, sup });
}

const hype = (s: State, team: number, n: number) => (s.hype[team] = Math.min(100, s.hype[team] + n));
function noteSkill(s: State, team: number, name: string) {
	const t = s.tally?.[team];
	if (t) t.skills[name] = (t.skills[name] ?? 0) + 1;
}
function notePass(s: State, team: number, b: Ball) {
	b.chain++;
	b.stop = -1;
	b.kept = false;
	s.stats[team].passes++;
	if (s.tally) s.tally[team].chain = Math.max(s.tally[team].chain, b.chain);
}

/** The strike let go on a trapped ball: straight where it's aimed. */
function heldShot(s: State, i: number, b: Ball, out: Ev[]) {
	const d = RODS[i];
	const dir = attackDir(d.team);
	const r = s.rods[i];
	const fx = s.fx[d.team];
	const sup = s.arcade && s.hype[d.team] >= 100 && r.power > 0.55;
	const fire = fx.fire > 0;
	let speed = 520 + 1030 * r.power;
	if (fx.turbo > 0) speed *= 1.12;
	if (fire) speed *= 1.3;
	if (sup) speed = MAX_SPEED;
	speed = Math.min(speed, MAX_SPEED);
	const angle = clamp(r.aim, -1, 1) * 0.92;
	const h = b.hold!;
	b.x = d.x + dir * 17;
	b.y = clamp(manY(s, i, h.man) + h.dy, R, FH - R);
	b.vx = dir * Math.cos(angle) * speed;
	b.vy = Math.sin(angle) * speed;
	b.w = r.curl * dir * (30 + 22 * r.power);
	b.hold = null;
	b.ghost = i;
	b.ghostT = 0.16;
	struck(s, b, i, speed, fire, sup, out);
}

/** Pass a trapped ball: to the next figure along the rod, or to another of your rows. */
function pass(s: State, i: number, b: Ball, a: number, out: Ev[]) {
	const d = RODS[i];
	const dir = attackDir(d.team);
	const h = b.hold!;
	if (Math.abs(a) == 2) {
		const k = h.man + Math.sign(a);
		if (k >= 0 && k < d.men.length) {
			h.from = h.man;
			h.man = k;
			h.slide = 0.001;
			h.t = Math.max(0, h.t - 1);
		} else {
			// No figure that way: play it off the side wall and take it back (a one-two).
			b.vx = dir * 24;
			b.vy = Math.sign(a) * 640;
			b.hold = null;
			b.ghost = i;
			b.ghostT = 0.05;
			b.pass = { rod: i, man: h.man, t: 1.4 };
			b.kick = -1;
		}
		notePass(s, d.team, b);
		hype(s, d.team, 3);
		out.push({ e: 'pass', rod: i, along: true });
		return;
	}
	const row = TEAM_RODS[d.team];
	const j = row[row.indexOf(i) + a];
	if (j === undefined) return;
	const tx = RODS[j].x;
	let best: { man: number; aimY: number; score: number } | null = null;
	RODS[j].men.forEach((_, man) => {
		const ty = manY(s, j, man);
		// Straight there, or off either side wall.
		for (const aimY of [ty, 2 * R - ty, 2 * (FH - R) - ty]) {
			let clear = 40;
			RODS.forEach((o, n) => {
				if (o.team == d.team || (o.x - b.x) * (o.x - tx) >= 0 || Math.abs(s.rods[n].phi) > 0.9) return;
				const y = fold(b.y + ((aimY - b.y) * (o.x - b.x)) / (tx - b.x)).y;
				o.men.forEach((__, m) => (clear = Math.min(clear, Math.abs(y - manY(s, n, m)) - FOOT_HY - R)));
			});
			const score = clear - Math.atan2(Math.abs(aimY - b.y), Math.abs(tx - b.x)) * 20 - (aimY == ty ? 0 : 14);
			if (!best || score > best.score) best = { man, aimY, score };
		}
	});
	if (!best) return;
	const { man, aimY } = best as { man: number; aimY: number };
	const speed = a > 0 ? 740 : 540;
	const n = Math.hypot(tx - b.x, aimY - b.y) || 1;
	b.vx = ((tx - b.x) / n) * speed;
	b.vy = ((aimY - b.y) / n) * speed;
	b.w = 0;
	b.hold = null;
	b.ghost = i;
	b.ghostT = 0.2;
	b.pass = { rod: j, man, t: n / speed + 0.55 };
	b.touch = i;
	b.kick = -1;
	notePass(s, d.team, b);
	hype(s, d.team, 5);
	out.push({ e: 'pass', rod: i, along: false });
}

function stepRod(s: State, i: number, order: Cmd | 'coast', out: Ev[]) {
	const d = RODS[i];
	const r = s.rods[i];
	const fx = s.fx[d.team];
	if (fx.ice > 0) {
		r.v = 0;
		r.om = 0;
		return;
	}
	const coast = order === 'coast';
	const c: Cmd = coast ? { ...idleCmd(), k: r.kh, t: r.trap >= 0, aim: r.aim, curl: r.curl } : order;
	let held = s.balls.find((b) => b.hold?.rod == i) ?? null;
	const top = ROD_SPEED * (fx.turbo > 0 ? 1.35 : 1) * c.s;
	let want = coast ? r.v * 0.93 : c.y != null ? clamp((c.y - r.off) * 18, -top, top) : clamp(c.m, -1, 1) * top;
	if (held && r.mode == COCK) want = 0;
	r.v = toward(r.v, want, ROD_ACCEL * TICK);
	r.off += r.v * TICK;
	if (r.off > d.travel) {
		r.off = d.travel;
		r.v = Math.min(0, r.v);
	} else if (r.off < -d.travel) {
		r.off = -d.travel;
		r.v = Math.max(0, r.v);
	}
	r.trap = c.t ? (r.trap < 0 ? 0 : r.trap + TICK) : -1;
	if (c.a && held && held.hold!.from < 0 && s.phase == 'play') {
		pass(s, i, held, c.a, out);
		if (!held.hold) held = null;
	}
	r.t += TICK;
	if (c.k && !r.kh && (r.mode == IDLE || r.mode == RECOVER)) {
		r.mode = COCK;
		r.t = 0;
		r.charge = 0;
		r.aim = 0;
	}
	if (r.mode == COCK) {
		r.charge = Math.min(1, r.charge + TICK / CHARGE_TIME);
		// With the ball trapped, the angle swings across at a pace the other side can see and answer.
		r.aim = held ? toward(r.aim, c.aim, AIM_RATE * TICK) : c.aim;
		r.curl = c.curl;
		if (!c.k) {
			r.power = Math.max(0.15, r.charge);
			r.mode = STRIKE;
			r.t = 0;
			if (held) heldShot(s, i, held, out);
		}
	}
	r.kh = c.k;
	const before = r.phi;
	if (r.mode == COCK) r.phi = toward(r.phi, -(0.95 + 0.36 * r.charge), 15 * TICK);
	else if (r.mode == STRIKE) {
		r.phi += (10 + 20 * r.power) * TICK;
		if (r.phi >= 1.3) {
			r.phi = 1.3;
			r.mode = RECOVER;
			r.t = 0;
		}
	} else if (r.mode == RECOVER) {
		if (r.t > 0.07) r.phi = toward(r.phi, 0, 11 * TICK);
		if (Math.abs(r.phi) < 0.02) r.mode = IDLE;
	} else {
		const holding = s.balls.some((b) => b.hold?.rod == i);
		const raise = !holding && (c.l || (c.al && !c.t && letThrough(s, i)));
		r.phi = toward(r.phi, raise ? 1.5 : holding ? 0.22 : c.t ? 0.12 : 0, 15 * TICK);
	}
	r.om = (r.phi - before) / TICK;
}

/** Off a wall (normal n): bounce, with the side spin and the wall's grip trading sideways speed. */
function bounce(b: Ball, nx: number, ny: number, out: Ev[], e = 0.8) {
	const un = b.vx * nx + b.vy * ny;
	if (un >= 0) return;
	const dvn = -(1 + e) * un;
	b.vx += nx * dvn;
	b.vy += ny * dvn;
	const tx = -ny;
	const ty = nx;
	const slip = b.vx * tx + b.vy * ty - b.w * R;
	const j = clamp(-slip / 3.5, -0.12 * dvn, 0.12 * dvn);
	b.vx += tx * j;
	b.vy += ty * j;
	b.w = clamp(b.w - (1.7 * j) / R, -MAX_SPIN, MAX_SPIN);
	if (-un > 90) {
		b.walls++;
		out.push({ e: 'wall', x: b.x - nx * R, y: b.y - ny * R, v: -un });
	}
}

/** The ball against one figure's foot. */
function footHit(s: State, b: Ball, i: number, man: number, cx: number, my: number, vfx: number, hy: number, auth: boolean, out: Ev[]) {
	const d = RODS[i];
	const dir = attackDir(d.team);
	const r = s.rods[i];
	const px = clamp(b.x, cx - FOOT_HX, cx + FOOT_HX);
	const py = clamp(b.y, my - hy, my + hy);
	const gap = Math.hypot(b.x - px, b.y - py);
	if (gap >= R) return;
	let nx: number, ny: number, push: number;
	if (gap > 0.01) {
		nx = (b.x - px) / gap;
		ny = (b.y - py) / gap;
		push = R - gap;
	} else {
		nx = Math.sign(b.x - cx) || dir;
		ny = 0;
		push = FOOT_HX + R - Math.abs(b.x - cx);
	}
	// A slightly rounded face: off-centre hits go off at an angle.
	ny += ((b.y - my) / (hy + R)) * 0.34;
	const len = Math.hypot(nx, ny) || 1;
	nx /= len;
	ny /= len;
	b.x += nx * push;
	b.y = clamp(b.y + ny * push, R, FH - R);
	const rx = b.vx - vfx;
	const ry = b.vy - r.v;
	const un = rx * nx + ry * ny;
	if (un >= 0) return;
	// A strike of theirs still coming at your goal: a block the first time, a save if it's the goalie.
	if (b.kick >= 0 && RODS[b.kick].team != d.team && b.vx * dir < -250) {
		if (d.role == 'gk') {
			if (!b.kept && s.tally) s.tally[d.team].saves++;
			b.kept = true;
		} else if (b.stop < 0) {
			b.stop = i;
			if (s.tally) s.tally[d.team].blocks++;
		}
	}
	const striking = r.mode == STRIKE;
	const last = b.touch >= 0 ? RODS[b.touch].team : -1;
	const unstoppable = (b.fire || b.sup) && last != d.team;
	const incoming = b.pass?.rod == i;
	if (!striking && !unstoppable && (r.trap >= 0 || incoming) && !s.balls.some((o) => o !== b && o.hold?.rod == i)) {
		const quick = r.trap >= 0 && r.trap < 0.17;
		// Perfect: the trap slapped on at the last moment under a really fast ball.
		const sharp = r.trap >= 0 && r.trap < 0.11;
		const speed = Math.hypot(rx, ry);
		if (speed < (quick ? 1500 : incoming ? 1400 : 640)) {
			touched(s, b, i);
			b.hold = { rod: i, man, dx: clamp((b.x - d.x) * dir, -8, 18), dy: clamp(b.y - my, -hy - 4, hy + 4), t: 0, from: -1, slide: 0 };
			b.vx = b.vy = b.w = 0;
			b.fire = b.sup = false;
			b.kick = -1;
			s.stats[d.team].traps++;
			const perfect = sharp && speed > 820;
			hype(s, d.team, perfect ? 10 : 3);
			if (perfect && s.tally) s.tally[d.team].perfect++;
			out.push({ e: 'trap', x: b.x, y: b.y, rod: i, perfect });
			if (perfect && auth) {
				noteSkill(s, d.team, 'PERFECT TRAP');
				s.pts[d.team] += 100;
				out.push({ e: 'skill', team: d.team, name: 'PERFECT TRAP', pts: 100 });
			}
			return;
		}
	}
	const e = striking ? 0.5 : r.trap >= 0 ? 0.12 : 0.36;
	const dvn = -(1 + e) * un;
	b.vx += nx * dvn;
	b.vy += ny * dvn;
	const tx = -ny;
	const ty = nx;
	const slip = (b.vx - vfx) * tx + (b.vy - r.v) * ty - b.w * R;
	const j = clamp(-slip / 3.5, -0.45 * dvn, 0.45 * dvn);
	b.vx += tx * j;
	b.vy += ty * j;
	b.w = clamp(b.w - (2.5 * j) / R, -MAX_SPIN, MAX_SPIN);
	if (striking) {
		const fx = s.fx[d.team];
		const sup = s.arcade && s.hype[d.team] >= 100 && r.power > 0.55;
		const fire = fx.fire > 0;
		if (b.vx * dir > 0) b.vy += Math.tan(clamp(r.aim, -1, 1) * 0.32) * Math.abs(b.vx);
		b.w = clamp(b.w + r.curl * dir * 24, -MAX_SPIN, MAX_SPIN);
		const was = Math.hypot(b.vx, b.vy) || 1;
		let speed = was * (fx.turbo > 0 ? 1.12 : 1) * (fire ? 1.3 : 1);
		if (sup) speed = MAX_SPEED;
		speed = Math.min(speed, MAX_SPEED);
		b.vx *= speed / was;
		b.vy *= speed / was;
		const first = !!b.pass && RODS[b.pass.rod].team == d.team;
		touched(s, b, i);
		struck(s, b, i, speed, fire, sup, out);
		b.one = first;
	} else {
		touched(s, b, i);
		if (unstoppable) b.fire = b.sup = false;
		if (-un > 130) out.push({ e: 'tap', x: b.x, y: b.y, v: -un, rod: i });
	}
}

function goal(s: State, b: Ball, team: Team, out: Ev[]) {
	const against = (1 - team) as Team;
	// An own goal is your own strike, or a loose ball you put in: a shot glancing off a foot isn't.
	const own = b.kick >= 0 ? RODS[b.kick].team == against : b.touch >= 0 && RODS[b.touch].team == against;
	const half = b.y < FH / 2 ? -1 : 1;
	const gold = !own && !!s.gold && s.gold.h[against] == half;
	s.score[team] += gold ? 2 : 1;
	out.push({ e: 'goal', team, own, gold, x: b.x, y: b.y });
	if (s.tally) {
		// It went in after all: those touches on the way weren't a save or a block.
		if (b.kept) s.tally[against].saves--;
		if (b.stop >= 0 && RODS[b.stop].team == against) s.tally[against].blocks--;
		const by = b.kick >= 0 ? b.kick : b.touch;
		if (own) s.tally[against].own++;
		else if (by >= 0 && RODS[by].team == team) s.tally[team].rods[TEAM_RODS[team].indexOf(by)]++;
		if (gold) s.tally[team].gold++;
	}
	if (!own && b.kick >= 0 && RODS[b.kick].team == team) {
		const speed = Math.hypot(b.vx, b.vy);
		const role = RODS[b.kick].role;
		const got: [string, number][] = [];
		if (b.walls >= 2) got.push(['DOUBLE BANK', 600]);
		else if (b.walls == 1) got.push(['BANK SHOT', 300]);
		if (role == 'gk' || role == 'def') got.push(['FROM THE BACK', 400]);
		if (speed > 1380) got.push(['ROCKET', 250]);
		if (b.bend > 0.22) got.push(['CURLER', 400]);
		if (b.chain >= 3) got.push(['TIKI-TAKA', 500]);
		if (b.one) got.push(['ONE-TIMER', 350]);
		if (b.post) got.push(['OFF THE POST', 300]);
		if (b.sup) got.push(['SUPER SHOT', 300]);
		if (gold) got.push(['GOLDEN CORNER ×2', 750]);
		for (const [name, pts] of got) {
			noteSkill(s, team, name);
			s.pts[team] += pts;
			hype(s, team, 12);
			out.push({ e: 'skill', team, name, pts });
		}
	}
	if (gold) s.gold = null;
	hype(s, against, 18);
	if (s.score[team] >= s.goals && s.winner < 0) s.winner = team;
	s.balls = s.balls.filter((o) => o !== b);
	s.to = against;
	if (!s.balls.length || s.winner >= 0) {
		s.balls = [];
		s.phase = 'goal';
		s.timer = 2.1;
		s.gold = null;
	}
}

function collect(s: State, team: Team, item: Item, b: Ball, out: Ev[]) {
	s.items = s.items.filter((o) => o !== item);
	if (s.tally) s.tally[team].items++;
	const secs = ITEMS[item.kind].secs;
	const mine = s.fx[team];
	const theirs = s.fx[1 - team];
	if (item.kind == 'ice') theirs.ice = secs;
	else if (item.kind == 'wide') theirs.wide = secs;
	else if (item.kind == 'multi') {
		for (const turn of [-1, 1]) {
			const a = Math.atan2(b.vy, b.vx) + turn * (1.2 + rnd(s));
			const extra = newBall(s, item.x, item.y, Math.cos(a) * 380, Math.sin(a) * 380);
			extra.touch = b.touch;
			s.balls.push(extra);
		}
	} else mine[item.kind] = secs;
	out.push({ e: 'got', kind: item.kind, team, x: item.x, y: item.y });
}

function stepBall(s: State, b: Ball, h: number, f: number, from: { phi: number; off: number }[], auth: boolean, out: Ev[]) {
	if (b.hold) {
		const hd = b.hold;
		const d = RODS[hd.rod];
		const dir = attackDir(d.team);
		hd.t += h;
		hd.dx += (13 - hd.dx) * Math.min(1, h * 12);
		hd.dy -= hd.dy * Math.min(1, h * 3);
		let y = manY(s, hd.rod, hd.man);
		if (hd.from >= 0) {
			hd.slide += h / 0.2;
			if (hd.slide >= 1) {
				hd.from = -1;
				hd.slide = 0;
			} else {
				const k = hd.slide * hd.slide * (3 - 2 * hd.slide);
				y = manY(s, hd.rod, hd.from) * (1 - k) + y * k;
			}
		}
		b.x = d.x + dir * hd.dx;
		b.y = clamp(y + hd.dy, R, FH - R);
		b.vx = 0;
		b.vy = s.rods[hd.rod].v;
		b.idle = 0;
		if (hd.t > HOLD_LIMIT) {
			b.vx = dir * 130;
			b.vy = (b.y < FH / 2 ? 1 : -1) * 90;
			b.hold = null;
			b.ghost = hd.rod;
			b.ghostT = 0.35;
			b.chain = 0;
			out.push({ e: 'drop', x: b.x, y: b.y, why: 'clock' });
		}
		return;
	}
	if (b.ghostT > 0) b.ghostT -= h;
	else b.ghost = -1;
	if (b.w) {
		const ax = -CURVE * b.w * b.vy;
		const ay = CURVE * b.w * b.vx;
		b.vx += ax * h;
		b.vy += ay * h;
		b.bend += CURVE * Math.abs(b.w) * h;
		b.w *= Math.exp(-0.7 * h);
	}
	let speed = Math.hypot(b.vx, b.vy);
	if (speed > 0) {
		const next = clamp(speed - (22 + 0.2 * speed) * h, 0, MAX_SPEED);
		b.vx *= next / speed;
		b.vy *= next / speed;
		speed = next;
	}
	for (let team = 0; team < 2; team++) {
		if (!(s.fx[team].magnet > 0)) continue;
		for (const i of TEAM_RODS[team as Team]) {
			if (Math.abs(b.x - RODS[i].x) > 75 || b.ghost == i || Math.abs(s.rods[i].phi) > 0.6) continue;
			for (let m = 0; m < RODS[i].men.length; m++) {
				const dx = RODS[i].x + attackDir(team as Team) * 12 - b.x;
				const dy = manY(s, i, m) - b.y;
				const gap = Math.hypot(dx, dy);
				if (gap > 75 || gap < 3) continue;
				const pull = 1100 * (1 - gap / 75);
				b.vx += (dx / gap) * pull * h - b.vx * 1.4 * h;
				b.vy += (dy / gap) * pull * h - b.vy * 1.4 * h;
			}
		}
	}
	if (b.pass) {
		// A pass leans a little towards the figure it's meant for, if that figure moves.
		const t = (RODS[b.pass.rod].x - b.x) / b.vx;
		if (Number.isFinite(t) && t > 0.02) {
			const there = fold(b.y + b.vy * t);
			const err = manY(s, b.pass.rod, b.pass.man) - there.y;
			if (Math.abs(err) < 70) b.vy += err * there.flip * 6 * h;
		}
		b.pass.t -= h;
		if (b.pass.t <= 0) b.pass = null;
	}
	if (speed < 55) {
		// The table never leaves it where no foot can reach: gaps between rows slope to a row, and
		// the corners beside the goals slope back in.
		let near = RODS[0].x;
		for (const d of RODS) if (Math.abs(d.x - b.x) < Math.abs(near - b.x)) near = d.x;
		if (Math.abs(near - b.x) > 43) b.vx += Math.sign(near - b.x) * 150 * h;
		if ((b.x < 112 || b.x > FW - 112) && Math.abs(b.y - FH / 2) > 114) {
			b.vy += Math.sign(FH / 2 - b.y) * 140 * h;
			b.vx += (b.x < FW / 2 ? 1 : -1) * 45 * h;
		}
	}
	b.x += b.vx * h;
	b.y += b.vy * h;
	b.rot += (speed / R) * h * 0.35 + b.w * h;

	// Feet.
	for (let i = 0; i < RODS.length; i++) {
		const d = RODS[i];
		if (Math.abs(b.x - d.x) > LEG + FOOT_HX + R + 1 || b.ghost == i) continue;
		const r = s.rods[i];
		const phi = from[i].phi + (r.phi - from[i].phi) * f;
		// Winding up and coming back down, a foot goes over the ball.
		if (r.mode == COCK || r.mode == RECOVER) continue;
		if (ROD_H - LEG * Math.cos(phi) > PASS_UNDER) continue;
		const off = from[i].off + (r.off - from[i].off) * f;
		const dir = attackDir(d.team);
		const cx = d.x + dir * LEG * Math.sin(phi);
		if (Math.abs(b.x - cx) > FOOT_HX + R) continue;
		const vfx = dir * LEG * Math.cos(phi) * r.om;
		const hy = FOOT_HY * (s.fx[d.team].giant > 0 ? 1.85 : 1);
		for (let man = 0; man < d.men.length; man++) {
			const my = FH / 2 + off + d.men[man];
			if (Math.abs(b.y - my) >= hy + R) continue;
			footHit(s, b, i, man, cx, my, vfx, hy, auth, out);
			break;
		}
		if (b.hold) return;
	}

	// Side walls and corner ramps.
	if (b.y < R) {
		b.y = R;
		bounce(b, 0, 1, out);
	} else if (b.y > FH - R) {
		b.y = FH - R;
		bounce(b, 0, -1, out);
	}
	for (const cx of [0, FW]) {
		for (const cy of [0, FH]) {
			const sx = cx ? -1 : 1;
			const sy = cy ? -1 : 1;
			const depth = ((b.x - cx) * sx + (b.y - cy) * sy - CORNER) * Math.SQRT1_2;
			if (depth >= R) continue;
			b.x += sx * Math.SQRT1_2 * (R - depth);
			b.y += sy * Math.SQRT1_2 * (R - depth);
			bounce(b, sx * Math.SQRT1_2, sy * Math.SQRT1_2, out);
		}
	}
	// Ends: the goal mouths, their posts and pockets, and the walls either side.
	for (const team of [0, 1] as Team[]) {
		const gx = team == 0 ? 0 : FW;
		const into = team == 0 ? 1 : -1;
		let depth = (b.x - gx) * into;
		if (depth > 70) continue;
		const half = goalHalf(s, team);
		if (s.fx[team].shield > 0) {
			const log = logAt(s, team);
			const px = log.x;
			const py = clamp(b.y, log.y - log.half, log.y + log.half);
			const gap = Math.hypot(b.x - px, b.y - py);
			if (gap < R + 5 && gap > 0.01) {
				const nx = (b.x - px) / gap;
				const ny = (b.y - py) / gap;
				b.x = px + nx * (R + 5);
				b.y = clamp(py + ny * (R + 5), R, FH - R);
				if (b.vx * nx + b.vy * ny < -90) out.push({ e: 'guard', x: b.x, y: b.y });
				bounce(b, nx, ny, out, 0.85);
				b.kick = -1;
			}
		}
		for (const py of [FH / 2 - half, FH / 2 + half]) {
			const gap = Math.hypot(b.x - gx, b.y - py);
			if (gap >= R + 3 || gap < 0.01) continue;
			const nx = (b.x - gx) / gap;
			const ny = (b.y - py) / gap;
			b.x = gx + nx * (R + 3);
			b.y = py + ny * (R + 3);
			const hard = b.vx * nx + b.vy * ny < -200;
			bounce(b, nx, ny, out, 0.7);
			if (hard) {
				b.walls = Math.max(0, b.walls - 1);
				b.post = true;
				out.push({ e: 'post', x: b.x, y: b.y });
			}
		}
		depth = (b.x - gx) * into;
		if (depth >= R) continue;
		const mouth = Math.abs(b.y - FH / 2) < half;
		if (!mouth && depth > -R) {
			b.x = gx + into * R;
			bounce(b, into, 0, out);
		} else if (depth < 0) {
			const lo = FH / 2 - half + R;
			const hi = FH / 2 + half - R;
			if (b.y < lo || b.y > hi) {
				b.y = clamp(b.y, lo, hi);
				b.vy *= -0.4;
			}
			if (depth < -GOAL_D + R) {
				b.x = gx - into * (GOAL_D - R);
				b.vx *= -0.25;
			}
			if (depth < -R * 0.5 && auth && s.phase == 'play') return goal(s, b, (1 - team) as Team, out);
		}
	}
	if (auth) {
		if (b.touch >= 0) {
			const item = s.items.find((o) => Math.hypot(o.x - b.x, o.y - b.y) < R + ITEM_R);
			if (item) collect(s, RODS[b.touch].team, item, b, out);
		}
		b.idle = speed < 22 ? b.idle + h : 0;
		if (b.idle > 4) {
			out.push({ e: 'drop', x: b.x, y: b.y, why: 'dead' });
			s.balls = s.balls.filter((o) => o !== b);
			// The other side gets the next serve, so a ball can't be left to die over and over.
			if (!s.balls.length) serve(s, (1 - s.to) as Team);
		}
	}
}

function collideBalls(s: State) {
	for (let i = 0; i < s.balls.length; i++) {
		for (let j = i + 1; j < s.balls.length; j++) {
			const a = s.balls[i];
			const b = s.balls[j];
			const gap = Math.hypot(b.x - a.x, b.y - a.y);
			if (gap >= 2 * R || gap < 0.01) continue;
			const nx = (b.x - a.x) / gap;
			const ny = (b.y - a.y) / gap;
			const over = 2 * R - gap;
			const wa = a.hold ? 0 : b.hold ? 1 : 0.5;
			a.x -= nx * over * wa;
			a.y -= ny * over * wa;
			b.x += nx * over * (1 - wa);
			b.y += ny * over * (1 - wa);
			const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
			if (closing >= 0) continue;
			const k = -1.9 * closing;
			if (!a.hold) {
				a.vx -= nx * k * wa;
				a.vy -= ny * k * wa;
			}
			if (!b.hold) {
				b.vx += nx * k * (1 - wa);
				b.vy += ny * k * (1 - wa);
			}
		}
	}
}

/** Power-ups and golden corners come and go. */
function arcade(s: State, out: Ev[]) {
	for (const item of s.items) item.t -= TICK;
	s.items = s.items.filter((o) => o.t > 0);
	if (s.phase != 'play') return;
	s.nextItem -= TICK;
	if (s.nextItem <= 0) {
		s.nextItem = 7 + rnd(s) * 6;
		if (s.items.length < 2) {
			let kind = ITEM_KINDS[Math.floor(rnd(s) * ITEM_KINDS.length)];
			if (kind == 'multi' && s.balls.length > 1) kind = 'turbo';
			const item: Item = { id: s.id++, kind, x: FW * (0.14 + rnd(s) * 0.72), y: 44 + rnd(s) * (FH - 88), t: 11 };
			s.items.push(item);
			out.push({ e: 'item', kind, x: item.x, y: item.y });
		}
	}
	if (s.gold) {
		s.gold.t -= TICK;
		if (s.gold.t <= 0) s.gold = null;
	} else if ((s.nextGold -= TICK) <= 0) {
		s.nextGold = 24 + rnd(s) * 14;
		s.gold = { h: [rnd(s) < 0.5 ? -1 : 1, rnd(s) < 0.5 ? -1 : 1], t: 12 };
	}
}

/**
 * One step (1/60 s). `guard` is how briskly each team's unworked rods guard by themselves. `auth`
 * is false for the online client's prediction, which never decides goals, power-ups or serves.
 */
export function step(s: State, orders: Orders, guard: [number, number], auth: boolean, out: Ev[]) {
	s.n++;
	if (s.phase == 'serve') {
		s.timer -= TICK;
		if (s.timer <= 0) {
			s.phase = 'play';
			out.push({ e: 'serve' });
		}
	} else if (s.phase == 'goal') {
		s.timer -= TICK;
		if (s.timer <= 0 && auth) {
			if (s.winner >= 0) {
				s.phase = 'over';
				out.push({ e: 'win', team: s.winner as Team });
			} else serve(s, s.to);
		}
	}
	for (const fx of s.fx) for (const k in fx) fx[k as keyof Effects] = Math.max(0, fx[k as keyof Effects] - TICK);
	const from = s.rods.map((r) => ({ phi: r.phi, off: r.off }));
	for (let i = 0; i < RODS.length; i++) stepRod(s, i, orders[i] ?? guardCmd(s, i, guard[RODS[i].team]), out);
	if (s.phase == 'play') {
		const h = TICK / SUBSTEPS;
		for (let k = 1; k <= SUBSTEPS && s.phase == 'play'; k++) {
			for (const b of [...s.balls]) if (s.balls.includes(b)) stepBall(s, b, h, k / SUBSTEPS, from, auth, out);
			if (s.balls.length > 1) collideBalls(s);
		}
		if (s.tally) for (const b of s.balls) if (b.touch >= 0) s.tally[RODS[b.touch].team].hold += TICK;
	}
	if (auth && s.arcade) arcade(s, out);
}
