// Reasoning: gates and wires, reading a little program, AND/OR/NOT, the Tower of Hanoi, drawing the best
// route, riddles.
import { all } from '../bank';
import { RIDDLES } from '../data/quiz';
import { type Answer, type Ask, type Makers, type Rng, type SeriesSecret, answers, askAll, cap, clamp, fresh, hash, lastTwo, list, match, nearly, num, outOfFour, outOfTwo, scoreSeries, text } from '../kit';

// ── Logic Gates: four switches, then two layers of gates. Every gate that's on has to be found. ──
type Kind = 'AND' | 'OR' | 'XOR' | 'NOT';
interface Gate { kind: Kind; from: number[] }
const works = (k: Kind, a: boolean, b: boolean) => (k === 'AND' ? a && b : k === 'OR' ? a || b : k === 'XOR' ? a !== b : !a);

// ── Read the Code: a few lines anyone can follow, and what they show ──
interface Prog { code: string; right: string | number; wrong: (string | number)[] }
const near = (r: Rng, n: number, also: number[]) => {
	const set = new Set(also.filter((x) => x !== n && Number.isFinite(x)));
	for (let k = 1; set.size < 3; k++) for (const x of r.shuffle([n + k, n - k])) if (set.size < 3 && x !== n && (x >= 0 || n < 0)) set.add(x);
	return [...set].slice(0, 3);
};
const PROGRAMS: ((r: Rng) => Prog)[] = [
	(r) => {
		const a = r.int(1, 6), b = r.int(2, 6), n = r.int(3, 5);
		return { code: `x = ${a}\nrepeat ${n} times:\n    x = x + ${b}\nshow x`, right: a + b * n, wrong: near(r, a + b * n, [a + b * (n - 1), b * n, (a + b) * n]) };
	},
	(r) => {
		const a = r.int(1, 3), n = r.int(3, 5);
		return { code: `x = ${a}\nrepeat ${n} times:\n    x = x * 2\nshow x`, right: a * 2 ** n, wrong: near(r, a * 2 ** n, [a * 2 ** (n - 1), a * 2 * n, a * 2 ** (n + 1)]) };
	},
	(r) => {
		const a = r.int(3, 9), top = r.int(18, 40);
		let x = a;
		while (x < top) x += a;
		return { code: `x = ${a}\nwhile x is less than ${top}:\n    x = x + ${a}\nshow x`, right: x, wrong: near(r, x, [x - a, top, x + a]) };
	},
	(r) => {
		const age = r.int(8, 70), [lo, hi] = [13, 65];
		const right = age < lo ? 'child' : age < hi ? 'adult' : 'senior';
		return { code: `age = ${age}\nif age < ${lo}: show "child"\nelse if age < ${hi}: show "adult"\nelse: show "senior"`, right, wrong: ['child', 'adult', 'senior', 'nothing'].filter((w) => w !== right) };
	},
	(r) => {
		const s = r.sample([2, 3, 4, 5, 6, 7, 8, 9], 4), big = Math.max(...s);
		return { code: `best = 0\nfor each n in ${s.join(', ')}:\n    if n > best:\n        best = n\nshow best`, right: big, wrong: near(r, big, s.filter((x) => x !== big)) };
	},
	(r) => {
		const s = r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5), even = s.filter((x) => x % 2 === 0).length;
		return { code: `count = 0\nfor each n in ${s.join(', ')}:\n    if n is even:\n        count = count + 1\nshow count`, right: even, wrong: near(r, even, [5 - even, s.filter((x) => x % 2 === 0).reduce((a, b) => a + b, 0)]) };
	},
	(r) => {
		const a = r.int(2, 9);
		let b = r.int(2, 9);
		if (a === b) b++;
		return { code: `a = ${a}\nb = ${b}\na = a + b\nb = a - b\nshow b`, right: a, wrong: near(r, a, [b, a + b]) };
	},
	(r) => {
		const w = r.pick(['STACK', 'BRAIN', 'LEVEL', 'PUZZLE', 'ROCKET', 'PLANET']);
		const back = w.split('').reverse().join('');
		const right = w === back ? 'yes' : 'no';
		return r.chance(0.5) && w !== 'LEVEL'
			? { code: `word = "${w}"\nshow first letter of word\n   + last letter of word`, right: w[0] + w.at(-1), wrong: [w[0] + w[1], w.at(-1)! + w[0], w.at(-2)! + w.at(-1)!] }
			: { code: `word = "${w}"\nif word reversed equals word:\n    show "yes"\nelse:\n    show "no"`, right, wrong: ['yes', 'no', w, back === w ? '0' : back].filter((x) => x !== right).slice(0, 3) };
	},
	(r) => {
		const a = r.int(2, 5), b = r.int(2, 6), c = r.int(1, 5);
		return { code: `to double(n): give back n * 2\n\nx = double(${a}) + ${b}\nx = double(x) - ${c}\nshow x`, right: (a * 2 + b) * 2 - c, wrong: near(r, (a * 2 + b) * 2 - c, [a * 2 + b - c, (a + b) * 2 - c, (a * 2 + b) * 2]) };
	},
	(r) => {
		const n = r.int(3, 5);
		const sum = (n * (n + 1)) / 2;
		return { code: `total = 0\nfor i from 1 to ${n}:\n    total = total + i\nshow total`, right: sum, wrong: near(r, sum, [n * n, sum - n, sum + n + 1]) };
	},
	(r) => {
		const n = r.pick([6, 9, 10, 12, 15, 20, 7, 25]);
		const right = n % 15 === 0 ? 'FizzBuzz' : n % 3 === 0 ? 'Fizz' : n % 5 === 0 ? 'Buzz' : String(n);
		return { code: `n = ${n}\nif n divides by 3 and by 5:\n    show "FizzBuzz"\nelse if n divides by 3: show "Fizz"\nelse if n divides by 5: show "Buzz"\nelse: show n`, right, wrong: ['FizzBuzz', 'Fizz', 'Buzz', String(n)].filter((x) => x !== right) };
	}
];

