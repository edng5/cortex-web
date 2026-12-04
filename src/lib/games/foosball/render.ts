// Rod Rage's drawing, in Frogger's style: everything is chunky blocks with a lit top and a shaded
// front (../voxel.ts), seen from above and a little in front. Your own goal is always on the left
// and your handles nearest you: Red sees the table turned round.
import { ARIAL, ARIAL_BLACK } from '../common';
import { shade } from '../voxel';
import {
	BALL_R as R,
	CORNER,
	FH,
	FW,
	GOAL_D,
	HOLD_LIMIT,
	ITEMS,
	RODS,
	ROD_H,
	TEAM_COLOR,
	TEAM_NAME,
	CURVE,
	attackDir,
	type Team
} from './constants';
import { COCK, goalHalf, logAt, manY, type Ball, type Ev, type State } from './sim';

export const CW = 960;
export const CH = 640;
export const OX = 50;
export const OY = 120;
const ZK = 0.72;
const HUD = 52;

export interface Scene {
	s: State;
	/** The team you're watching as (its goal on the left). */
	view: Team;
	time: number;
	/** Your rods, and the ones you're working now. */
	mine: number[];
	active: number[];
	names: [string, string];
	/** Smoothing for the online game: where things are still easing from. */
	ease?: { balls: Map<number, [number, number]>; rods: number[] };
	hud: boolean;
	/** A line under the table. */
	hint?: string;
	/** Its size (bigger on phones, where the whole table is drawn small). */
	hintSize?: number;
	/** How far the score bar's left and right ends move in, to clear buttons over its corners. */
	inset?: [number, number];
	/** How much bigger the score bar and your rods' names are drawn (tablets). */
	zoom?: number;
	/**
	 * Phones: the table fills the screen and may be zoomed in, and the page draws the score bar. This is
	 * what's on view, in canvas units: its middle across, and the clear part from top to bottom.
	 */
	screen?: { cx: number; top: number; bottom: number };
}

interface Bit {
	x: number;
	y: number;
	z: number;
	vx: number;
	vy: number;
	vz: number;
	life: number;
	color: string;
	size: number;
}
interface Pop {
	text: string;
	color: string;
	t: number;
}

const SKIN = ['#f2c9a0', '#c98f63', '#8d5a3b', '#ffd9b3'];
const HAIR = ['#3b2412', '#1a1a1a', '#c98a2b', '#7a3b12'];
const KIT = [
	{ shirt: '#2f6fe0', keeper: '#14b8d8', shorts: '#eef2ff', socks: '#1d48a0' },
	{ shirt: '#e23b3b', keeper: '#f59e0b', shorts: '#fff1f1', socks: '#9a1c1c' }
];
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

export class Painter {
	private ctx!: CanvasRenderingContext2D;
	private flip = false;
	private bits: Bit[] = [];
	private pops: Pop[] = [];
	private banner: { text: string; sub: string; color: string; t: number; dur: number } | null = null;
	private trails = new Map<number, [number, number][]>();
	private shake = 0;
	private flash: { team: Team; t: number } | null = null;

	clear() {
		this.bits = [];
		this.pops = [];
		this.banner = null;
		this.trails.clear();
		this.shake = 0;
		this.flash = null;
	}

	private burst(x: number, y: number, z: number, n: number, colors: string[], speed: number, life = 0.7) {
		for (let i = 0; i < n && this.bits.length < 260; i++) {
			const a = Math.random() * Math.PI * 2;
			const v = speed * (0.3 + Math.random() * 0.7);
			this.bits.push({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 60 + Math.random() * speed, life: life * (0.5 + Math.random()), color: colors[i % colors.length], size: 3 + Math.random() * 4 });
		}
	}

	private say(text: string, color: string) {
		this.pops.push({ text, color, t: 1.9 });
		if (this.pops.length > 4) this.pops.shift();
	}

	/** Something happened in the match: sparks, banners and so on. */
	event(e: Ev, s: State, names: [string, string]) {
		if (e.e == 'kick') {
			if (e.p > 0.45) this.burst(e.x, e.y, 6, Math.round(e.p * 10), e.fire ? ['#f97316', '#facc15'] : e.sup ? ['#facc15', '#fff'] : ['#e9ffe0', '#bff0a8'], 130, 0.35);
			if (e.sup) {
				this.say('SUPER SHOT!', '#facc15');
				this.shake = 6;
			} else if (e.fire) this.say('FIREBALL!', '#fb923c');
		} else if (e.e == 'wall' && e.v > 380) this.burst(e.x, e.y, 8, 4, ['#d9b07a', '#fff'], 90, 0.3);
		else if (e.e == 'post') this.burst(e.x, e.y, 14, 10, ['#ffe14a', '#fff'], 140, 0.4);
		else if (e.e == 'trap' && e.perfect) this.burst(e.x, e.y, 6, 14, ['#6ee7ff', '#fff'], 120, 0.45);
		else if (e.e == 'goal') {
			this.burst(clamp(e.x, 20, FW - 20), e.y, 20, 90, [TEAM_COLOR[e.team], '#ffe14a', '#ffffff', '#6ee04a'], 260, 1.3);
			this.shake = 11;
			this.flash = { team: (1 - e.team) as Team, t: 1.2 };
			this.banner = { text: e.gold ? 'GOLDEN GOAL!' : e.own ? 'OWN GOAL!' : 'GOAL!', sub: e.gold ? `${names[e.team]} +2` : `${names[e.team]} scores`, color: e.gold ? '#ffe14a' : e.team == 0 ? '#7cc4ff' : '#ff8a80', t: 0, dur: 1.9 };
		} else if (e.e == 'skill') this.say(`${e.name}  +${e.pts}`, e.team == 0 ? '#9fd4ff' : '#ffb0a8');
		else if (e.e == 'got') {
			this.burst(e.x, e.y, 18, 22, [ITEMS[e.kind].color, '#fff'], 150, 0.6);
			this.say(`${ITEMS[e.kind].icon} ${ITEMS[e.kind].name.toUpperCase()} · ${names[e.team]}`, ITEMS[e.kind].color);
		} else if (e.e == 'drop') this.say(e.why == 'clock' ? 'SHOT CLOCK!' : 'DEAD BALL', '#e2e8f0');
		else if (e.e == 'guard') this.burst(e.x, e.y, 10, 8, ['#8b5a2b', '#d9b07a'], 110, 0.4);
		else if (e.e == 'serve') this.banner = { text: 'GO!', sub: '', color: '#6ee04a', t: 0.35, dur: 0.9 };
		else if (e.e == 'win') this.banner = null;
	}

