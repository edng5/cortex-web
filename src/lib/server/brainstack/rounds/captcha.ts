// Captcha: bent letters to read, and squares with something in them to find. Only a game: the letters are
// drawn here, stroke by stroke, so what they say isn't in what's sent.
import PHOTOS from '../data/captcha.json';
import { type Makers, type Rng, clamp, list, shipped, text, unused } from '../kit';

interface Photo { id: string; kind: string; by: string; lic: string; page: string }
const photos = PHOTOS as Photo[];
export const captchaIds = new Set(photos.map((p) => p.id));
/** How each kind is asked for. */
const ASK: Record<string, string> = { 'traffic light': 'traffic lights', bus: 'a bus', bicycle: 'a bicycle', 'fire hydrant': 'a fire hydrant', motorcycle: 'a motorcycle', boat: 'a boat', bridge: 'a bridge', stairs: 'stairs', crossing: 'a pedestrian crossing', tractor: 'a tractor', train: 'a train', cat: 'a cat', dog: 'a dog', duck: 'a duck', balloon: 'a hot air balloon', lighthouse: 'a lighthouse', windmill: 'a windmill' };
/** What's put among them to make it harder. */
const LIKE: Record<string, string[]> = { bus: ['train', 'tractor'], train: ['bus', 'tractor'], tractor: ['bus', 'motorcycle'], bicycle: ['motorcycle'], motorcycle: ['bicycle', 'tractor'], cat: ['dog'], dog: ['cat'], duck: ['boat'], boat: ['duck', 'lighthouse'], lighthouse: ['windmill', 'boat'], windmill: ['lighthouse', 'balloon'], balloon: ['windmill'], 'traffic light': ['crossing', 'fire hydrant'], crossing: ['stairs', 'traffic light'], stairs: ['crossing', 'bridge'], bridge: ['stairs', 'boat'], 'fire hydrant': ['traffic light'] };
/** Often in the same photo, so never side by side. */
const CLASH: Record<string, string[]> = { bridge: ['boat'], boat: ['bridge'], crossing: ['traffic light', 'bus'], 'traffic light': ['crossing', 'bus'], bus: ['crossing', 'traffic light'] };
const KINDS = Object.keys(ASK).filter((k) => photos.filter((p) => p.kind === k).length >= 4);