// ── True Enough ──
const fact = (r: Rng, want: boolean): string => {
	const a = r.int(2, 12);
	let b = r.int(2, 12);
	if (a === b) b++;
	const c = a + b + (want ? 0 : r.pick([-1, 1, 2]));
	return r.pick([() => (want ? `${Math.max(a, b)} > ${Math.min(a, b)}` : `${Math.min(a, b)} > ${Math.max(a, b)}`), () => `${a} + ${b} = ${c}`, () => `${want ? 2 * a : 2 * a + 1} is even`, () => (want ? `${a} < ${a + r.int(1, 5)}` : `${a + r.int(1, 5)} < ${a}`)])();
};
function claim(r: Rng, level: number): { q: string; yes: boolean } {
	const A = r.chance(0.5), B = r.chance(0.5), C = r.chance(0.5);
	const a = fact(r, A), b = fact(r, B), c = fact(r, C);
	const two = r.chance(0.5);
	if (level === 0) return two ? { q: `${a}\nAND ${b}`, yes: A && B } : { q: `${a}\nOR ${b}`, yes: A || B };
	if (level === 1) return two ? { q: `NOT (${a})\nAND ${b}`, yes: !A && B } : { q: `${a}\nOR NOT (${b})`, yes: A || !B };
	return two ? { q: `(${a} OR ${b})\nAND ${c}`, yes: (A || B) && C } : { q: `NOT (${a} AND ${b})\nOR ${c}`, yes: !(A && B) || C };
}