	// ── Blocks ──
	private sx(x: number) {
		return OX + (this.flip ? FW - x : x);
	}
	private sy(y: number, z = 0) {
		return OY + (this.flip ? FH - y : y) - z * ZK;
	}
	/** A block in screen space: (x, y) from the pitch's top-left corner as seen. */
	private block(x: number, y: number, z: number, w: number, d: number, h: number, color: string) {
		const c = this.ctx;
		c.fillStyle = shade(color, 1.14);
		c.fillRect(OX + x, OY + y - (z + h) * ZK, w, d);
		c.fillStyle = shade(color, 0.72);
		c.fillRect(OX + x, OY + y + d - (z + h) * ZK, w, h * ZK);
	}
	/** A block on the table (table space: turned round for Red). */
	private box(x: number, y: number, z: number, w: number, d: number, h: number, color: string) {
		this.block(this.flip ? FW - x - w : x, this.flip ? FH - y - d : y, z, w, d, h, color);
	}
	private shadow(cx: number, cy: number, rx: number, ry: number, a = 0.26) {
		const c = this.ctx;
		c.fillStyle = `rgba(0,0,0,${a})`;
		c.beginPath();
		c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
		c.fill();
	}
	private label(text: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', outline = true, family = ARIAL_BLACK) {
		const c = this.ctx;
		c.textAlign = align;
		c.textBaseline = 'middle';
		c.font = `bold ${size}px ${family}`;
		if (outline) {
			c.lineJoin = 'round';
			c.lineWidth = Math.max(3, size / 6);
			c.strokeStyle = '#0b2a14';
			c.strokeText(text, x, y);
		}
		c.fillStyle = color;
		c.fillText(text, x, y);
	}

	paint(ctx: CanvasRenderingContext2D, sc: Scene, dt: number) {
		this.ctx = ctx;
		this.flip = sc.view == 1;
		const s = sc.s;
		this.shake = Math.max(0, this.shake - dt * 28);
		ctx.save();
		this.floor();
		if (this.shake > 0) ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
		this.table(s, sc.time);
		this.farHandles(sc);
		this.marks(sc);
		this.items(s, sc.time);
		this.logs(s);
		this.ballTrails(sc, dt);
		this.rods(sc);
		this.standing(sc);
		this.nearWall();
		this.nearHandles(sc);
		this.aim(sc);
		this.particles(dt);
		if (sc.screen) this.charges(sc);
		ctx.restore();
		if (sc.hud) this.hudBar(sc);
		this.texts(sc, dt);
	}

	private floor() {
		const c = this.ctx;
		// (Wider than the canvas's own shape, for screens that show more of the floor.)
		c.fillStyle = '#0e2a1a';
		c.fillRect(-640, -320, CW + 1280, CH + 640);
		c.fillStyle = '#11321f';
		for (let y = -200; y < CH + 200; y += 40) for (let x = (Math.abs(y / 40) % 2 ? 40 : 0) - 480; x < CW + 480; x += 80) c.fillRect(x, y, 40, 40);
	}

