// Eye & memory: patterns, shapes, cubes and silhouettes.
import { SKETCH_WORDS, judge, sketchExample, sketchScore } from '$lib/games/brainstack/sketch';
import SHAPES from '../data/silhouettes.json';
import { type Answer, type Makers, type Rng, answers, cap, clamp, fresh, hash, list, match, num, plain, text } from '../kit';

// ── Shapes on a grid: five or six squares joined up ──
type Cell = [number, number];
const norm = (c: Cell[]): Cell[] => {
	const x0 = Math.min(...c.map((p) => p[0])), y0 = Math.min(...c.map((p) => p[1]));
	return c.map(([x, y]) => [x - x0, y - y0] as Cell).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
};
const turn = (c: Cell[], k = 1): Cell[] => (k ? turn(norm(c.map(([x, y]) => [-y, x] as Cell)), k - 1) : norm(c));
const flip = (c: Cell[]) => norm(c.map(([x, y]) => [-x, y] as Cell));
const name = (c: Cell[]) => JSON.stringify(norm(c));
const same = (a: Cell[], b: Cell[]) => [0, 1, 2, 3].some((k) => name(turn(a, k)) === name(b));
function blob(r: Rng, n: number): Cell[] {
	for (;;) {
		const c: Cell[] = [[0, 0]];
		while (c.length < n) {
			const [x, y] = r.pick(c);
			const [dx, dy] = r.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
			if (!c.some((p) => p[0] === x + dx && p[1] === y + dy)) c.push([x + dx, y + dy]);
		}
		const g = norm(c);
		// No symmetry (a mirror image has to look different), and not a long line.
		if (same(g, flip(g)) || name(turn(g, 2)) === name(g) || Math.max(...g.map((p) => p[0])) > 3 || Math.max(...g.map((p) => p[1])) > 3) continue;
		return g;
	}
}
/** Nearly the same: one square moved. */
function nudge(r: Rng, c: Cell[]): Cell[] {
	for (;;) {
		const rest = c.filter((_, i) => i !== r.int(0, c.length - 1));
		if (rest.length !== c.length - 1) continue;
		const [x, y] = r.pick(rest);
		const [dx, dy] = r.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
		if (rest.some((p) => p[0] === x + dx && p[1] === y + dy)) continue;
		const g = norm([...rest, [x + dx, y + dy]]);
		// Still in one piece, and really different.
		const seen = new Set([0]);
		for (let k = 0; k < g.length; k++) g.forEach((p, i) => { if ([...seen].some((j) => Math.abs(g[j][0] - p[0]) + Math.abs(g[j][1] - p[1]) === 1)) seen.add(i); });
		if (seen.size !== g.length || same(g, c) || same(g, flip(c)) || Math.max(...g.map((p) => p[0])) > 3 || Math.max(...g.map((p) => p[1])) > 3) continue;
		return g;
	}
}
const choiceScore = (s: { right: number[] }, answer: unknown) => {
	const got = list(answer).map(num);
	const n = s.right.filter((x, i) => got[i] === x).length;
	return { base: [0, 30, 65, 100][Math.round((n / s.right.length) * 3)], you: `${n} of ${s.right.length} right`, best: `${s.right.length} of ${s.right.length}`, reveal: { right: s.right, got } };
};

// ── Spot the Change ──
const KINDS = ['circle', 'square', 'triangle', 'star', 'ring', 'heart', 'moon', 'cross', 'drop'];
interface Thing { x: number; y: number; k: string; c: number; s: number; a: number }

// ── Silhouettes: the drawings, and what to call them ──
interface Shape { id: string; kind: 'animal' | 'object'; name: string; also: string; w: number; h: number; d: string }
const ALL = SHAPES as Shape[];
const worth = (s: Shape): { a: Answer[]; v: number[] } => {
	const a: Answer[] = answers(s.name), v = [100];
	for (const p of s.also.split(',').map((x) => x.trim()).filter(Boolean)) {
		const [n, w] = p.split('=');
		a.push({ name: n, forms: [plain(n)] });
		v.push(Number(w));
	}
	return { a, v };
};

const INKS = ['red', 'blue', 'green', 'yellow', 'purple'];

