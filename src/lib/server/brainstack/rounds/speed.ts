// Speed: quick hands. The page plays these live and sends what was done; the server works out the
// score from that, going over it again itself where it can.
import { type Cut, CRATE_TOP, type SnipLevel, begin, replay, tick } from '$lib/games/brainstack/snip';
import { RUNS } from '../data/quiz';
import { type Makers, type Rng, clamp, fresh, hash, list, num } from '../kit';

const SEMI: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
/** "C#4" as a MIDI number. */
export const midi = (n: string) => SEMI[n.slice(0, -1)] + 12 * (Number(n.at(-1)) + 1);

// ── Snip: levels that can be done, with a little room for error ──
const r2 = (v: number) => Math.round(v * 100) / 100;
/** Where the block comes down to the height of the crate's top, or null if it never does. (With the crate out of the way.) */
function lands(l: SnipLevel, cuts: Cut[]): number | null {
	const s = begin(l), last = Math.max(...cuts.map((c) => c[0]));
	while (!s.end && s.n < last + 1800) {
		for (const [n, i] of cuts) if (n === s.n) s.cut[i] = true;
		tick(l, s);
		if (s.y >= CRATE_TOP && s.py < CRATE_TOP) return s.x;
	}
	return null;
}
/** How many steps either side of a cut still get it in. */
function room(l: SnipLevel, cuts: Cut[]) {
	let n = 1;
	const last = cuts.length - 1;
	for (const d of [-1, 1]) for (let k = 1; k < 80; k++) {
		const moved = cuts.map((c, i): Cut => (i === last ? [c[0] + d * k, c[1]] : c));
		if (moved[last][0] < 1 || replay(l, moved).end !== 'in') break;
		n++;
	}
	return n;
}
function swing(r: Rng): { l: SnipLevel; cuts: Cut[] } {
	for (;;) {
		const a: [number, number] = [r.int(36, 64), r.int(8, 16)], len = r.int(38, 50), side = r.chance(0.5) ? 1 : -1, deg = (r.int(48, 66) * Math.PI) / 180;
		const at: [number, number] = [r2(a[0] + side * len * Math.sin(deg)), r2(a[1] + len * Math.cos(deg))];
		const l: SnipLevel = { at, was: at, ropes: [{ a, l: len }], crate: { x: -500, w: 24 }, pegs: [] };
		const cuts: Cut[] = [[r.int(40, 520), 0]], x = lands(l, cuts);
		if (x === null || x < 16 || x > 84 || Math.abs(x - a[0]) < 22) continue;
		l.crate.x = Math.round(x);
		if (room(l, cuts) >= 22) return { l, cuts };
	}
}
function pair(r: Rng, peg: boolean): { l: SnipLevel; cuts: Cut[] } {
	for (;;) {
		const a: [number, number] = [r.int(12, 34), r.int(8, 20)], b: [number, number] = [r.int(66, 88), r.int(8, 20)], at: [number, number] = [r.int(40, 60), r.int(42, 58)];
		const len = (p: [number, number]) => r2(Math.sqrt((p[0] - at[0]) ** 2 + (p[1] - at[1]) ** 2));
		const l: SnipLevel = { at, was: at, ropes: [{ a, l: len(a) }, { a: b, l: len(b) }], crate: { x: -500, w: peg ? 22 : 24 }, pegs: [] };
		const one = r.int(0, 1), cuts: Cut[] = [[80, one], [80 + r.int(50, 400), 1 - one]], x = lands(l, cuts);
		if (x === null || x < 15 || x > 85 || Math.abs(x - at[0]) < 24) continue;
		l.crate.x = Math.round(x);
		if (peg) {
			// Something in the way of the easy drop, but not of the way that works.
			l.pegs = [[r.int(34, 66), r.int(76, 92), r.int(4, 6)]];
			if (replay(l, cuts).end !== 'in') continue;
		}
		if (room(l, cuts) >= (peg ? 18 : 20)) return { l, cuts };
	}
}

// ── Maze ──
interface Maze { w: number; h: number; open: number[]; way: number[] }
/** Doors out of each cell: 1 up, 2 right, 4 down, 8 left. */
function maze(r: Rng, w: number, h: number): Maze {
	const open = Array(w * h).fill(0), seen = new Set([0]), stack = [0];
	const next = (i: number, d: number) => (d === 0 ? (i >= w ? i - w : -1) : d === 1 ? (i % w < w - 1 ? i + 1 : -1) : d === 2 ? (i < w * (h - 1) ? i + w : -1) : i % w ? i - 1 : -1);
	while (stack.length) {
		const at = stack[stack.length - 1], d = r.shuffle([0, 1, 2, 3]).find((k) => next(at, k) >= 0 && !seen.has(next(at, k)));
		if (d === undefined) stack.pop();
		else {
			const to = next(at, d);
			open[at] |= 1 << d;
			open[to] |= 1 << ((d + 2) % 4);
			seen.add(to);
			stack.push(to);
		}
	}
	const prev = new Map([[0, -1]]), q = [0];
	for (const i of q) for (let d = 0; d < 4; d++) if (open[i] & (1 << d) && !prev.has(next(i, d))) {
		prev.set(next(i, d), i);
		q.push(next(i, d));
	}
	const way = [w * h - 1];
	while (prev.get(way[0])! >= 0) way.unshift(prev.get(way[0])!);
	return { w, h, open, way };
}

