// Logic: grids, switches, routes and chess.
import CHESS from '../data/chess.json';
import { type Makers, type Rng, clamp, fresh, hash, list, num } from '../kit';

/** Solved puzzles: 60 to 100, full marks with half the clock left. */
const timed = (left: number) => Math.round(60 + 40 * Math.min(1, left / 0.5));

// ── Mini Sudoku: 6×6, boxes two high and three wide ──
const boxOf = (i: number) => Math.floor(Math.floor(i / 6) / 2) * 2 + Math.floor((i % 6) / 3);
const peers = Array.from({ length: 36 }, (_, i) => Array.from({ length: 36 }, (_, j) => j).filter((j) => j !== i && (Math.floor(i / 6) === Math.floor(j / 6) || i % 6 === j % 6 || boxOf(i) === boxOf(j))));
function solveSudoku(g: number[], max: number, r?: Rng): number[][] {
	const out: number[][] = [];
	const go = () => {
		let at = -1, opts: number[] = [];
		for (let i = 0; i < 36; i++) {
			if (g[i]) continue;
			const o = [1, 2, 3, 4, 5, 6].filter((v) => !peers[i].some((p) => g[p] === v));
			if (at < 0 || o.length < opts.length) {
				at = i;
				opts = o;
			}
			if (!o.length) return;
		}
		if (at < 0) return void out.push([...g]);
		for (const v of r ? r.shuffle(opts) : opts) {
			g[at] = v;
			go();
			g[at] = 0;
			if (out.length >= max) return;
		}
	};
	go();
	return out;
}

// ── Picture Grid: row and column runs ──
const runs = (line: number[]) => {
	const out: number[] = [];
	let n = 0;
	for (const v of [...line, 0]) {
		if (v) n++;
		else if (n) {
			out.push(n);
			n = 0;
		}
	}
	return out.length ? out : [0];
};
function countPictures(rows: number[][], cols: number[][], n: number): number {
	const lines = Array.from({ length: 1 << n }, (_, m) => Array.from({ length: n }, (_, i) => (m >> i) & 1));
	const fits = rows.map((want) => lines.filter((l) => runs(l).join() === want.join()));
	let found = 0;
	const grid: number[][] = [];
	const go = (y: number) => {
		if (found > 1) return;
		if (y === n) {
			if (cols.every((c, x) => runs(grid.map((g) => g[x])).join() === c.join())) found++;
			return;
		}
		for (const l of fits[y]) {
			grid[y] = l;
			// Stop early when a column already has too many.
			if (cols.every((c, x) => { let s = 0; for (let k = 0; k <= y; k++) s += grid[k][x]; return s <= c.reduce((a, b) => a + b, 0); })) go(y + 1);
		}
		grid.length = y;
	};
	go(0);
	return found;
}

// ── Who Owns What ──
const PEOPLE = ['Ana', 'Ben', 'Chloe', 'Dev', 'Elif', 'Finn', 'Grace', 'Hugo', 'Ines', 'Jonah', 'Kemi', 'Leo', 'Maya', 'Noor', 'Omar', 'Priya', 'Ravi', 'Sofia', 'Tom', 'Yuki'];
const THINGS: { name: string; has: string; hasnt: string; who: string; items: string[] }[] = [
	{ name: 'Pet', has: 'has the', hasnt: 'doesn’t have the', who: 'The {} owner', items: ['cat', 'dog', 'parrot', 'rabbit', 'lizard', 'goldfish'] },
	{ name: 'Drink', has: 'drinks', hasnt: 'doesn’t drink', who: 'The {} drinker', items: ['tea', 'coffee', 'juice', 'cocoa', 'milk', 'lemonade'] },
	{ name: 'Sport', has: 'plays', hasnt: 'doesn’t play', who: 'The {} player', items: ['tennis', 'football', 'chess', 'golf', 'hockey', 'cricket'] },
	{ name: 'Car', has: 'drives the', hasnt: 'doesn’t drive the', who: 'The {} car’s driver', items: ['red', 'blue', 'green', 'yellow', 'white', 'black'] },
	{ name: 'Instrument', has: 'plays the', hasnt: 'doesn’t play the', who: 'The {} player', items: ['violin', 'drums', 'piano', 'flute', 'guitar', 'harp'] }
];
const perms = (n: number): number[][] => (n === 0 ? [[]] : perms(n - 1).flatMap((p) => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)])));
const P4 = perms(4);