export const eye: Makers = {
	draw: {
		make(r, used) {
			const word = fresh(r, SKETCH_WORDS, (x) => x, used);
			return { key: word, pub: { word }, secret: { word } };
		},
		score(s: { word: string }, answer) {
			const strokes = list(answer, 80).map((st) => list(st, 600).map(num).filter((v): v is number => v !== null && v > -50 && v < 150)).filter((st) => st.length > 1 && st.length % 2 === 0);
			// (A dot or a single line isn't a drawing.)
			const base = strokes.some((st) => st.length >= 6) || strokes.length >= 4 ? sketchScore(strokes, s.word) : 0, saw = base || strokes.length ? judge(strokes)[0]?.word : undefined;
			return { base, you: saw ? `The judge saw: ${saw}` : 'Nothing drawn', best: cap(s.word), note: saw && saw !== s.word && base ? 'It was among the judge’s next guesses.' : undefined, reveal: { example: sketchExample(s.word) } };
		},
		hint: () => 'Big, simple and whole: fill the page, and leave out the shading.'
	},
	flash: {
		make(r) {
			const n = 5, k = r.int(8, 9);
			const on = r.sample(Array.from({ length: n * n }, (_, i) => i), k).sort((a, b) => a - b);
			return { key: hash(on.join()), pub: { n, on, show: 3200 }, secret: { on } };
		},
		score(s: { on: number[] }, answer) {
			const got = [...new Set(list(answer, 25).map(num).filter((v): v is number => v !== null))];
			const ok = got.filter((v) => s.on.includes(v)).length, bad = got.length - ok;
			return { base: clamp(Math.round((100 * (ok - bad * 0.8)) / s.on.length)), you: `${ok} of ${s.on.length}${bad ? `, ${bad} wrong` : ''}`, best: `${s.on.length} of ${s.on.length}`, reveal: { on: s.on, got } };
		},
		hint: (s: { on: number[] }) => `The top row has ${s.on.filter((i) => i < 5).length} lit, the bottom row ${s.on.filter((i) => i >= 20).length}, and the middle square is ${s.on.includes(12) ? 'lit' : 'dark'}.`
	},
	spot: {
		make(r) {
			const a: Thing[] = [];
			for (let t = 0; t < 4000 && a.length < 22; t++) {
				const p = { x: r.int(8, 92), y: r.int(10, 90), k: r.pick(KINDS), c: r.int(0, 5), s: r.int(9, 14), a: r.int(0, 7) * 45 };
				if (a.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > (p.s + q.s) * 0.62)) a.push(p);
			}
			const b = a.map((t) => ({ ...t }));
			const changed = r.sample(a.map((_, i) => i), 5);
			changed.forEach((i, n) => {
				const t = b[i];
				const how = n % 4;
				if (how === 0) t.c = (t.c + r.int(1, 5)) % 6;
				else if (how === 1) t.k = r.pick(KINDS.filter((k) => k !== t.k));
				else if (how === 2) t.s = t.s > 11 ? Math.round(t.s * 0.6) : Math.round(t.s * 1.55);
				else t.s = 0;
			});
			return { key: hash(JSON.stringify(a)), pub: { a, b, n: 5 }, secret: { changed } };
		},
		score(s: { changed: number[] }, answer) {
			const got = list(answer, 12).map(num).filter((v): v is number => v !== null);
			const ok = new Set(got.filter((v) => s.changed.includes(v))).size;
			const bad = got.filter((v) => !s.changed.includes(v)).length;
			return { base: clamp(ok * 20 - bad * 6), you: `Found ${ok} of 5${bad ? `, ${bad} miss${bad > 1 ? 'es' : ''}` : ''}`, best: '5 of 5', reveal: { changed: s.changed, got } };
		},
		hint: () => 'One thing is missing, one is another shape, one or two changed colour and one changed size.'
	},
	rotate: {
		make(r) {
			const items = Array.from({ length: 3 }, (_, i) => {
				const base = blob(r, 5 + Math.min(i, 1));
				const right = turn(base, r.int(1, 3));
				const opts: Cell[][] = [right, turn(flip(base), r.int(0, 3))];
				while (opts.length < 4) {
					const o = turn(nudge(r, base), r.int(0, 3));
					if (!opts.some((x) => same(x, o))) opts.push(o);
				}
				const options = r.shuffle(opts);
				return { show: base, options, right: options.indexOf(right) };
			});
			return { key: hash(JSON.stringify(items[0].show)), pub: { mode: 'rotate', items: items.map(({ show, options }) => ({ show, options })) }, secret: { right: items.map((i) => i.right) } };
		},
		score: (s, answer) => choiceScore(s, answer),
		hint: (s: { right: number[] }) => `The first is option ${s.right[0] + 1}.`
	},
	oddone: {
		make(r) {
			const items = [6, 9, 12].map((n) => {
				const base = blob(r, 5);
				const odd = r.int(0, n - 1);
				return { options: Array.from({ length: n }, (_, i) => turn(i === odd ? flip(base) : base, r.int(0, 3))), right: odd };
			});
			return { key: hash(JSON.stringify(items[0].options[0])), pub: { mode: 'odd', items: items.map(({ options }) => ({ options })) }, secret: { right: items.map((i) => i.right) } };
		},
		score: (s, answer) => choiceScore(s, answer),
		hint: (s: { right: number[] }) => `The odd one is a mirror image. In the last set it’s in the ${s.right[2] < 4 ? 'top' : s.right[2] < 8 ? 'middle' : 'bottom'} row.`
	},
	cubes: {
		make(r) {
			const n = 4;
			for (;;) {
				// Taller at the back, so every stack's top can be seen.
				const h = Array.from({ length: n * n }, (_, i) => Math.max(0, r.int(0, 2) + (i % n < 2 ? 1 : 0) + (i < n * 2 ? 1 : 0) - (r.chance(0.35) ? 1 : 0)));
				const total = h.reduce((a, b) => a + b, 0);
				let hidden = false;
				for (let y = 0; y < n && !hidden; y++) for (let x = 0; x < n; x++) for (let k = 1; y + k < n && x + k < n; k++) if (h[y * n + x] > 0 && h[(y + k) * n + x + k] - h[y * n + x] >= k) hidden = true;
				if (hidden || total < 16 || total > 30) continue;
				return { key: hash(h.join('')), pub: { n, h }, secret: { total } };
			}
		},
		score(s: { total: number }, answer) {
			const g = num(Array.isArray(answer) ? answer[0] : answer);
			const off = g === null ? 99 : Math.abs(g - s.total);
			return { base: [100, 72, 48, 28, 12][off] ?? 0, you: g === null ? 'No answer' : String(g), best: String(s.total), note: off > 0 && off < 5 ? `Only ${off} out.` : undefined };
		},
		hint: (s: { total: number }) => `More than ${s.total - 3} and fewer than ${s.total + 4}.`
	},
	silhouette: {
		ready: () => ALL.length > 0,
		make(r, used) {
			const s = fresh(r, ALL, (x) => x.id, used);
			return { key: s.id, pub: { kind: s.kind, w: s.w, h: s.h, d: s.d, zoom: r.int(0, 3), place: s.kind === 'animal' ? 'Which animal?' : 'What is it?' }, secret: { id: s.id } };
		},
		score(s: { id: string }, answer, { left }) {
			const sh = ALL.find((x) => x.id === s.id)!;
			const { a, v } = worth(sh);
			const typed = text(answer);
			const i = match(typed, a);
			const exact = i < 0 ? 0 : v[i];
			// Early answers keep full marks; by the end they're worth 60%.
			return { base: Math.round(exact * Math.min(1, 0.6 + left * 0.55)), you: cap(i >= 0 ? a[i].name : typed) || 'No answer', best: cap(sh.name), note: exact && exact < 100 ? 'Close. Being exact scores more.' : undefined, reveal: { d: sh.d, w: sh.w, h: sh.h }, noSpeed: true };
		},
		hint: (s: { id: string }) => {
			const n = ALL.find((x) => x.id === s.id)!.name;
			return `It starts with ${n[0].toUpperCase()} and has ${n.replace(/ /g, '').length} letters.`;
		}
	},
	clash: {
		make(r) {
			const items: { w: string; ink: string }[] = [];
			for (let i = 0; i < 24; i++) {
				const w = r.pick(INKS), ink = r.chance(0.2) ? w : r.pick(INKS.filter((x) => x !== w));
				if (i && items[i - 1].ink === ink && items[i - 1].w === w) i--;
				else items.push({ w, ink });
			}
			return { key: hash(JSON.stringify(items)), pub: { inks: INKS, items }, secret: { a: items.map((i) => INKS.indexOf(i.ink)) } };
		},
		score(s: { a: number[] }, answer) {
			const got = list(answer, 24).map(num);
			const right = got.filter((v, i) => v === s.a[i]).length, bad = got.length - right;
			return { base: clamp(Math.round(((right - bad * 1.5) / 18) * 100)), you: `${right} right${bad ? `, ${bad} wrong` : ''}`, best: '18 for full marks', noSpeed: true };
		},
		hint: () => 'Blur your eyes a little, so you stop reading the words.'
	}
};