	private table(s: State, time: number) {
		const c = this.ctx;
		// The cabinet under the pitch, with its shadow on the floor.
		c.fillStyle = 'rgba(0,0,0,0.35)';
		c.fillRect(OX - 28, OY + 8, FW + 72, FH + 40);
		c.fillStyle = '#4a2e16';
		c.fillRect(OX - 38, OY - 20, FW + 76, FH + 52);
		c.fillStyle = '#2f1d0e';
		c.fillRect(OX - 38, OY + FH + 22, FW + 76, 10);
		// Mown stripes.
		for (let k = 0; k < 10; k++) {
			c.fillStyle = k % 2 ? '#5fc24d' : '#55b244';
			c.fillRect(OX + (k * FW) / 10, OY, FW / 10 + 0.5, FH);
		}
		c.strokeStyle = 'rgba(255,255,255,0.6)';
		c.lineWidth = 3;
		c.beginPath();
		c.moveTo(OX + FW / 2, OY);
		c.lineTo(OX + FW / 2, OY + FH);
		c.stroke();
		c.beginPath();
		c.arc(OX + FW / 2, OY + FH / 2, 60, 0, Math.PI * 2);
		c.stroke();
		for (const [x, w] of [
			[0, 80],
			[0, 36]
		]) {
			const h = w == 80 ? 122 : 96;
			c.strokeRect(OX + x, OY + FH / 2 - h, w, h * 2);
			c.strokeRect(OX + FW - x - w, OY + FH / 2 - h, w, h * 2);
		}
		c.fillStyle = '#fff';
		c.fillRect(OX + FW / 2 - 3, OY + FH / 2 - 3, 6, 6);
		// Corner ramps.
		for (const [x, y, dx, dy] of [
			[0, 0, 1, 1],
			[FW, 0, -1, 1],
			[0, FH, 1, -1],
			[FW, FH, -1, -1]
		]) {
			c.fillStyle = '#8b5a2b';
			c.beginPath();
			c.moveTo(OX + x, OY + y);
			c.lineTo(OX + x + dx * CORNER, OY + y);
			c.lineTo(OX + x, OY + y + dy * CORNER);
			c.fill();
			c.strokeStyle = '#c99a5e';
			c.lineWidth = 3;
			c.beginPath();
			c.moveTo(OX + x + dx * CORNER, OY + y);
			c.lineTo(OX + x, OY + y + dy * CORNER);
			c.stroke();
		}
		// The serving holes in the side walls.
		c.fillStyle = '#1b1208';
		for (const y of [OY, OY + FH - 5]) c.fillRect(OX + FW / 2 - 14, y, 28, 5);
		// Goals: the pocket and its net, behind each end.
		for (const side of [0, 1]) {
			const team = (this.flip ? 1 - side : side) as Team;
			const half = goalHalf(s, team);
			const x = side ? FW : -GOAL_D;
			const top = FH / 2 - half;
			c.fillStyle = this.flash?.team == team && Math.floor(time * 10) % 2 ? '#3a2a12' : '#0a160f';
			c.fillRect(OX + x, OY + top, GOAL_D, half * 2);
			c.strokeStyle = 'rgba(255,255,255,0.22)';
			c.lineWidth = 1;
			c.beginPath();
			for (let k = 5; k < GOAL_D; k += 7) {
				c.moveTo(OX + x + k, OY + top);
				c.lineTo(OX + x + k, OY + top + half * 2);
			}
			for (let k = 8; k < half * 2; k += 9) {
				c.moveTo(OX + x, OY + top + k);
				c.lineTo(OX + x + GOAL_D, OY + top + k);
			}
			c.stroke();
		}
		// The rails: far side, then the ends (open at the goals).
		this.block(-16, -16, 0, FW + 32, 16, 20, '#8b5a2b');
		for (const side of [0, 1]) {
			const team = (this.flip ? 1 - side : side) as Team;
			const half = goalHalf(s, team);
			const x = side ? FW : -16;
			const back = side ? FW + GOAL_D : -GOAL_D - 7;
			this.block(x, 0, 0, 16, FH / 2 - half, 20, '#8b5a2b');
			this.block(x + 5, 6, 20, 6, FH / 2 - half - 12, 2, TEAM_COLOR[team]);
			this.block(back, FH / 2 - half, 0, 7, half * 2, 15, TEAM_COLOR[team]);
			this.block(side ? FW : -GOAL_D - 7, FH / 2 - half - 6, 0, GOAL_D + 7, 6, 16, '#6e4520');
			this.block(side ? FW - 3 : -4, FH / 2 - half - 6, 0, 7, 7, 28, '#f4f6fa');
		}
		for (const side of [0, 1]) {
			const team = (this.flip ? 1 - side : side) as Team;
			const half = goalHalf(s, team);
			const x = side ? FW : -16;
			this.block(side ? FW : -GOAL_D - 7, FH / 2 + half, 0, GOAL_D + 7, 6, 16, '#6e4520');
			this.block(x, FH / 2 + half, 0, 16, FH / 2 - half, 20, '#8b5a2b');
			this.block(x + 5, FH / 2 + half + 8, 20, 6, FH / 2 - half - 14, 2, TEAM_COLOR[team]);
			this.block(side ? FW - 3 : -4, FH / 2 + half, 0, 7, 7, 28, '#f4f6fa');
		}
	}

	private nearWall() {
		this.block(-16, FH, 0, FW + 32, 14, 20, '#8b5a2b');
		this.ctx.fillStyle = '#d9b07a';
		for (let x = 30; x < FW; x += 90) this.ctx.fillRect(OX + x, OY + FH - 12, 30, 2);
	}

	/** Golden corners, and the rings under the figures you're working. */
	private marks(sc: Scene) {
		const c = this.ctx;
		const s = sc.s;
		if (s.gold) {
			for (const team of [0, 1] as Team[]) {
				const half = goalHalf(s, team);
				const x = team == 0 ? 0 : FW - 20;
				const y = s.gold.h[team] < 0 ? FH / 2 - half : FH / 2;
				const a = 0.35 + Math.sin(sc.time * 7) * 0.18;
				c.fillStyle = `rgba(255,214,40,${a})`;
				const X = this.flip ? FW - x - 20 : x;
				const Y = this.flip ? FH - y - half : y;
				c.fillRect(OX + X, OY + Y, 20, half);
				this.label('★', OX + X + 10, OY + Y + half / 2, 15, '#fff6b0');
			}
		}
		c.lineWidth = 2.5;
		for (const i of sc.active) {
			c.strokeStyle = '#ffe14a';
			RODS[i].men.forEach((_, k) => {
				c.beginPath();
				c.ellipse(this.sx(RODS[i].x), this.sy(manY(s, i, k)), 14, 9, 0, 0, Math.PI * 2);
				c.stroke();
			});
		}
	}

