// Snip: a block on ropes, and a crate to drop it in. The page plays it and the server plays it again
// from the cuts alone, so both use this: fixed steps, and only + − × ÷ and square roots, which
// every machine works out the same.

export interface SnipLevel {
	/** Where the block starts, and where it was a step before (so it can start on the move). */
	at: [number, number];
	was: [number, number];
	ropes: { a: [number, number]; l: number }[];
	crate: { x: number; w: number };
	pegs: [x: number, y: number, r: number][];
}
/** One cut: at which step, and which rope. */
export type Cut = [step: number, rope: number];

export const STEP = 1 / 240;
export const W = 100, H = 130, BLOCK = 6, CRATE_TOP = 108, CRATE_DEEP = 18;
/** Half the thickness of the crate's walls, and how far the block's middle keeps from them. */
const WALL = 1.2, NEAR = BLOCK * 0.93 + WALL;
/** Where the block's middle is when it's resting: on the crate's floor, or on the ground beside it. */
export const FLOOR_IN = CRATE_TOP + CRATE_DEEP - WALL - BLOCK, FLOOR = CRATE_TOP + CRATE_DEEP + 1 - BLOCK;
const G = 150 * STEP * STEP;

export interface SnipState {
	x: number;
	y: number;
	px: number;
	py: number;
	/** How far it has turned, and how fast it's turning (radians, a step). Only for show. */
	a: number;
	w: number;
	cut: boolean[];
	n: number;
	/** Times it has knocked against the crate, and steps since the last rope went. */
	knocks: number;
	loose: number;
	end: 'in' | 'out' | null;
}
export const begin = (l: SnipLevel): SnipState => ({ x: l.at[0], y: l.at[1], px: l.was[0], py: l.was[1], a: 0, w: 0, cut: l.ropes.map(() => false), n: 0, knocks: 0, loose: 0, end: null });

/** Keep the block `min` from a point: off it with some of the bounce, turning as it goes. True for a proper knock. */
function bump(s: SnipState, cx: number, cy: number, min: number, bounce: number): boolean {
	const dx = s.x - cx, dy = s.y - cy, d = Math.sqrt(dx * dx + dy * dy);
	if (d >= min || d === 0) return false;
	const nx = dx / d, ny = dy / d;
	let vx = s.x - s.px, vy = s.y - s.py;
	const into = vx * nx + vy * ny;
	if (into < 0) {
		vx -= (1 + bounce) * into * nx;
		vy -= (1 + bounce) * into * ny;
	}
	s.x = cx + nx * min;
	s.y = cy + ny * min;
	s.px = s.x - vx;
	s.py = s.y - vy;
	s.w = 0.4 * s.w + (0.6 * (vy * nx - vx * ny)) / BLOCK;
	return into < -0.12;
}

/** Move everything on by one step. */
export function tick(l: SnipLevel, s: SnipState) {
	if (s.end) return;
	const ox = s.x, oy = s.y;
	s.x += ox - s.px;
	s.y += oy - s.py + G;
	s.px = ox;
	s.py = oy;
	s.a += s.w;
	for (const [cx, cy, r] of l.pegs) bump(s, cx, cy, r + BLOCK * 0.8, 0.5);
	// The crate's two walls. On top of one it tips off to whichever side more of it is over.
	const half = l.crate.w / 2;
	if (s.y > CRATE_TOP - NEAR) for (const x of [l.crate.x - half, l.crate.x + half]) {
		// Balanced right on the edge: the benefit of the doubt goes in.
		if (s.y < CRATE_TOP && Math.abs(s.x - x) < 0.15) s.x += x < l.crate.x ? 0.02 : -0.02;
		if (bump(s, x, Math.max(CRATE_TOP, Math.min(CRATE_TOP + CRATE_DEEP, s.y)), NEAR, 0.3)) s.knocks++;
	}
	for (let k = 0; k < 6; k++) l.ropes.forEach((r, i) => {
		if (s.cut[i]) return;
		const dx = s.x - r.a[0], dy = s.y - r.a[1], d = Math.sqrt(dx * dx + dy * dy);
		if (d > r.l) {
			s.x = r.a[0] + (dx / d) * r.l;
			s.y = r.a[1] + (dy / d) * r.l;
		}
	});
	s.n++;
	if (s.cut.every(Boolean)) s.loose++;
	if (s.x > l.crate.x - half && s.x < l.crate.x + half) {
		if (s.y >= FLOOR_IN) {
			s.y = FLOOR_IN;
			s.end = 'in';
		}
	} else if (s.y >= FLOOR) {
		s.y = FLOOR;
		s.end = 'out';
	}
	// Off the page, or stuck balancing somewhere for ten seconds.
	if (!s.end && (s.x < -12 || s.x > W + 12 || s.loose > 2400)) s.end = 'out';
}

/** Play a whole go from its cuts. `longest`: steps to wait before giving up. */
export function replay(l: SnipLevel, cuts: Cut[], longest = 14400): SnipState {
	const s = begin(l);
	const last = Math.max(0, ...cuts.map((c) => c[0]));
	while (!s.end && s.n < longest) {
		for (const [n, i] of cuts) if (n === s.n && i >= 0 && i < s.cut.length) s.cut[i] = true;
		tick(l, s);
		if (s.n > last + 2600) break;
	}
	return s;
}
