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
export const W = 100, H = 130, BLOCK = 6, CRATE_TOP = 108, FLOOR = 124;
const G = 150 * STEP * STEP;

export interface SnipState { x: number; y: number; px: number; py: number; cut: boolean[]; n: number; end: 'in' | 'out' | null }
export const begin = (l: SnipLevel): SnipState => ({ x: l.at[0], y: l.at[1], px: l.was[0], py: l.was[1], cut: l.ropes.map(() => false), n: 0, end: null });

/** Move everything on by one step. */
export function tick(l: SnipLevel, s: SnipState) {
	if (s.end) return;
	const ox = s.x, oy = s.y;
	s.x += ox - s.px;
	s.y += oy - s.py + G;
	s.px = ox;
	s.py = oy;
	for (const [cx, cy, r] of l.pegs) {
		const dx = s.x - cx, dy = s.y - cy, d = Math.sqrt(dx * dx + dy * dy), min = r + BLOCK * 0.8;
		if (d >= min || d === 0) continue;
		// Off the peg, with half the bounce.
		const nx = dx / d, ny = dy / d, vx = s.x - s.px, vy = s.y - s.py, into = vx * nx + vy * ny;
		s.x = cx + nx * min;
		s.y = cy + ny * min;
		s.px = s.x - (vx - 1.5 * into * nx);
		s.py = s.y - (vy - 1.5 * into * ny);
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
	if (s.y >= CRATE_TOP && s.py < CRATE_TOP) {
		if (Math.abs(s.x - l.crate.x) <= l.crate.w / 2 - 3) s.end = 'in';
	}
	if (!s.end && (s.y > FLOOR || s.x < -12 || s.x > W + 12)) s.end = 'out';
}

/** Play a whole go from its cuts. `longest`: steps to wait before giving up. */
export function replay(l: SnipLevel, cuts: Cut[], longest = 14400): SnipState {
	const s = begin(l);
	const last = Math.max(0, ...cuts.map((c) => c[0]));
	while (!s.end && s.n < longest) {
		for (const [n, i] of cuts) if (n === s.n && i >= 0 && i < s.cut.length) s.cut[i] = true;
		tick(l, s);
		if (s.n > last + 2400) break;
	}
	return s;
}