	private items(s: State, time: number) {
		const c = this.ctx;
		for (const it of s.items) {
			if (it.t < 3 && Math.floor(time * 8) % 2) continue;
			const bob = 6 + Math.sin(time * 4 + it.id) * 3;
			const cx = this.sx(it.x);
			c.strokeStyle = ITEMS[it.kind].color;
			c.globalAlpha = 0.5 + Math.sin(time * 6) * 0.25;
			c.lineWidth = 2;
			c.beginPath();
			c.ellipse(cx, this.sy(it.y) + 4, 19, 11, 0, 0, Math.PI * 2);
			c.stroke();
			c.globalAlpha = 1;
			this.shadow(cx, this.sy(it.y) + 4, 12, 6);
			this.box(it.x - 11, it.y - 11, bob, 22, 22, 15, ITEMS[it.kind].color);
			this.label(ITEMS[it.kind].icon, cx, this.sy(it.y, bob + 15) + 1, 16, '#fff', 'center', false, ARIAL);
		}
	}

	private logs(s: State) {
		for (const team of [0, 1]) {
			if (!(s.fx[team].shield > 0)) continue;
			const l = logAt(s, team);
			this.box(l.x - 6, l.y - l.half, 0, 12, l.half * 2, 15, '#8b5a2b');
			this.box(l.x - 6, l.y - l.half - 3, 0, 12, 4, 15, '#d9b07a');
			this.box(l.x - 6, l.y + l.half - 1, 0, 12, 4, 15, '#d9b07a');
		}
	}

	private rodLine(i: number, s: State, active: boolean) {
		const c = this.ctx;
		const d = RODS[i];
		const X = this.sx(d.x);
		const y0 = OY - 24 - ROD_H * ZK;
		const h = FH + 48;
		const ice = s.fx[d.team].ice > 0;
		if (active) {
			c.fillStyle = 'rgba(255,225,74,0.3)';
			c.fillRect(X - 7, y0, 14, h);
		}
		c.fillStyle = ice ? '#9fdcff' : '#b9c0ca';
		c.fillRect(X - 3, y0, 6, h);
		c.fillStyle = ice ? '#e6f8ff' : '#f6f8fb';
		c.fillRect(X - 2, y0, 2, h);
		c.fillStyle = '#767e89';
		c.fillRect(X + 2, y0, 1, h);
		// The bearings in the side rails.
		for (const y of [-11, FH + 5]) this.block(this.flip ? FW - d.x - 8 : d.x - 8, y, ROD_H - 8, 16, 7, 14, '#5b636e');
	}

	private rods(sc: Scene) {
		const s = sc.s;
		const c = this.ctx;
		// Shadows first, so no rod's shadow lies on another rod.
		c.fillStyle = 'rgba(0,0,0,0.13)';
		for (const d of RODS) c.fillRect(this.sx(d.x) + 5, OY, 6, FH);
		for (let i = 0; i < RODS.length; i++) {
			this.rodLine(i, s, sc.active.includes(i));
			const d = RODS[i];
			const first = manY(s, i, 0);
			const last = manY(s, i, d.men.length - 1);
			for (const y of [first - 22, last + 22]) if (y > 6 && y < FH - 6) this.box(d.x - 6, y - 4, ROD_H - 6, 12, 8, 11, '#23272f');
		}
	}

	private handle(sc: Scene, i: number, near: boolean) {
		const c = this.ctx;
		const d = RODS[i];
		const X = this.sx(d.x);
		const slide = (this.flip ? -sc.s.rods[i].off : sc.s.rods[i].off) * 0.13;
		const active = sc.active.includes(i);
		const base = near ? OY + FH + 24 - ROD_H * ZK + slide : OY - 24 - ROD_H * ZK + slide;
		const len = near ? 24 : 13;
		const y = near ? base : base - len;
		c.fillStyle = '#b9c0ca';
		c.fillRect(X - 2, near ? base - 16 : base, 5, near ? 17 : 14);
		c.fillStyle = '#12151a';
		c.fillRect(X - 9, y + 3, 18, len);
		c.fillStyle = active ? '#ffe14a' : '#2b313b';
		c.fillRect(X - 9, y, 18, len - 3);
		c.fillStyle = TEAM_COLOR[d.team];
		c.fillRect(X - 9, near ? y : y + len - 8, 18, 5);
		c.fillStyle = 'rgba(255,255,255,0.28)';
		c.fillRect(X - 6, y, 3, len - 3);
	}

	private farHandles(sc: Scene) {
		for (let i = 0; i < RODS.length; i++) if (RODS[i].team != sc.view) this.handle(sc, i, false);
	}