// ── Letters, as pen strokes on a 10 by 14 card: straight runs, and arcs written [cx, cy, rx, ry, from, to] ──
type Stroke = (readonly [number, number])[] | readonly [number, number, number, number, number, number];
const PEN: Record<string, Stroke[]> = {
	A: [[[0, 14], [5, 0], [10, 14]], [[2, 9], [8, 9]]],
	B: [[[1, 0], [1, 14]], [1, 3.5, 7, 3.5, -90, 90], [1, 10.5, 8, 3.5, -90, 90]],
	C: [[6, 7, 6, 7, -50, -310]],
	D: [[[1, 0], [1, 14]], [1, 7, 9, 7, -90, 90]],
	E: [[[9, 0], [1, 0], [1, 14], [9, 14]], [[1, 7], [7, 7]]],
	F: [[[9, 0], [1, 0], [1, 14]], [[1, 7], [7, 7]]],
	H: [[[1, 0], [1, 14]], [[9, 0], [9, 14]], [[1, 7], [9, 7]]],
	J: [[[8, 0], [8, 10]], [4.5, 10, 3.5, 4, 0, 170]],
	K: [[[1, 0], [1, 14]], [[9, 0], [1, 8]], [[4, 5.5], [9.5, 14]]],
	L: [[[1, 0], [1, 14], [9, 14]]],
	M: [[[0, 14], [1, 0], [5, 9], [9, 0], [10, 14]]],
	N: [[[1, 14], [1, 0], [9, 14], [9, 0]]],
	P: [[[1, 0], [1, 14]], [1, 4, 8, 4, -90, 90]],
	R: [[[1, 0], [1, 14]], [1, 3.8, 8, 3.8, -90, 90], [[4, 7.6], [9.5, 14]]],
	S: [[5, 3.6, 4, 3.6, -30, -270], [5, 10.6, 4.2, 3.4, -90, 150]],
	T: [[[0, 0], [10, 0]], [[5, 0], [5, 14]]],
	U: [[[1, 0], [1, 9.5]], [5, 9.5, 4, 4.5, 0, 180], [[9, 0], [9, 9.5]]],
	W: [[[0, 0], [2.5, 14], [5, 4], [7.5, 14], [10, 0]]],
	X: [[[1, 0], [9, 14]], [[9, 0], [1, 14]]],
	Y: [[[0, 0], [5, 7], [10, 0]], [[5, 7], [5, 14]]],
	Z: [[[1, 0], [9, 0], [1, 14], [9, 14]]]
};
const points = (s: Stroke): [number, number][] => {
	const out: [number, number][] = [];
	if (typeof s[0] === 'number') {
		const [cx, cy, rx, ry, a, b] = s as readonly number[];
		for (let k = 0; k <= 14; k++) {
			const t = ((a + ((b - a) * k) / 14) * Math.PI) / 180;
			out.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]);
		}
		return out;
	}
	const p = s as (readonly [number, number])[];
	p.slice(1).forEach(([x, y], i) => {
		for (let k = i ? 1 : 0; k <= 7; k++) out.push([p[i][0] + ((x - p[i][0]) * k) / 7, p[i][1] + ((y - p[i][1]) * k) / 7]);
	});
	return out;
};
const W = 300, H = 110;
/** A word bent out of shape: strokes as paths, and scribbles over them. `hard`: 0 to 1. */
function scrawl(r: Rng, word: string, hard: number) {
	const wild = () => (r() * 2 - 1) * (0.6 + 0.4 * hard), step = (W - 40) / word.length;
	const [a1, f1, p1, a2, f2, p2] = [4 + 4 * hard * r(), 0.05 + 0.03 * r(), r() * 7, 4 + 5 * hard * r(), 0.03 + 0.02 * r(), r() * 7];
	const path = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${(x + a1 * Math.sin(y * f1 + p1)).toFixed(1)} ${(y + a2 * Math.sin(x * f2 + p2)).toFixed(1)}`).join('');
	const ink = word.split('').flatMap((c, i) => {
		const size = 4.1 + 0.6 * wild(), turn = 0.26 * wild(), lean = 0.14 * wild(), cx = 20 + step * (i + 0.5) + 4 * wild(), cy = H / 2 + 8 * wild();
		return PEN[c].map((s) => ({
			d: path(points(s).map(([x, y]) => {
				const u = (x - 5) * size * 0.92 - (y - 7) * size * lean, v = (y - 7) * size;
				return [cx + u * Math.cos(turn) - v * Math.sin(turn), cy + u * Math.sin(turn) + v * Math.cos(turn)];
			})),
			w: 5 + 1.6 * r()
		}));
	});
	const lines = Array.from({ length: hard > 0.5 ? 4 : 3 }, () => {
		const y = r.int(22, H - 22), to = r.int(16, H - 16), bow = r.int(-45, 45);
		return `M-5 ${y}C${W * 0.3} ${y + bow} ${W * 0.65} ${to - bow} ${W + 5} ${to}`;
	});
	const dots = Array.from({ length: 45 }, () => [r.int(0, W), r.int(0, H), Math.round(10 + 14 * r()) / 10]);
	return { kind: 'read', w: W, h: H, n: word.length, ink: r.shuffle(ink), lines, dots };
}
const edits = (a: string, b: string) => {
	let row = Array.from({ length: b.length + 1 }, (_, i) => i);
	for (let i = 1; i <= a.length; i++) row = row.reduce<number[]>((out, up, j) => (out.push(j ? Math.min(up + 1, out[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) : i), out), []);
	return row[b.length];
};

type Step = { word: string } | { on: number[]; credits: { by: string; lic: string; page: string }[] };
export const captcha: Makers = {
	captcha: {
		ready: () => KINDS.length >= 6 && shipped('pics'),
		make(r, used) {
			const kinds = unused(r, KINDS, (k) => k, used, 2), letters = Object.keys(PEN);
			const grid = (kind: string, hard: boolean) => {
				const ok = photos.filter((p) => p.kind !== kind && !CLASH[kind]?.includes(p.kind)), like = r.shuffle(ok.filter((p) => LIKE[kind]?.includes(p.kind)));
				const n = r.int(3, Math.min(5, photos.filter((p) => p.kind === kind).length)), mine = r.sample(photos.filter((p) => p.kind === kind), n), near = like.slice(0, hard ? 4 : 1);
				const all = r.shuffle([...mine, ...near, ...r.shuffle(ok.filter((p) => !near.includes(p))).slice(0, 9 - n - near.length)]);
				return { pub: { kind: 'find', what: ASK[kind], pics: all.map((p) => p.id) }, secret: { on: all.flatMap((p, i) => (p.kind === kind ? [i] : [])), credits: all.map(({ by, lic, page }) => ({ by, lic, page })) } };
			};
			const read = (n: number, hard: number) => {
				const word = r.sample(letters, n).join('');
				return { pub: scrawl(r, word, hard), secret: { word } };
			};
			const steps = [read(5, 0.3), grid(kinds[0], false), read(6, 1), grid(kinds[1], true)];
			return { key: kinds.join('+'), pub: { steps: steps.map((s) => s.pub) }, secret: { steps: steps.map((s) => s.secret) } };
		},
		score(s: { steps: Step[] }, answer) {
			const got = list(answer, 4);
			const marks = s.steps.map((x, i) => {
				if ('word' in x) {
					const a = text(got[i], 12).toUpperCase().replace(/[^A-Z]/g, '');
					return a ? clamp(Math.round(100 * (1 - (1.5 * edits(a, x.word)) / x.word.length))) : 0;
				}
				const on = new Set(list(got[i], 9)), hits = x.on.filter((k) => on.has(k)).length;
				return clamp(Math.round((100 * (hits - (on.size - hits))) / x.on.length));
			});
			const right = marks.filter((m) => m === 100).length, base = Math.round(marks.reduce((a, b) => a + b, 0) / 4);
			return { base, you: `${right} of 4 passed`, best: 'All four', note: base === 100 ? 'You’re definitely human.' : base >= 70 ? 'You’re probably human.' : base >= 35 ? 'Are you sure you’re not a robot?' : 'Beep boop.', reveal: { marks, want: s.steps.map((x) => ('word' in x ? x.word : x.on)), credits: [...new Map(s.steps.flatMap((x) => ('credits' in x ? x.credits : [])).map((c) => [c.page, c])).values()] } };
		},
		hint: (s: { steps: Step[] }) => `The second set of letters is ${(s.steps[2] as { word: string }).word.slice(0, 4)}…`
	}
};