const ROWS = 80, GOES = 8, FLOORS = 10;
export const speed: Makers = {
	tiles: {
		make(r, used) {
			const name = fresh(r, Object.keys(RUNS), (x) => x, used), tune = RUNS[name].split(' ').map(midi);
			const rows: number[] = [];
			for (let i = 0; i < ROWS; i++) {
				let k = r.int(0, 3);
				if (k === rows[i - 1] && r.chance(0.7)) k = (k + r.int(1, 3)) % 4;
				rows.push(k);
			}
			return { key: name, pub: { rows, notes: rows.map((_, i) => tune[i % tune.length]), name }, secret: { rows } };
		},
		score(s: { rows: number[] }, answer) {
			let at = 0, wrong = 0, last: number | null = null;
			const gaps: number[] = [];
			// (Each tap is the key and when it was; a bare key will do.)
			for (const t of list(answer, 400)) {
				const k = num(Array.isArray(t) ? t[0] : t), when = Array.isArray(t) ? num(t[1]) : null;
				if (k === null) continue;
				if (k === s.rows[at]) {
					at++;
					if (when !== null) {
						if (last !== null) gaps.push(Math.max(0, when - last));
						last = when;
					}
				} else wrong++;
				if (at >= s.rows.length) break;
			}
			const you = (pace: number, right: number) => `${at} key${at === 1 ? '' : 's'}, ${pace.toFixed(1)} a second, ${Math.round(right * 100)}% right`;
			const best = '72 keys at 3 a second, with no misses';
			if (!at) return { base: 0, you: 'No keys', best, noSpeed: true, reveal: { at, wrong } };
			// Three things count: how many keys (40), how quickly one follows another (30), and how few misses (30).
			// The pace is the middle gap between right keys, so one stumble doesn't spoil it.
			const mid = gaps.sort((a, b) => a - b)[Math.floor(gaps.length / 2)], pace = Math.min(9.9, gaps.length >= 5 ? 1000 / Math.max(1, mid) : at / 25), right = at / (at + wrong);
			const share = (v: number, lo: number, hi: number) => Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
			// (A handful of keys proves neither speed nor care; and hitting everything isn't playing.)
			const enough = Math.min(1, at / 24), clean = share(right, 0.4, 0.8);
			const keys = Math.round(40 * share(at, 0, 72) * clean), speed = Math.round(30 * share(pace, 1, 3) * enough * clean), care = Math.round(30 * share(right, 0.7, 1) * enough);
			const parts = [{ name: 'Keys', got: keys, of: 40, say: `${at} of 72` }, { name: 'Speed', got: speed, of: 30, say: `${pace.toFixed(1)} a second` }, { name: 'Accuracy', got: care, of: 30, say: wrong ? `${Math.round(right * 100)}%, ${wrong} miss${wrong > 1 ? 'es' : ''}` : 'no misses' }];
			return { base: clamp(keys + speed + care), you: you(pace, right), best, noSpeed: true, note: clean < 1 ? 'With under 80% right, keys and speed count for less.' : undefined, reveal: { at, wrong, parts } };
		},
		hint: () => 'On a keyboard, D F J K are the four keys. A miss costs more than a moment’s care.'
	},
	reflex: {
		make(r) {
			const red = new Set(r.sample([2, 3, 4, 5, 6, 7], 2));
			const goes = Array.from({ length: GOES }, (_, i) => ({ wait: r.int(900, 2900), red: red.has(i) }));
			return { key: hash(JSON.stringify(goes)), pub: { goes }, secret: { goes } };
		},
		score(s: { goes: { red: boolean }[] }, answer) {
			const got = list(answer, GOES).map(num);
			// (Under a tenth of a second isn't a reaction: it's a guess.)
			const marks = s.goes.map((g, i) => (i >= got.length ? 0 : g.red ? (got[i] === null ? 100 : 0) : got[i] === null || got[i]! < 100 ? 0 : clamp(Math.round(100 - (got[i]! - 260) * 0.22))));
			const done = got.some((x) => x !== null && x >= 100), ok = got.filter((x, i) => x !== null && x >= 100 && s.goes[i] && !s.goes[i].red) as number[];
			const mean = ok.length ? Math.round(ok.reduce((a, b) => a + b, 0) / ok.length) : null;
			return { base: done ? Math.round(marks.reduce((a, b) => a + b, 0) / GOES) : 0, you: mean === null ? 'No good taps' : `${mean} ms on average`, best: '260 ms or quicker', noSpeed: true, reveal: { marks } };
		},
		hint: () => `Two of the ${GOES} are red.`
	},
	snip: {
		make(r) {
			const three = [swing(r), pair(r, false), pair(r, true)];
			return { key: hash(JSON.stringify(three)), pub: { levels: three.map((x) => x.l) }, secret: { levels: three.map((x) => x.l), cuts: three.map((x) => x.cuts) } };
		},
		score(s: { levels: SnipLevel[]; cuts: Cut[][] }, answer) {
			const tries = [0, 0, 0], won = [false, false, false];
			for (const t of list(answer, 80) as { l?: unknown; cuts?: unknown }[]) {
				const l = num(t?.l);
				if (l === null || !s.levels[l] || won[l]) continue;
				tries[l]++;
				const cuts = list(t.cuts, 4).map((c) => list(c, 2).map(num)).filter((c) => c.length === 2 && c.every((v) => v !== null && Number.isInteger(v) && v >= 0 && v < 14400)) as Cut[];
				if (cuts.length && replay(s.levels[l], cuts).end === 'in') won[l] = true;
			}
			const marks = won.map((w, i) => (w ? [100, 80, 64, 52][tries[i] - 1] ?? 42 : 0));
			return { base: Math.round(marks.reduce((a, b) => a + b, 0) / 3), you: `${won.filter(Boolean).length} of 3 crates, ${tries.reduce((a, b) => a + b, 0)} goes`, best: 'All three, first go', reveal: { marks } };
		},
		hint: () => 'Let it swing out towards the crate, and cut just before it gets to the top of the swing.'
	},
	maze: {
		make(r) {
			for (;;) {
				const m = maze(r, 10, 12);
				if (m.way.length < 34 || m.way.length > 56) continue;
				return { key: hash(m.open.join()), pub: { w: m.w, h: m.h, open: m.open }, secret: m };
			}
		},
		score(s: Maze, answer, { left }) {
			const end = s.w * s.h - 1;
			let at = 0, far = 0;
			for (const v of list(answer, 2000).map(num).slice(1)) {
				if (v === null) break;
				const d = [-s.w, 1, s.w, -1].indexOf(v - at);
				if (d < 0 || !(s.open[at] & (1 << d))) break;
				at = v;
				far = Math.max(far, s.way.indexOf(at));
				if (at === end) break;
			}
			const out = at === end;
			return { base: out ? clamp(Math.round(55 + 45 * Math.min(1, left / 0.62))) : Math.round((45 * far) / s.way.length), you: out ? `Out with ${Math.round(left * 45)} seconds left` : far ? `${Math.round((100 * far) / s.way.length)}% of the way` : 'Still at the start', best: 'Out with 28 seconds left', noSpeed: true, reveal: { way: s.way } };
		},
		hint: (s: Maze) => {
			const mid = s.way[Math.floor(s.way.length / 2)];
			return `Halfway, the way out goes through row ${Math.floor(mid / s.w) + 1}, column ${(mid % s.w) + 1}.`;
		}
	},
	steady: {
		make(r) {
			const floors = Array.from({ length: FLOORS }, (_, i) => ({ from: r.chance(0.5) ? 1 : -1, speed: 58 + i * 9 + r.int(0, 8) }));
			return { key: hash(JSON.stringify(floors)), pub: { floors, w: 42 }, secret: { floors, w: 42 } };
		},
		score(s: { w: number }, answer) {
			let x = 50, w = s.w, sum = 0, n = 0, neat = 0;
			for (const v of list(answer, FLOORS).map(num)) {
				if (v === null || v < 0 || v > 100) break;
				const off = Math.abs(v - x);
				// A miss loses that block, and the stack carries on.
				if (off >= w) continue;
				if (off <= 1.4) neat++;
				else {
					x = (v + x) / 2;
					w -= off;
				}
				n++;
				sum += w / s.w;
			}
			return { base: clamp(Math.round(106 * (sum / FLOORS) ** 0.85)), you: `${n} of ${FLOORS} landed${neat ? `, ${neat} dead on` : ''}`, best: `All ${FLOORS}, dead on`, noSpeed: true, reveal: { n } };
		},
		hint: () => 'Each one moves a little faster than the last. Tap as its edge reaches the edge below.'
	},
	countup: {
		make(r) {
			const cells = r.shuffle(Array.from({ length: 20 }, (_, i) => i + 1));
			return { key: hash(cells.join()), pub: { cells }, secret: { n: 20 } };
		},
		score(_s, answer, { left }) {
			const [n, wrong] = [0, 1].map((k) => num(list(answer, 2)[k]) ?? 0), got = clamp(Math.floor(n), 0, 20), miss = clamp(Math.floor(wrong), 0, 50);
			if (got < 20) return { base: Math.round(got * 2), you: `Up to ${got}`, best: '20, in 14 seconds', noSpeed: true, reveal: {} };
			const secs = 40 * (1 - left) + miss;
			return { base: clamp(Math.round(100 - (secs - 14) * 2.5), 42, 100), you: `${Math.round(secs)} seconds${miss ? ` with ${miss} wrong` : ''}`, best: '20, in 14 seconds', noSpeed: true, reveal: {} };
		},
		hint: () => 'While you tap one, look for the next.'
	}
};