	private nearHandles(sc: Scene) {
		const c = this.ctx;
		const names = { gk: 'GOAL', def: 'DEF', mid: 'MID', atk: 'ATK' } as const;
		for (let i = 0; i < RODS.length; i++) {
			if (RODS[i].team != sc.view) continue;
			this.handle(sc, i, true);
			const X = this.sx(RODS[i].x);
			const mine = sc.mine.includes(i);
			// (Phones have no room under the table: the rod is named by its buttons, and see `charges`.)
			if (sc.screen) continue;
			if (mine) this.label(names[RODS[i].role], X, OY + FH + 44, 10 * (sc.zoom ?? 1), sc.active.includes(i) ? '#ffe14a' : '#bfe8c4', 'center', true);
			const r = sc.s.rods[i];
			if (mine && sc.active.includes(i) && r.mode == COCK) this.meter(X, OY + FH + 31, r.charge);
		}
	}

	/** How wound up a kick is. */
	private meter(x: number, y: number, charge: number) {
		const c = this.ctx;
		c.fillStyle = '#0b2a14';
		c.fillRect(x - 29, y, 58, 9);
		c.fillStyle = charge > 0.92 ? '#ff5a3c' : charge > 0.55 ? '#ffd23e' : '#6ee04a';
		c.fillRect(x - 27, y + 2, 54 * charge, 5);
	}

	/** Phones: the kick's meter sits by the working figure nearest the ball. */
	private charges(sc: Scene) {
		for (const i of sc.active) {
			const r = sc.s.rods[i];
			if (r.mode != COCK || !sc.s.balls.length) continue;
			const x = RODS[i].x;
			const b = sc.s.balls.reduce((a, o) => (Math.abs(o.x - x) < Math.abs(a.x - x) ? o : a));
			let y = manY(sc.s, i, 0);
			for (let k = 1; k < RODS[i].men.length; k++) if (Math.abs(manY(sc.s, i, k) - b.y) < Math.abs(y - b.y)) y = manY(sc.s, i, k);
			const Y = this.sy(y);
			this.meter(this.sx(x), Y > OY + FH - 50 ? Y - 62 : Y + 18, r.charge);
		}
	}

	private man(sc: Scene, i: number, k: number, ease: number) {
		const s = sc.s;
		const d = RODS[i];
		const r = s.rods[i];
		const dir = attackDir(d.team);
		const y = manY(s, i, k) + ease;
		const sin = Math.sin(r.phi);
		const cos = Math.cos(r.phi);
		const kit = KIT[d.team];
		const skin = SKIN[(i * 3 + k * 5) % SKIN.length];
		const hair = HAIR[(i * 7 + k) % HAIR.length];
		const shirt = d.role == 'gk' ? kit.keeper : kit.shirt;
		const big = s.fx[d.team].giant > 0;
		// From the rod down (+) and up (-): [from, to, thickness along x, width along y, colour].
		const parts: [number, number, number, number, string][] = [
			[-22, -18, 14, 15, hair],
			[-18, -7, 12, 13, skin],
			[-7, 3, 12, 24, shirt],
			[3, 13, 12, 19, shirt],
			[13, 21, 12, 17, kit.shorts],
			[21, 32, 8, 13, kit.socks],
			[32, 40, big ? 16 : 13, big ? 33 : 18, '#1b1e26']
		];
		const placed = parts.map(([a, b, thick, wide, color]) => {
			const mid = (a + b) / 2;
			const w = Math.abs(sin) * (b - a) + Math.abs(cos) * thick;
			const h = Math.abs(cos) * (b - a) + Math.abs(sin) * thick;
			return { x: d.x + dir * sin * mid - w / 2, y: y - wide / 2, z: Math.max(0, ROD_H - cos * mid - h / 2), w, d: wide, h, color };
		});
		placed.sort((p, q) => p.z - q.z);
		for (const p of placed) this.box(p.x, p.y, p.z, p.w, p.d, p.h, p.color);
		// A face, on the side that attacks.
		const hx = d.x + dir * sin * -12.5 + dir * cos * 6;
		const hz = ROD_H + cos * 12.5 + sin * 6;
		if (hz > ROD_H - 4) for (const side of [-3.5, 1.5]) this.box(hx - 1, y + side, hz - 1, 2.5, 2.5, 2.5, '#101318');
		// The rod through the middle shows on the figure.
		this.box(d.x - 4, y - 13, ROD_H - 3, 8, 2.5, 6, '#e8ebf0');
		this.box(d.x - 4, y + 10.5, ROD_H - 3, 8, 2.5, 6, '#e8ebf0');
		if (s.fx[d.team].ice > 0) {
			this.ctx.globalAlpha = 0.42;
			this.box(d.x - 12, y - 14, 0, 24, 28, 60, '#bfeaff');
			this.ctx.globalAlpha = 1;
		}
	}