// ── Switchboard: 4×4 ──
const flips = Array.from({ length: 16 }, (_, i) => {
	const x = i % 4, y = i >> 2;
	let m = 1 << i;
	if (x) m |= 1 << (i - 1);
	if (x < 3) m |= 1 << (i + 1);
	if (y) m |= 1 << (i - 4);
	if (y < 3) m |= 1 << (i + 4);
	return m;
});
const bits = (n: number) => n.toString(2).replace(/0/g, '').length;
const lit = (taps: number) => flips.reduce((m, f, i) => (taps & (1 << i) ? m ^ f : m), 0);
let fewest: Map<number, number> | null = null;
/** The fewest taps that clear each pattern (worked out once). */
const tapsFor = () => {
	if (fewest) return fewest;
	fewest = new Map();
	for (let t = 0; t < 65536; t++) {
		const l = lit(t), had = fewest.get(l);
		if (had === undefined || bits(t) < bits(had)) fewest.set(l, t);
	}
	return fewest;
};

// ── Slide Tiles: every position's distance from solved ──
let slides: Map<string, number> | null = null;
const around = Array.from({ length: 9 }, (_, i) => [i % 3 ? i - 1 : -1, i % 3 < 2 ? i + 1 : -1, i - 3, i + 3].filter((j) => j >= 0 && j < 9));
const slideMoves = (s: string) => {
	const e = s.indexOf('0');
	return around[e].map((j) => {
		const a = s.split('');
		[a[e], a[j]] = [a[j], a[e]];
		return a.join('');
	});
};
/** Positions up to 16 moves away (further than any puzzle we set). */
const slideMap = () => {
	if (slides) return slides;
	slides = new Map([['123456780', 0]]);
	let edge = ['123456780'];
	for (let d = 1; d <= 16; d++) {
		const next: string[] = [];
		for (const s of edge) for (const m of slideMoves(s)) if (!slides.has(m)) {
			slides.set(m, d);
			next.push(m);
		}
		edge = next;
	}
	return slides;
};

// ── Knight Route ──
const KN = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const hops = (sq: number) => KN.map(([r, c]) => [(sq >> 3) + r, (sq & 7) + c]).filter(([r, c]) => r >= 0 && r < 8 && c >= 0 && c < 8).map(([r, c]) => r * 8 + c);
export function danger(pieces: Record<number, string>): Set<number> {
	const out = new Set<number>();
	const add = (r: number, c: number) => {
		if (r < 0 || r > 7 || c < 0 || c > 7) return false;
		out.add(r * 8 + c);
		return !(r * 8 + c in pieces);
	};
	for (const [s, p] of Object.entries(pieces)) {
		const r = +s >> 3, c = +s & 7;
		if (p === 'p') [-1, 1].forEach((d) => add(r + 1, c + d));
		const dirs = p === 'r' ? [[0, 1], [0, -1], [1, 0], [-1, 0]] : p === 'b' ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : [];
		for (const [dr, dc] of dirs) for (let k = 1; k < 8 && add(r + dr * k, c + dc * k); k++);
	}
	return out;
}
function knightSteps(from: number, to: number, bad: Set<number>): number[] | null {
	const prev = new Map<number, number>([[from, -1]]);
	const q = [from];
	for (const s of q) {
		if (s === to) {
			const path = [s];
			while (prev.get(path[0])! >= 0) path.unshift(prev.get(path[0])!);
			return path;
		}
		for (const n of hops(s)) if (!bad.has(n) && !prev.has(n)) {
			prev.set(n, s);
			q.push(n);
		}
	}
	return null;
}