// ── Routes ──
type Pt = [number, number];
const gap = (a: Pt, b: Pt) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
const loop = (p: Pt[], o: number[]) => o.reduce((s, v, i) => s + gap(p[v], p[o[(i + 1) % o.length]]), 0);
/** The shortest loop through every stop, starting from the first (tried properly, not guessed). */
function shortest(p: Pt[]): number[] {
	const n = p.length, full = 1 << (n - 1);
	const cost = Array.from({ length: full }, () => Array(n - 1).fill(Infinity)), from = Array.from({ length: full }, () => Array(n - 1).fill(-1));
	for (let j = 0; j < n - 1; j++) cost[1 << j][j] = gap(p[0], p[j + 1]);
	for (let m = 1; m < full; m++) for (let j = 0; j < n - 1; j++) if (m & (1 << j) && cost[m][j] < Infinity) for (let k = 0; k < n - 1; k++) if (!(m & (1 << k))) {
		const c = cost[m][j] + gap(p[j + 1], p[k + 1]), m2 = m | (1 << k);
		if (c < cost[m2][k]) {
			cost[m2][k] = c;
			from[m2][k] = j;
		}
	}
	let m = full - 1, j = 0;
	for (let k = 1; k < n - 1; k++) if (cost[m][k] + gap(p[k + 1], p[0]) < cost[m][j] + gap(p[j + 1], p[0])) j = k;
	const out: number[] = [];
	while (j >= 0) {
		out.unshift(j + 1);
		const b = from[m][j];
		m ^= 1 << j;
		j = b;
	}
	return [0, ...out];
}
interface Toll { pts: Pt[]; edges: [number, number, number][]; end: number; way: number[]; best: number }
/** The cheapest way from the first stop to each of the others. */
function cheapest(n: number, edges: [number, number, number][], to: number) {
	const cost = Array(n).fill(Infinity), prev = Array(n).fill(-1);
	cost[0] = 0;
	for (let k = 0; k < n; k++) for (const [a, b, w] of edges) for (const [x, y] of [[a, b], [b, a]]) if (cost[x] + w < cost[y]) {
		cost[y] = cost[x] + w;
		prev[y] = x;
	}
	const way = [to];
	while (prev[way[0]] >= 0) way.unshift(prev[way[0]]);
	return { way, best: cost[to] as number };
}

// ── Tower of Hanoi: blocks 0 (narrowest) and up, on three posts ──
/** Every way the blocks can stand, with how many moves it is from all of them on `goal`. */
function hanoiMap(n: number, goal: number): Map<string, number> {
	const far = new Map([[Array(n).fill(goal).join(''), 0]]);
	for (const [s, d] of far) for (const t of hanoiNext([...s].map(Number))) if (!far.has(t.at.join(''))) far.set(t.at.join(''), d + 1);
	return far;
}
/** Where one move can get to from here. */
function hanoiNext(at: number[]): { at: number[]; move: [number, number] }[] {
	const out: { at: number[]; move: [number, number] }[] = [];
	for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
		const i = at.indexOf(a), j = at.indexOf(b);
		if (a === b || i < 0 || (j >= 0 && j < i)) continue;
		out.push({ at: at.map((x, k) => (k === i ? b : x)), move: [a, b] });
	}
	return out;
}
interface Hanoi { at: number[]; goal: number; min: number; way: [number, number][] }