	private ball(sc: Scene, b: Ball, bx: number, by: number) {
		const c = this.ctx;
		const cx = this.sx(bx);
		const cy = this.sy(by, R);
		const rad = R + 0.8;
		const base = b.fire ? '#ff8a1f' : b.sup ? '#ffd53e' : '#fbf3dc';
		c.save();
		if (sc.screen) {
			// Drawn larger and ringed on a phone, so it's easy to pick out.
			c.translate(cx, cy);
			c.scale(1.25, 1.25);
			c.translate(-cx, -cy);
			c.fillStyle = 'rgba(6,24,12,0.7)';
			c.beginPath();
			c.arc(cx, cy, rad + 2.2, 0, Math.PI * 2);
			c.fill();
		}
		if (b.fire || b.sup) {
			c.shadowColor = base;
			c.shadowBlur = 18;
		}
		for (let row = -rad; row < rad - 0.1; row += rad / 3.5) {
			const mid = row + rad / 7;
			const half = Math.max(2.5, Math.round(Math.sqrt(Math.max(0, rad * rad - mid * mid)) / 1.5) * 1.5);
			c.fillStyle = shade(base, mid < -3 ? 1.08 : mid < 3 ? 0.95 : 0.74);
			c.fillRect(cx - half, cy + row, half * 2, rad / 3.5 + 0.4);
		}
		c.shadowBlur = 0;
		// Two patches turning with the ball show its roll and spin.
		const turn = b.rot + (this.flip ? Math.PI : 0);
		c.fillStyle = b.fire ? '#b91c1c' : '#e8742a';
		for (const a of [turn, turn + Math.PI]) c.fillRect(cx + Math.cos(a) * 4.6 - 1.8, cy + Math.sin(a) * 4.6 - 1.8, 3.6, 3.6);
		c.fillStyle = 'rgba(255,255,255,0.9)';
		c.fillRect(cx - 4, cy - 6, 3, 3);
		if (b.hold) {
			const left = clamp(1 - b.hold.t / HOLD_LIMIT, 0, 1);
			c.strokeStyle = left < 0.33 ? '#ff5a3c' : '#6ee7ff';
			c.lineWidth = 2.5;
			c.beginPath();
			c.arc(cx, cy, 15, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2);
			c.stroke();
		}
		c.restore();
	}

	/** Figures and balls, farthest first. */
	private standing(sc: Scene) {
		const s = sc.s;
		const list: { y: number; draw: () => void }[] = [];
		for (let i = 0; i < RODS.length; i++) {
			const d = RODS[i];
			const ease = sc.ease?.rods[i] ?? 0;
			d.men.forEach((_, k) => {
				const y = manY(s, i, k) + ease;
				const foot = d.x + attackDir(d.team) * Math.sin(s.rods[i].phi) * 36;
				this.shadow(this.sx(foot) + 3, this.sy(y) + 6, 11, 6, 0.22);
				list.push({ y: this.sy(y) + 3, draw: () => this.man(sc, i, k, ease) });
			});
		}
		for (const b of s.balls) {
			const o = sc.ease?.balls.get(b.id);
			const x = b.x + (o?.[0] ?? 0);
			const y = b.y + (o?.[1] ?? 0);
			this.shadow(this.sx(x) + 3, this.sy(y) + 4, R + 1, R * 0.6, 0.3);
			list.push({ y: this.sy(y), draw: () => this.ball(sc, b, x, y) });
		}
		list.sort((a, b) => a.y - b.y);
		for (const item of list) item.draw();
	}

	private ballTrails(sc: Scene, dt: number) {
		const c = this.ctx;
		const live = new Set<number>();
		for (const b of sc.s.balls) {
			live.add(b.id);
			const o = sc.ease?.balls.get(b.id);
			const t = this.trails.get(b.id) ?? [];
			const fast = Math.hypot(b.vx, b.vy) > 620 || b.fire || b.sup || Math.abs(b.w) > 26;
			if (dt > 0) {
				if (fast && !b.hold) t.push([b.x + (o?.[0] ?? 0), b.y + (o?.[1] ?? 0)]);
				else t.shift();
				while (t.length > 12) t.shift();
				this.trails.set(b.id, t);
				if (b.fire && Math.random() < 0.6) this.burst(b.x, b.y, R, 1, ['#f97316', '#facc15', '#ef4444'], 40, 0.35);
			}
			const color = b.fire ? '249,115,22' : b.sup ? '250,204,21' : Math.abs(b.w) > 26 ? '192,132,252' : '255,255,255';
			t.forEach(([x, y], i) => {
				const k = (i + 1) / t.length;
				c.fillStyle = `rgba(${color},${k * 0.45})`;
				const size = 4 + k * 10;
				c.fillRect(this.sx(x) - size / 2, this.sy(y, R) - size / 2, size, size);
			});
		}
		for (const id of this.trails.keys()) if (!live.has(id)) this.trails.delete(id);
	}