// ── Chess positions (made by scripts/brainstack/make-chess.ts) ──
interface Best { id: string; fen: string; best: string; line: string; moves: Record<string, number>; kind: string }
interface Mate { id: string; fen: string; first: string; san: string; tree: Record<string, { reply: string; mates: string[] }>; line: string }
const BANK = CHESS as unknown as { best: Best[]; mate2: Mate[]; eval?: unknown[] };

export const logic: Makers = {
	sudoku: {
		make(r) {
			const full = solveSudoku(Array(36).fill(0), 1, r)[0];
			const g = [...full];
			let given = 36;
			for (const i of r.shuffle(Array.from({ length: 36 }, (_, k) => k))) {
				if (given <= 15) break;
				const v = g[i];
				g[i] = 0;
				if (solveSudoku([...g], 2).length > 1) g[i] = v;
				else given--;
			}
			return { key: hash(g.join('')), pub: { grid: g }, secret: { full, grid: g } };
		},
		score(s: { full: number[]; grid: number[] }, answer, { left }) {
			const got = list(answer, 36).map((v) => num(v) ?? 0);
			const open = s.full.map((_, i) => i).filter((i) => !s.grid[i]);
			const right = open.filter((i) => got[i] === s.full[i]).length;
			const wrong = open.filter((i) => got[i] && got[i] !== s.full[i]).length;
			const done = right === open.length;
			return { base: done ? timed(left) : clamp(Math.round((55 * Math.max(0, right - wrong)) / open.length)), you: done ? 'Solved' : `${right} of ${open.length} cells`, best: 'Solved', reveal: { full: s.full, got }, noSpeed: true };
		},
		hint(s: { full: number[]; grid: number[] }) {
			const open = s.full.map((_, i) => i).filter((i) => !s.grid[i]);
			return open.slice(0, 40).filter((_, k) => k % Math.ceil(open.length / 4) === 1).map((i) => `row ${Math.floor(i / 6) + 1}, column ${(i % 6) + 1} is ${s.full[i]}`).slice(0, 4).join('; ').replace(/^r/, 'R') + '.';
		}
	},
	picture: {
		make(r) {
			const n = 6;
			for (;;) {
				const g = Array.from({ length: n }, () => Array.from({ length: n }, () => (r.chance(0.58) ? 1 : 0)));
				const rows = g.map(runs), cols = g[0].map((_, x) => runs(g.map((l) => l[x])));
				if (rows.some((x) => x[0] === 0) || cols.some((x) => x[0] === 0) || countPictures(rows, cols, n) !== 1) continue;
				return { key: hash(g.flat().join('')), pub: { n, rows, cols }, secret: { g: g.flat() } };
			}
		},
		score(s: { g: number[] }, answer, { left }) {
			const got = list(answer, 64).map((v) => (v ? 1 : 0));
			const ok = s.g.filter((v, i) => v === (got[i] ?? 0)).length;
			const done = ok === s.g.length;
			return { base: done ? timed(left) : clamp(Math.round(((ok / s.g.length - 0.5) / 0.5) * 50)), you: done ? 'Solved' : `${ok} of ${s.g.length} squares`, best: 'Solved', reveal: { g: s.g, got }, noSpeed: true };
		},
		hint: (s: { g: number[] }) => `Row 1 is ${s.g.slice(0, 6).map((v) => (v ? '■' : '□')).join('')} and row 4 is ${s.g.slice(18, 24).map((v) => (v ? '■' : '□')).join('')}.`
	},
	whoowns: {
		make(r) {
			for (;;) {
				const who = r.sample(PEOPLE, 4).sort();
				const [A, B] = r.sample(THINGS, 2);
				const a = r.sample(A.items, 4), b = r.sample(B.items, 4);
				if (A.who === B.who) continue;
				// Person i has a[pa[i]] and b[pb[i]].
				const pa = r.pick(P4), pb = r.pick(P4);
				type Clue = { t: string; w: number; ok: (x: number[], y: number[]) => boolean };
				const cl: Clue[] = [];
				const say = (T: (typeof THINGS)[number], item: string) => T.who.replace('{}', item);
				for (let i = 0; i < 4; i++) {
					for (let k = 0; k < 4; k++) {
						if (pa[i] !== k) cl.push({ t: `${who[i]} ${A.hasnt} ${a[k]}.`.replace(/(the \w+)\.$/, A.name === 'Car' ? '$1 car.' : '$1.'), w: 1, ok: (x) => x[i] !== k });
						if (pb[i] !== k) cl.push({ t: `${who[i]} ${B.hasnt} ${b[k]}.`.replace(/(the \w+)\.$/, B.name === 'Car' ? '$1 car.' : '$1.'), w: 1, ok: (_x, y) => y[i] !== k });
					}
					const p = i;
					cl.push({ t: `${say(A, a[pa[p]])} ${B.has} ${b[pb[p]]}${B.name === 'Car' ? ' car' : ''}.`, w: 0.35, ok: (x, y) => y[x.indexOf(pa[p])] === pb[p] });
					const q = (p + r.int(1, 3)) % 4;
					cl.push({ t: `${say(A, a[pa[p]])} ${B.hasnt} ${b[pb[q]]}${B.name === 'Car' ? ' car' : ''}.`, w: 0.8, ok: (x, y) => y[x.indexOf(pa[p])] !== pb[q] });
					// Told outright, for two of the four at most.
					if (i < 2) cl.push({ t: `${who[p]} ${A.has} ${a[pa[p]]}${A.name === 'Car' ? ' car' : ''}.`, w: 0.7, ok: (x) => x[p] === pa[p] });
					const [o1, o2] = r.shuffle([p, (p + r.int(1, 3)) % 4]);
					cl.push({ t: `Either ${who[o1]} or ${who[o2]} ${A.has} ${a[pa[p]]}${A.name === 'Car' ? ' car' : ''}.`, w: 0.5, ok: (x) => x[o1] === pa[p] || x[o2] === pa[p] });
				}
				// Take clues that rule something out until only one arrangement is left, then drop spares.
				let left = P4.flatMap((x) => P4.map((y) => [x, y] as const));
				let take: Clue[] = [];
				// (The ones that say more tend to come first, or it would take too many.)
				for (const { c } of cl.map((c) => ({ c, k: r() * c.w })).sort((a, b) => a.k - b.k)) {
					const next = left.filter(([x, y]) => c.ok(x, y));
					if (next.length < left.length) {
						take.push(c);
						left = next;
					}
					if (left.length === 1) break;
				}
				for (const c of [...take]) {
					const without = take.filter((x) => x !== c);
					if (P4.flatMap((x) => P4.map((y) => [x, y] as const)).filter(([x, y]) => without.every((k) => k.ok(x, y))).length === 1) take = without;
				}
				if (left.length !== 1 || take.length > 7 || take.length < 5) continue;
				const right = who.map((_, i) => [a[pa[i]], b[pb[i]]]);
				return { key: hash(take.map((c) => c.t).join()), pub: { people: who, sets: [{ name: A.name, items: r.shuffle(a) }, { name: B.name, items: r.shuffle(b) }], clues: take.map((c) => c.t) }, secret: { people: who, right } };
			}
		},
		score(s: { people: string[]; right: string[][] }, answer, { left }) {
			const got = list(answer, 4).map((x) => list(x, 2).map(String));
			const ok = s.right.flatMap((p, i) => p.map((v, k) => got[i]?.[k] === v)).filter(Boolean).length;
			return { base: ok === 8 ? timed(left) : Math.round(ok * 6), you: ok === 8 ? 'All matched' : `${ok} of 8 right`, best: s.right.map((p, i) => `${s.people[i]}: ${p.join(', ')}`).join(' · '), reveal: { right: s.right, got }, noSpeed: true };
		},
		hint: (s: { people: string[]; right: string[][] }) => `${s.people[1]}: ${s.right[1].join(' and ')}.`
	},
	switchboard: {
		make(r) {
			const map = tapsFor();
			for (;;) {
				let t = 0;
				for (const i of r.sample(Array.from({ length: 16 }, (_, k) => k), r.int(4, 6))) t |= 1 << i;
				const l = lit(t), best = map.get(l)!;
				if (bits(best) < 4 || bits(best) > 5) continue;
				return { key: `l${l}`, pub: { n: 4, on: l }, secret: { on: l, best, min: bits(best) } };
			}
		},
		score(s: { on: number; best: number; min: number }, answer) {
			const taps = list(answer, 200).map(num).filter((v): v is number => v !== null && v >= 0 && v < 16);
			let l = s.on;
			for (const t of taps) l ^= flips[t];
			const reveal = { taps: Array.from({ length: 16 }, (_, i) => i).filter((i) => s.best & (1 << i)) };
			if (l) return { base: clamp(Math.round(25 * (1 - bits(l) / Math.max(1, bits(s.on))))), you: `${bits(l)} still on`, best: `${s.min} taps`, reveal };
			return { base: taps.length <= s.min ? 100 : clamp(Math.round(50 + 50 * (s.min / taps.length) ** 1.2)), you: `Off in ${taps.length} taps`, best: `${s.min} taps`, reveal };
		},
		hint: (s: { best: number }) => {
			const t = Array.from({ length: 16 }, (_, i) => i).filter((i) => s.best & (1 << i));
			return `Tap row ${(t[0] >> 2) + 1}, column ${(t[0] % 4) + 1} and row ${(t[1] >> 2) + 1}, column ${(t[1] % 4) + 1}.`;
		}
	},
	slide: {
		make(r) {
			const want = r.int(10, 14);
			const all = [...slideMap()].filter(([, d]) => d === want);
			const [s] = r.pick(all);
			return { key: `t${s}`, pub: { start: s.split('').map(Number) }, secret: { start: s, min: want } };
		},
		score(s: { start: string; min: number }, answer) {
			// The tiles tapped, in order: each has to be beside the gap.
			let at = s.start, n = 0;
			for (const v of list(answer, 400).map(num)) {
				const i = at.indexOf(String(v)), e = at.indexOf('0');
				if (v === null || v < 1 || i < 0 || !around[e].includes(i)) continue;
				const a = at.split('');
				[a[e], a[i]] = [a[i], a[e]];
				at = a.join('');
				n++;
			}
			const home = at.split('').filter((c, i) => c === '123456780'[i] && c !== '0').length;
			if (home < 8) return { base: home * 4, you: `${home} of 8 tiles home`, best: `${s.min} moves` };
			return { base: n <= s.min ? 100 : clamp(Math.round(60 + 40 * (s.min / n))), you: `Solved in ${n} moves`, best: `${s.min} moves` };
		},
		hint(s: { start: string }) {
			const path: number[] = [];
			let at = s.start;
			for (let k = 0; k < 4; k++) {
				const d = slideMap().get(at)!;
				const next = slideMoves(at).find((m) => slideMap().get(m) === d - 1)!;
				path.push(Number(next[at.indexOf('0')]));
				at = next;
			}
			return `Start by sliding ${path.join(', then ')}.`;
		}
	},
	gems: {
		make(r) {
			const n = 5, steps = 9;
			for (;;) {
				const g = Array.from({ length: n * n }, (_, i) => (i === 0 ? 0 : r.chance(0.28) ? 0 : r.pick([1, 1, 2, 2, 3, 4, 5, r.chance(0.35) ? 9 : 2])));
				let best = 0, path: number[] = [];
				const seen = new Array(n * n).fill(false);
				const go = (at: number, left: number, sum: number, way: number[]) => {
					if (sum > best) {
						best = sum;
						path = [...way];
					}
					if (!left) return;
					const x = at % n, y = Math.floor(at / n);
					for (const j of [x ? at - 1 : -1, x < n - 1 ? at + 1 : -1, y ? at - n : -1, y < n - 1 ? at + n : -1]) {
						if (j < 0 || seen[j]) continue;
						seen[j] = true;
						way.push(j);
						go(j, left - 1, sum + g[j], way);
						way.pop();
						seen[j] = false;
					}
				};
				seen[0] = true;
				go(0, steps, 0, [0]);
				if (best < 22) continue;
				return { key: hash(g.join()), pub: { n, steps, g }, secret: { n, steps, g, best, path } };
			}
		},
		score(s: { n: number; steps: number; g: number[]; best: number; path: number[] }, answer) {
			const got = list(answer, s.steps + 1).map(num);
			let at = 0, sum = 0;
			const seen = new Set([0]);
			for (const v of got.slice(got[0] === 0 ? 1 : 0, s.steps + 1)) {
				if (v === null || seen.has(v) || v < 0 || v >= s.g.length) break;
				if (Math.abs((v % s.n) - (at % s.n)) + Math.abs(Math.floor(v / s.n) - Math.floor(at / s.n)) !== 1) break;
				seen.add(v);
				sum += s.g[v];
				at = v;
			}
			return { base: clamp(Math.round(100 * (sum / s.best) ** 1.6)), you: `${sum} gems`, best: `${s.best} gems`, reveal: { path: s.path, got } };
		},
		hint: (s: { path: number[]; best: number }) => `The best haul is ${s.best}, and it starts by going ${s.path[1] === 1 ? 'right' : 'down'}, then ${s.path[2] === s.path[1] + 1 ? 'right' : s.path[2] === s.path[1] + 5 ? 'down' : s.path[2] === s.path[1] - 1 ? 'left' : 'up'}.`
	},
	bestmove: {
		ready: () => BANK.best.length > 0,
		make(r, used) {
			const p = fresh(r, BANK.best, (x) => x.id, used);
			return { key: p.id, pub: { mode: 'best', fen: p.fen }, secret: p };
		},
		score(s: Best, answer) {
			const m = Array.isArray(answer) ? String(answer[0] ?? '') : String(answer ?? '');
			const base = s.moves[m] ?? 0;
			return { base, you: m ? m.slice(0, 2) + '–' + m.slice(2, 4) : 'No move', best: s.best, note: base === 100 ? 'The best move on the board.' : base >= 70 ? 'A good move, with a better one there.' : undefined, reveal: { line: s.line, best: Object.entries(s.moves).sort((a, b) => b[1] - a[1])[0][0], you: m } };
		},
		hint(s: Best) {
			const top = Object.entries(s.moves).sort((a, b) => b[1] - a[1])[0][0];
			return `Move the piece on ${top.slice(0, 2)}.`;
		}
	},
	matein2: {
		ready: () => BANK.mate2.length > 0,
		make(r, used) {
			const p = fresh(r, BANK.mate2, (x) => x.id, used);
			return { key: p.id, pub: { mode: 'mate2', fen: p.fen, replies: Object.fromEntries(Object.entries(p.tree).map(([m, t]) => [m, t.reply])) }, secret: p };
		},
		score(s: Mate, answer) {
			const [a, b] = list(answer, 2).map(String);
			const t = s.tree[a];
			const right = !!t && t.mates.length > 0;
			const base = right && t.mates.includes(b) ? 100 : right ? 50 : 0;
			return { base, you: a ? (base === 100 ? 'Checkmate' : right ? 'Right first move' : 'Not quite') : 'No move', best: s.line, reveal: { first: s.first, line: s.line, you: a }, badge: base === 100 ? 'mate' : undefined };
		},
		hint: (s: Mate) => `The first move is with the piece on ${s.first.slice(0, 2)}.`
	},
	knight: {
		make(r) {
			for (;;) {
				const squares = r.shuffle(Array.from({ length: 64 }, (_, i) => i));
				const from = squares[0], to = squares[1];
				const pieces: Record<number, string> = {};
				for (const [k, p] of ['r', 'b', 'r', 'p', 'p', 'b'].slice(0, r.int(4, 6)).entries()) {
					const sq = squares[2 + k];
					if (p === 'p' && (sq < 8 || sq > 55)) continue;
					pieces[sq] = p;
				}
				const bad = danger(pieces);
				for (const s of Object.keys(pieces)) bad.add(+s);
				if (bad.has(from) || bad.has(to)) continue;
				const way = knightSteps(from, to, bad), free = knightSteps(from, to, new Set());
				if (!way || way.length < 5 || way.length > 7 || way.length === free!.length) continue;
				return { key: hash(JSON.stringify([from, to, pieces])), pub: { mode: 'route', from, to, pieces, bad: [...danger(pieces)] }, secret: { from, to, bad: [...bad], way } };
			}
		},
		score(s: { from: number; to: number; bad: number[]; way: number[] }, answer) {
			let at = s.from, n = 0;
			const bad = new Set(s.bad);
			for (const v of list(answer, 60).map(num)) {
				if (v === null || !hops(at).includes(v) || bad.has(v)) break;
				at = v;
				n++;
				if (at === s.to) break;
			}
			const min = s.way.length - 1;
			const best = `${min} moves`;
			if (at !== s.to) {
				const d = knightSteps(at, s.to, bad)?.length ?? 9;
				return { base: n && d - 1 < min ? Math.round(30 * (1 - (d - 1) / min)) : 0, you: 'Didn’t get there', best, reveal: { way: s.way } };
			}
			return { base: n <= min ? 100 : clamp(Math.round(55 + 45 * (min / n) ** 1.5)), you: `There in ${n} moves`, best, reveal: { way: s.way } };
		},
		hint: (s: { way: number[] }) => `Start by going to ${'abcdefgh'[s.way[1] & 7]}${8 - (s.way[1] >> 3)}.`
	},
	queens: {
		make(r) {
			const squares = r.shuffle(Array.from({ length: 64 }, (_, i) => i));
			const from = squares.find((s) => (s >> 3) > 0 && (s >> 3) < 7 && (s & 7) > 0 && (s & 7) < 7)!;
			const pieces: Record<number, string> = {};
			for (const s of squares.filter((x) => x !== from).slice(0, 9)) pieces[s] = r.pick(['P', 'N', 'B', 'p', 'n', 'r', 'p']);
			const to: number[] = [];
			for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]])
				for (let k = 1; k < 8; k++) {
					const y = (from >> 3) + dr * k, x = (from & 7) + dc * k;
					if (y < 0 || y > 7 || x < 0 || x > 7) break;
					const s = y * 8 + x, p = pieces[s];
					if (p && p === p.toUpperCase()) break;
					to.push(s);
					if (p) break;
				}
			return { key: hash(JSON.stringify([from, pieces])), pub: { mode: 'count', from, pieces }, secret: { to } };
		},
		score(s: { to: number[] }, answer) {
			const g = num(Array.isArray(answer) ? answer[0] : answer);
			const off = g === null ? 99 : Math.abs(g - s.to.length);
			return { base: [100, 70, 45, 20][off] ?? 0, you: g === null ? 'No answer' : String(g), best: String(s.to.length), reveal: { to: s.to } };
		},
		hint: (s: { to: number[] }) => `It’s between ${s.to.length - 2} and ${s.to.length + 3}. Capturing an enemy piece counts; landing on your own doesn’t.`
	}
};