export const reason: Makers = {
	hanoi: {
		make(r, used) {
			for (let t = 0; ; t++) {
				// Sometimes the tower everyone knows, more often caught part-way: either way, about the same work.
				const n = r.chance(0.5) ? 4 : 5, goal = r.int(0, 2), far = hanoiMap(n, goal);
				const at = n === 4 && r.chance(0.35) ? Array(4).fill((goal + r.int(1, 2)) % 3) : Array.from({ length: n }, () => r.int(0, 2));
				const min = far.get(at.join(''))!;
				if (min < 11 || min > 19 || (t < 200 && used.has(`${at.join('')}${goal}`))) continue;
				const way: [number, number][] = [];
				for (let now = at; far.get(now.join(''))! > 0; ) {
					const next = hanoiNext(now).find((x) => far.get(x.at.join(''))! < far.get(now.join(''))!)!;
					way.push(next.move);
					now = next.at;
				}
				return { key: `${at.join('')}${goal}`, pub: { at, goal }, secret: { at, goal, min, way } };
			}
		},
		score(s: Hanoi, answer) {
			let at = s.at, n = 0;
			const there = (a: number[]) => a.every((x) => x === s.goal);
			for (const m of list(answer, 300)) {
				const [a, b] = list(m, 2).map(num), next = hanoiNext(at).find((x) => x.move[0] === a && x.move[1] === b);
				if (!next || there(at)) break;
				at = next.at;
				n++;
			}
			const best = `${s.min} moves`, reveal = { min: s.min, first: s.way.slice(0, 3) };
			if (!there(at)) {
				const left = hanoiMap(s.at.length, s.goal).get(at.join(''))!;
				return { base: clamp(Math.round(38 * (1 - left / s.min)), 0, 35), you: n ? `${left} move${left === 1 ? '' : 's'} to go` : 'Didn’t start', best, reveal };
			}
			return { base: n <= s.min ? 100 : clamp(Math.round(100 * (s.min / n) ** 1.1), 45, 97), you: `${n} moves`, best, note: n <= s.min ? 'It can’t be done in fewer.' : undefined, reveal };
		},
		hint: (s: Hanoi) => `It can be done in ${s.min} moves. Start with ${['left', 'middle', 'right'][s.way[0][0]]} to ${['left', 'middle', 'right'][s.way[0][1]]}.`
	},
	gates: {
		make(r) {
			for (;;) {
				const on = Array.from({ length: 4 }, () => r.chance(0.5));
				const kind = (): Kind => r.pick(['AND', 'OR', 'XOR', 'NOT', 'AND', 'OR']);
				// Wires come from the column before, from places near each other, so they can be followed.
				const layer = (n: number, base: number, count: number): Gate[] => Array.from({ length: n }, (_, i) => {
					const k = kind(), a = Math.min(count - 1, Math.max(0, Math.round((i * (count - 1)) / Math.max(1, n - 1)) + r.int(-1, 0)));
					return { kind: k, from: k === 'NOT' ? [base + a] : [base + a, base + Math.min(count - 1, a + 1)] };
				});
				const one = layer(3, 0, 4), two = layer(3, 4, 3), three = layer(2, 7, 3), gates = [...one, ...two, ...three];
				const v = [...on];
				for (const g of gates) v.push(works(g.kind, v[g.from[0]], v[g.from[1]]));
				const lit = v.slice(4).map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
				if (lit.length < 3 || lit.length > 6 || new Set(gates.map((g) => g.kind)).size < 3 || on.every((x) => x === on[0]) || gates.some((g) => g.from.length === 2 && g.from[0] === g.from[1])) continue;
				return { key: hash(JSON.stringify([on, gates])), pub: { on, columns: [3, 3, 2], gates }, secret: { lit, of: gates.length } };
			}
		},
		score(s: { lit: number[]; of: number }, answer) {
			const got = [...new Set(list(answer, 20).map(num).filter((x): x is number => x !== null && Number.isInteger(x) && x >= 0 && x < s.of))];
			const hit = got.filter((x) => s.lit.includes(x)).length, wrong = got.length - hit;
			return { base: clamp(Math.round((100 * (hit - wrong)) / s.lit.length)), you: got.length ? `${hit} found${wrong ? `, ${wrong} wrong` : ''}` : 'None found', best: `${s.lit.length} gates on`, reveal: { lit: s.lit, got } };
		},
		hint: (s: { lit: number[] }) => `${s.lit.length} of the gates are on.`
	},
	code: {
		make(r) {
			const asks = r.sample(PROGRAMS, 4).map((f): Ask => {
				const p = f(r);
				return { right: String(p.right), wrong: p.wrong.map(String), key: '', show: { code: p.code } };
			});
			return { ...askAll(r, asks, { q: 'What does it show?' }), key: hash(JSON.stringify(asks)) };
		},
		score: (s: SeriesSecret, answer) => scoreSeries(s, answer, outOfFour),
		hint: lastTwo
	},
	bools: {
		make(r) {
			const asks = [0, 0, 1, 1, 1, 2, 2, 2].map((level): Ask => {
				const { q, yes } = claim(r, level);
				return { q, right: yes ? 'True' : 'False', wrong: [], fixed: ['True', 'False'], key: '' };
			});
			return { ...askAll(r, asks, { mono: true }), key: hash(JSON.stringify(asks)) };
		},
		score: (s: SeriesSecret, answer) => scoreSeries(s, answer, outOfTwo),
		hint: (s: SeriesSecret) => `${s.right.filter((x) => x === 0).length} of the eight are true.`
	},
	route: {
		make(r) {
			for (;;) {
				const pts: Pt[] = [];
				for (let t = 0; t < 400 && pts.length < 9; t++) {
					const p: Pt = [r.int(8, 92), r.int(8, 92)];
					if (pts.every((q) => gap(p, q) > 19)) pts.push(p);
				}
				if (pts.length < 9) continue;
				const best = shortest(pts);
				// Going round the outside shouldn't be all there is to it.
				const mid = pts.filter((p) => gap(p, [50, 50]) < 27).length;
				if (mid < 2) continue;
				return { key: hash(JSON.stringify(pts)), pub: { pts }, secret: { pts, best } };
			}
		},
		score(s: { pts: Pt[]; best: number[] }, answer) {
			const got: number[] = [];
			for (const v of list(answer, 12).map(num)) if (v !== null && s.pts[v] && !got.includes(v)) got.push(v);
			const min = loop(s.pts, s.best), reveal = { best: s.best, got };
			if (got.length < s.pts.length) return { base: got.length > 1 ? Math.round((25 * (got.length - 1)) / s.pts.length) : 0, you: `${got.length} of ${s.pts.length} stops`, best: `Length ${Math.round(min)}`, reveal };
			const over = loop(s.pts, got) / min - 1;
			return { base: over < 0.002 ? 100 : clamp(Math.round(97 - over * 190), 30, 97), you: over < 0.002 ? 'The shortest there is' : `${Math.max(1, Math.round(over * 100))}% longer than it could be`, best: `Length ${Math.round(min)}`, reveal };
		},
		hint: () => 'The shortest loop never crosses itself.'
	},
	tolls: {
		make(r) {
			for (;;) {
				const cols = 5, rows = 4, pts: Pt[] = [[6, 50]];
				for (let c = 1; c <= 3; c++) for (let k = 0; k < rows; k++) pts.push([6 + (88 * c) / (cols - 1) + r.int(-4, 4), 11 + (78 * k) / (rows - 1) + r.int(-4, 4)]);
				pts.push([94, 50]);
				const end = pts.length - 1, at = (c: number, k: number) => 1 + (c - 1) * rows + k;
				const edges: [number, number, number][] = [];
				const add = (a: number, b: number) => edges.push([a, b, r.int(1, 9)]);
				for (let k = 0; k < rows; k++) {
					add(0, at(1, k));
					add(at(3, k), end);
					for (let c = 1; c <= 3; c++) if (k < rows - 1 && r.chance(0.75)) add(at(c, k), at(c, k + 1));
					for (let c = 1; c < 3; c++) {
						add(at(c, k), at(c + 1, k));
						if (k < rows - 1 && r.chance(0.35)) r.chance(0.5) ? add(at(c, k), at(c + 1, k + 1)) : add(at(c, k + 1), at(c + 1, k));
					}
				}
				const { way, best } = cheapest(pts.length, edges, end);
				// The way that looks quickest (straight across) shouldn't be the cheapest.
				if (way.length < 6 || way.length > 9) continue;
				const s: Toll = { pts, edges, end, way, best };
				return { key: hash(JSON.stringify(edges)), pub: { pts, edges, end }, secret: s };
			}
		},
		score(s: Toll, answer) {
			const got = [0];
			let cost = 0;
			for (const v of list(answer, 30).map(num).slice(1)) {
				const e = s.edges.find(([a, b]) => (a === got.at(-1) && b === v) || (b === got.at(-1) && a === v));
				if (!e || v === null || got.includes(v)) break;
				got.push(v);
				cost += e[2];
				if (v === s.end) break;
			}
			const reveal = { best: s.way, got };
			if (got.at(-1) !== s.end) return { base: got.length > 1 ? Math.round(20 * (s.pts[got.at(-1)!][0] / 94)) : 0, you: 'Didn’t get across', best: `${s.best}`, reveal };
			return { base: cost <= s.best ? 100 : clamp(Math.round(100 * (s.best / cost) ** 1.5), 20, 96), you: `${cost}`, best: `${s.best}`, note: cost <= s.best ? 'The cheapest way there is.' : undefined, reveal };
		},
		hint: (s: Toll) => `The cheapest way costs ${s.best}.`
	},
	riddle: {
		make(r, used) {
			const [q, a] = fresh(r, all('riddles', RIDDLES), (x) => hash(x[0]), used);
			const word = a.split('/')[0];
			return { key: hash(q), pub: { q, place: 'Your answer', clue: `Starts with ${word[0].toUpperCase()}, ${word.replace(/ /g, '').length} letters` }, secret: { a: answers(a) } };
		},
		score(s: { a: Answer[] }, answer) {
			const typed = text(answer), right = match(typed, s.a) === 0;
			return { base: right ? 100 : 0, you: cap(typed) || 'No answer', best: cap(s.a[0].name), reveal: {} };
		},
		near: (s: { a: Answer[] }, typed) => nearly(typed, s.a).map(() => cap(s.a[0].name)),
		hint: (s: { a: Answer[] }) => `It goes ${s.a[0].name.replace(/[a-z]/gi, (c, i, w: string) => (i === 0 || w[i - 1] === ' ' || i % 3 === 2 ? c.toUpperCase() : '·'))}.`
	}
};