	/**
	 * Every shot being wound up with a trapped ball shows where it's pointed: your side's in yellow,
	 * the other side's in their colour, so there's time to get a figure across.
	 */
	private aim(sc: Scene) {
		const c = this.ctx;
		for (const b of sc.s.balls) {
			if (!b.hold) continue;
			const i = b.hold.rod;
			const r = sc.s.rods[i];
			if (r.mode != COCK) continue;
			const d = RODS[i];
			const theirs = d.team != sc.view;
			const dir = attackDir(d.team);
			const speed = 520 + 1030 * Math.max(0.15, r.charge);
			let x = d.x + dir * 17;
			let y = manY(sc.s, i, b.hold!.man) + b.hold!.dy;
			let vx = dir * Math.cos(r.aim * 0.92) * speed;
			let vy = Math.sin(r.aim * 0.92) * speed;
			let w = r.curl * dir * (30 + 22 * r.charge);
			const h = 1 / 120;
			for (let n = 1; n <= 34; n++) {
				const ax = -CURVE * w * vy;
				const ay = CURVE * w * vx;
				vx += ax * h;
				vy += ay * h;
				w *= Math.exp(-0.7 * h);
				x += vx * h;
				y += vy * h;
				if (y < R || y > FH - R) {
					y = clamp(y, R, FH - R);
					vy *= -0.8;
				}
				if (x < 0 || x > FW) break;
				if (n % 3) continue;
				const X = this.sx(x);
				const Y = this.sy(y, R);
				if (theirs) {
					c.fillStyle = 'rgba(8,24,14,0.85)';
					c.fillRect(X - 5, Y - 5, 10, 10);
					c.fillStyle = d.team == 0 ? '#8fccff' : '#ff8a80';
					c.fillRect(X - 3, Y - 3, 6, 6);
				} else {
					c.fillStyle = `rgba(255,240,140,${0.95 - n / 40})`;
					c.fillRect(X - 3, Y - 3, 6, 6);
				}
			}
		}
	}

	private particles(dt: number) {
		const c = this.ctx;
		for (const p of this.bits) {
			p.life -= dt;
			p.vz -= 420 * dt;
			p.x += p.vx * dt;
			p.y += p.vy * dt;
			p.z += p.vz * dt;
			if (p.z < 0) {
				p.z = 0;
				p.vz *= -0.35;
				p.vx *= 0.6;
				p.vy *= 0.6;
			}
			if (p.life <= 0) continue;
			c.globalAlpha = Math.min(1, p.life * 2);
			this.box(p.x, p.y, p.z, p.size, p.size, p.size, p.color);
		}
		c.globalAlpha = 1;
		this.bits = this.bits.filter((p) => p.life > 0);
	}

	/** `text`, cut short with … if `label` would draw it wider than `width`. */
	private fitted(text: string, width: number, size: number) {
		const c = this.ctx;
		c.font = `bold ${size}px ${ARIAL_BLACK}`;
		if (c.measureText(text).width <= width) return text;
		let n = text.length - 1;
		while (n > 1 && c.measureText(`${text.slice(0, n)}…`).width > width) n--;
		return `${text.slice(0, n).trimEnd()}…`;
	}

	/** A rounded rectangle's outline, ready to fill or stroke. */
	private pill(x: number, y: number, w: number, h: number, r: number) {
		const c = this.ctx;
		const q = Math.max(0, Math.min(r, w / 2, h / 2));
		c.beginPath();
		c.moveTo(x + q, y);
		c.arcTo(x + w, y, x + w, y + h, q);
		c.arcTo(x + w, y + h, x, y + h, q);
		c.arcTo(x, y + h, x, y, q);
		c.arcTo(x, y, x + w, y, q);
		c.closePath();
	}

	/** Colours blending evenly from (x0, y0) to (x1, y1). */
	private blend(x0: number, y0: number, x1: number, y1: number, ...colors: string[]) {
		const g = this.ctx.createLinearGradient(x0, y0, x1, y1);
		colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
		return g;
	}

	private hudBar(sc: Scene) {
		const c = this.ctx;
		const s = sc.s;
		// Zoomed: the bar is laid out narrower, then scaled up to the full width, so all of it grows.
		const k = sc.zoom ?? 1;
		const W = CW / k;
		c.save();
		c.scale(k, k);
		c.fillStyle = this.blend(0, 0, 0, HUD - 6, '#143f28', '#0a2316');
		c.fillRect(0, 0, W, HUD - 6);
		c.fillStyle = '#06170e';
		c.fillRect(0, HUD - 8, W, 2);
		for (const side of [0, 1]) {
			const team = (side == 0 ? sc.view : 1 - sc.view) as Team;
			const edge = side == 0 ? 14 + (sc.inset?.[0] ?? 0) / k : W - 14 - (sc.inset?.[1] ?? 0) / k;
			const to = side == 0 ? 1 : -1;
			const align: CanvasTextAlign = side == 0 ? 'left' : 'right';
			const light = team == 0 ? '#8fccff' : '#ff9a90';
			// The side's card: its colour from the outer end, fading away towards the middle.
			const from = edge - to * 10;
			const inner = W / 2 - to * 62;
			this.pill(Math.min(from, inner), 2.5, Math.abs(inner - from), 39, 11);
			c.fillStyle = this.blend(from, 0, inner, 0, `${TEAM_COLOR[team]}cc`, `${TEAM_COLOR[team]}33`, '#04120a8c');
			c.fill();
			c.lineWidth = 1.2;
			c.strokeStyle = `${light}77`;
			c.stroke();
			// A long name (2 v 2) stops short of the score.
			const name = this.fitted(sc.names[team] || TEAM_NAME[team], to * (W / 2 - to * 122 - edge), 13);
			this.label(name, edge, 14, 13, '#fff', align, false);
			// Hype: full means your next hard shot is a super shot.
			if (s.arcade) {
				const x = side == 0 ? edge : edge - 120;
				const full = s.hype[team] >= 100;
				this.pill(x, 26, 120, 9, 4.5);
				c.fillStyle = '#020c07bf';
				c.fill();
				const w = (116 * s.hype[team]) / 100;
				if (w > 0) {
					const flash = Math.floor(sc.time * 6) % 2;
					this.pill(side == 0 ? x + 2 : x + 118 - w, 28, w, 5, 2.5);
					c.fillStyle = full ? (flash ? '#fff3a0' : '#facc15') : this.blend(edge, 0, edge + to * 120, 0, '#8b5cf6', '#e879f9');
					c.fill();
				}
				if (full) this.label('SUPER', x + 60, 31, 8, '#3a2a00', 'center', false);
			}
			// The score, on a tile in the side's colour.
			const mid = W / 2 - to * 92;
			this.pill(mid - 23, 5, 46, 34, 9);
			c.fillStyle = this.blend(0, 5, 0, 39, shade(TEAM_COLOR[team], 1.4), TEAM_COLOR[team], shade(TEAM_COLOR[team], 0.62));
			c.fill();
			c.strokeStyle = '#ffffff73';
			c.stroke();
			this.label(`${s.score[team]}`, mid, 23, 26, '#fff', 'center', true);
			if (s.arcade) {
				this.label(`${s.pts[team]} pts`, W / 2 - to * (k > 1 ? 121 : 150), 23, 11, '#e2f4e6', side == 0 ? 'right' : 'left', false);
				const fx = s.fx[team];
				const chips: [string, number][] = [];
				if (fx.fire > 0) chips.push(['🔥', fx.fire]);
				if (fx.turbo > 0) chips.push(['⚡', fx.turbo]);
				if (fx.magnet > 0) chips.push(['🧲', fx.magnet]);
				if (fx.giant > 0) chips.push(['🥾', fx.giant]);
				if (fx.shield > 0) chips.push(['🛡️', fx.shield]);
				if (fx.ice > 0) chips.push(['❄️', fx.ice]);
				if (fx.wide > 0) chips.push(['🥅', fx.wide]);
				// (Zoomed, the bar is tighter: these sit a little lower, and the points nearer the score.)
				chips.slice(0, 4).forEach(([icon, secs], n) => this.label(`${icon}${Math.ceil(secs)}`, edge + to * (140 + n * 36), k > 1 ? 34 : 30, 12, '#fff', align, false, ARIAL));
			}
		}
		// Between them: the target, or the golden corners' clock while they glow.
		this.pill(W / 2 - 56, 6, 112, 32, 10);
		c.fillStyle = s.gold ? this.blend(0, 6, 0, 38, '#fde047', '#f59e0b') : '#05140cbf';
		c.fill();
		c.strokeStyle = s.gold ? '#fff3a0' : '#ffffff2e';
		c.stroke();
		const ink = s.gold ? '#3a2400' : '#bfe8c4';
		this.label(s.gold ? '★ GOLD CORNERS' : 'FIRST TO', W / 2, 15, 9, ink, 'center', false);
		this.label(s.gold ? `${Math.ceil(s.gold.t)}s` : `${s.goals}`, W / 2, 28.5, 14, s.gold ? ink : '#fff', 'center', false);
		c.restore();
	}

	private texts(sc: Scene, dt: number) {
		const s = sc.s;
		// In the middle of whatever is on view.
		const cx = sc.screen?.cx ?? CW / 2;
		const top = sc.screen ? Math.max(OY, sc.screen.top) : OY;
		const bottom = sc.screen ? Math.min(OY + FH, sc.screen.bottom) : OY + FH;
		const mid = (top + bottom) / 2;
		this.pops = this.pops.filter((p) => (p.t -= dt) > 0);
		this.pops.forEach((p, i) => {
			this.ctx.globalAlpha = Math.min(1, p.t * 2.5);
			// Each new call-out rises into its place, so it never crosses the one above.
			this.label(p.text, cx, top + 34 + i * 25 + Math.max(0, p.t - 1.65) * 60, 17, p.color);
			this.ctx.globalAlpha = 1;
		});
		if (this.flash && (this.flash.t -= dt) <= 0) this.flash = null;
		if (this.banner) {
			this.banner.t += dt;
			const b = this.banner;
			if (b.t > b.dur) this.banner = null;
			else {
				const grow = Math.min(1, b.t * 6);
				this.label(b.text, cx, mid - 8, Math.round(36 + grow * 28), b.color);
				if (b.sub) this.label(b.sub, cx, mid + 40, 20, '#fff');
			}
		}
		if (s.phase == 'serve' && (sc.hud || sc.screen)) this.label(s.timer > 1.3 ? 'GET READY' : 'READY…', cx, mid - 70, 30, '#ffe14a');
		if (sc.hint) {
			// On the pitch, along the near wall, on a strip dark enough to read.
			const c = this.ctx;
			const size = sc.hintSize ?? 11;
			// (Phones get it on two short lines, to fit between the thumb buttons.)
			const lines = sc.hint.split('\n');
			const step = size * 1.35;
			c.font = `bold ${size}px ${ARIAL}`;
			const w = Math.min(FW - 20, Math.max(...lines.map((l) => c.measureText(l).width)) + 22);
			const h = size + 8 + step * (lines.length - 1);
			const y = bottom - 8 - h;
			c.fillStyle = 'rgba(8,32,18,0.78)';
			c.fillRect(cx - w / 2, y, w, h);
			lines.forEach((l, i) => this.label(l, cx, y + 4 + size / 2 + step * i, size, '#eaffea', 'center', false, ARIAL));
		}
	}
}
