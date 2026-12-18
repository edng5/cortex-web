// Math: targets, signs, sums and change.
import { type Makers, type Rng, clamp, hash, list, num } from '../kit';

const OPS = ['+', '−', '×', '÷'] as const;
type Op = (typeof OPS)[number];
const calc = (a: number, op: Op, b: number): number | null => {
	if (op === '+') return a + b;
	if (op === '−') return a - b;
	if (op === '×') return a * b;
	return b !== 0 && a % b === 0 ? a / b : null;
};

// ── Hit the Number: the fewest numbers that reach the target, and how ──
interface Way { used: number; steps: string[] }
function solveTarget(nums: number[], target: number): Way | null {
	let best: Way | null = null;
	const go = (have: { v: number; n: number }[], steps: string[]) => {
		const hit = have.find((h) => h.v === target);
		if (hit && (!best || hit.n < best.used)) best = { used: hit.n, steps: [...steps] };
		if (have.length < 2 || (best && best.used <= 2)) return;
		for (let i = 0; i < have.length; i++) for (let j = i + 1; j < have.length; j++) {
			const [a, b] = have[i].v >= have[j].v ? [have[i], have[j]] : [have[j], have[i]];
			const n = a.n + b.n;
			if (best && n >= best.used) continue;
			const rest = have.filter((_, k) => k !== i && k !== j);
			for (const op of OPS) {
				if (op === '×' && b.v === 1) continue;
				if (op === '÷' && b.v === 1) continue;
				const v = calc(a.v, op, b.v);
				if (v === null || v <= 0 || v > 5000 || (op === '−' && v === b.v)) continue;
				steps.push(`${a.v} ${op} ${b.v} = ${v}`);
				go([...rest, { v, n }], steps);
				steps.pop();
			}
		}
	};
	go(nums.map((v) => ({ v, n: 1 })), []);
	return best;
}
/** Drop the steps a solution doesn't need (they were tried on the way). */
const needed = (steps: string[], target: number) => {
	const want = [target];
	const out: string[] = [];
	for (const s of [...steps].reverse()) {
		const [l, v] = s.split(' = ');
		const i = want.indexOf(Number(v));
		if (i < 0) continue;
		want.splice(i, 1);
		const [a, , b] = l.split(' ');
		want.push(Number(a), Number(b));
		out.unshift(s);
	}
	return out;
};

// ── Symbol Sums ──
const SYMBOLS = ['star', 'moon', 'drop', 'leaf', 'bolt', 'heart'];

const sum = (r: Rng, level: number): { q: string; a: number } => {
	const kind = r.int(0, 3);
	if (kind === 0) {
		const a = r.int(6 + level * 4, 20 + level * 14), b = r.int(5 + level * 3, 15 + level * 12);
		return { q: `${a} + ${b}`, a: a + b };
	}
	if (kind === 1) {
		const b = r.int(4 + level * 2, 12 + level * 9), a = b + r.int(4, 18 + level * 12);
		return { q: `${a} − ${b}`, a: a - b };
	}
	if (kind === 2) {
		const a = r.int(2 + Math.floor(level / 2), 7 + level), b = r.int(3, 8 + Math.floor(level / 2));
		return { q: `${a} × ${b}`, a: a * b };
	}
	const b = r.int(2, 5 + Math.floor(level / 2)), a = r.int(3, 8 + level);
	return { q: `${a * b} ÷ ${b}`, a };
};

export const math: Makers = {
	target: {
		make(r) {
			for (;;) {
				const big = r.int(1, 2);
				const nums = [...r.sample([25, 50, 75, 100], big), ...Array.from({ length: 6 - big }, () => r.int(1, 10))];
				const target = r.int(101, 699);
				const way = solveTarget(nums, target);
				if (!way || way.used < 4 || way.used > 5) continue;
				return { key: hash(`${nums}=${target}`), pub: { nums, target }, secret: { nums, target, used: way.used, steps: needed(way.steps, target) } };
			}
		},
		score(s: { nums: number[]; target: number; used: number; steps: string[] }, answer) {
			// Steps: [i, op, j]: combine tiles i and j; the result is a new tile at the end.
			const tiles: ({ v: number; n: number } | null)[] = s.nums.map((v) => ({ v, n: 1 }));
			let closest = { v: 0, n: 0 };
			const look = (t: { v: number; n: number } | null) => {
				if (!t) return;
				const d = Math.abs(t.v - s.target), c = Math.abs(closest.v - s.target);
				if (!closest.n || d < c || (d === c && t.n < closest.n)) closest = t;
			};
			for (const st of list(answer, 5)) {
				const [i, op, j] = list(st, 3);
				const a = tiles[Number(i)], b = tiles[Number(j)];
				if (!a || !b || i === j || !OPS.includes(op as Op)) break;
				const v = calc(a.v, op as Op, b.v);
				if (v === null) break;
				tiles[Number(i)] = tiles[Number(j)] = null;
				const t = { v, n: a.n + b.n };
				tiles.push(t);
				look(t);
			}
			const best = s.steps.join(', ');
			if (!closest.n) return { base: 0, you: 'No answer', best };
			const off = Math.abs(closest.v - s.target);
			const base = off === 0 ? (closest.n <= s.used ? 100 : closest.n === s.used + 1 ? 93 : 87) : off <= 10 ? 72 - off * 4 : off <= 25 ? 25 : off <= 50 ? 12 : 0;
			return { base, you: off ? `${closest.v} (${off} away)` : `${s.target} with ${closest.n} numbers`, best, reveal: { steps: s.steps } };
		},
		hint: (s: { steps: string[] }) => `Start with ${s.steps[0]}.`
	},
	signs: {
		make(r) {
			for (;;) {
				const n = r.int(4, 5);
				const nums = Array.from({ length: n }, () => r.int(1, 12));
				const ops = Array.from({ length: n - 1 }, () => r.pick(OPS));
				const run = (o: readonly Op[]) => {
					let v: number | null = nums[0];
					for (let i = 0; i < o.length && v !== null; i++) v = calc(v, o[i], nums[i + 1]);
					return v;
				};
				const total = run(ops);
				if (total === null || total < 5 || total > 250 || new Set(ops).size < 3 || nums.includes(1)) continue;
				let ways = 0;
				for (let m = 0; m < 4 ** (n - 1); m++) if (run(Array.from({ length: n - 1 }, (_, i) => OPS[Math.floor(m / 4 ** i) % 4])) === total) ways++;
				if (ways > 2) continue;
				return { key: hash(`${nums}=${total}`), pub: { nums, total }, secret: { nums, total, ops } };
			}
		},
		score(s: { nums: number[]; total: number; ops: Op[] }, answer) {
			const got = list(answer, 6).map(String) as Op[];
			const write = (o: string[]) => s.nums.map((v, i) => (i ? `${o[i - 1] ?? '?'} ${v}` : String(v))).join(' ');
			let v: number | null = s.nums[0];
			for (let i = 0; i < s.nums.length - 1 && v !== null; i++) v = OPS.includes(got[i]) ? calc(v, got[i], s.nums[i + 1]) : null;
			const off = v === null ? Infinity : Math.abs(v - s.total);
			return { base: off === 0 ? 100 : off <= 2 ? 45 : off <= 5 ? 30 : off <= 12 ? 15 : 0, you: v === null ? write(got) : `${write(got)} = ${v}`, best: `${write(s.ops)} = ${s.total}` };
		},
		hint: (s: { ops: Op[] }) => `The first sign is ${s.ops[0]} and the last is ${s.ops.at(-1)}.`
	},
	biggest: {
		make(r) {
			const shapes = ['## × # + #', '## × ## − #', '# × ## + ##', '### − # × #', '## × # − # + #', '(# + #) × ##', '# × # × ## − #'];
			const shape = r.pick(shapes);
			const n = (shape.match(/#/g) ?? []).length;
			const digits = r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], n);
			const { best, at, worst } = biggest(shape, digits);
			return { key: hash(shape + digits.join('')), pub: { shape, digits }, secret: { shape, digits, best, at, worst } };
		},
		score(s: { shape: string; digits: number[]; best: number; at: number[]; worst: number }, answer) {
			const got = list(answer, 8).map(num);
			const fits = got.length === s.digits.length && [...got].sort().join() === [...s.digits].sort().join();
			const write = (d: (number | null)[]) => {
				let i = 0;
				return s.shape.replace(/#/g, () => String(d[i++] ?? '_'));
			};
			const best = `${write(s.at)} = ${s.best}`;
			if (!fits) return { base: 0, you: 'Not finished', best };
			const v = evalShape(s.shape, got as number[]);
			return { base: v === s.best ? 100 : clamp(Math.round(92 * ((v - s.worst) / (s.best - s.worst)) ** 2.2)), you: `${write(got)} = ${v}`, best };
		},
		hint: (s: { at: number[] }) => `The first box takes the ${s.at[0]}.`
	},
	sprint: {
		make(r) {
			const items = Array.from({ length: 30 }, (_, i) => sum(r, Math.floor(i / 4)));
			return { key: hash(items.map((i) => i.q).join()), pub: { items: items.map((i) => i.q) }, secret: { a: items.map((i) => i.a) } };
		},
		score(s: { a: number[] }, answer) {
			const got = list(answer, 30).map(num);
			const tried = got.filter((v) => v !== null).length;
			const right = got.filter((v, i) => v !== null && v === s.a[i]).length;
			return { base: clamp(Math.round(((right - (tried - right) * 0.5) / 15) * 100)), you: `${right} right of ${tried}`, best: '15 for full marks', noSpeed: true, reveal: { a: s.a.slice(0, Math.max(tried, 1)), got } };
		},
		hint: (s: { a: number[] }) => `The first six answers: ${s.a.slice(0, 6).join(', ')}.`
	},
	coins: {
		make(r) {
			for (;;) {
				const set = [1, ...r.sample([3, 4, 6, 7, 8, 9, 11, 12, 13, 15, 16, 17, 19, 21, 23, 24, 27, 30], 4)].sort((a, b) => a - b);
				const price = r.int(34, 97);
				const min = Array(price + 1).fill(Infinity), last = Array(price + 1).fill(0);
				min[0] = 0;
				for (let v = 1; v <= price; v++) for (const c of set) if (c <= v && min[v - c] + 1 < min[v]) {
					min[v] = min[v - c] + 1;
					last[v] = c;
				}
				// Only if grabbing the biggest coin each time isn't the best way.
				let g = price, greedy = 0;
				for (const c of [...set].reverse()) {
					greedy += Math.floor(g / c);
					g %= c;
				}
				if (greedy <= min[price] || min[price] < 3 || min[price] > 6) continue;
				const best: number[] = [];
				for (let v = price; v > 0; v -= last[v]) best.push(last[v]);
				best.sort((a, b) => b - a);
				return { key: hash(`${set}=${price}`), pub: { set, price }, secret: { set, price, best } };
			}
		},
		score(s: { set: number[]; price: number; best: number[] }, answer) {
			const got = list(answer, 99).map(num).filter((v): v is number => v !== null && s.set.includes(v));
			const total = got.reduce((a, b) => a + b, 0);
			const best = s.best.join(' + ');
			if (total !== s.price) return { base: Math.abs(total - s.price) <= 3 && got.length ? 15 : 0, you: `Paid ${total}`, best };
			return { base: got.length <= s.best.length ? 100 : clamp(Math.round(100 - 18 * (got.length - s.best.length)), 35), you: `${got.length} coins`, best: `${s.best.length} coins: ${best}` };
		},
		hint: (s: { best: number[] }) => `It takes ${s.best.length} coins, and the biggest one used is ${s.best[0]}.`
	},
	algebra: {
		make(r) {
			for (;;) {
				const names = r.sample(SYMBOLS, 3);
				const [a, b, c] = r.sample([2, 3, 4, 5, 6, 7, 8, 9, 10, 12], 3);
				const rows = [
					{ t: [names[0], '+', names[0], '+', names[0]], v: a * 3 },
					{ t: [names[0], '+', names[1], '+', names[1]], v: a + b * 2 },
					{ t: [names[1], '+', names[2], '−', names[0]], v: b + c - a }
				];
				const ask = r.pick([
					{ t: [names[0], '+', names[1], '×', names[2]], v: a + b * c },
					{ t: [names[2], '×', names[0], '−', names[1]], v: c * a - b },
					{ t: [names[1], '×', names[2], '+', names[0]], v: b * c + a }
				]);
				if (rows[2].v <= 0 || ask.v <= 0) continue;
				return { key: hash(JSON.stringify(rows) + ask.v), pub: { rows, ask: ask.t }, secret: { v: ask.v, vals: { [names[0]]: a, [names[1]]: b, [names[2]]: c } } };
			}
		},
		score(s: { v: number; vals: Record<string, number> }, answer) {
			const g = num(Array.isArray(answer) ? answer[0] : answer);
			const [a, b, c] = Object.values(s.vals);
			// The classic slip: working left to right instead of multiplying first.
			const slip = g !== null && [(a + b) * c, (b + c) * a, (c - b) * a, b * (c + a), c * (a - b)].includes(g) && g !== s.v;
			return { base: g === s.v ? 100 : slip ? 40 : g !== null && Math.abs(g - s.v) <= 2 ? 30 : 0, you: g === null ? 'No answer' : String(g), best: String(s.v), note: slip ? 'Multiply before you add or take away.' : undefined, reveal: { vals: s.vals } };
		},
		hint: (s: { vals: Record<string, number> }) => `The ${Object.keys(s.vals)[0]} is worth ${Object.values(s.vals)[0]}. Remember to multiply first.`
	}
};

function evalShape(shape: string, digits: number[]): number {
	let i = 0;
	const t = shape.replace(/#/g, () => String(digits[i++])).match(/\d+|[+−×()]/g)!;
	let k = 0;
	const atom = (): number => {
		if (t[k] === '(') {
			k++;
			const v = add();
			k++;
			return v;
		}
		return Number(t[k++]);
	};
	const mul = (): number => {
		let v = atom();
		while (t[k] === '×') {
			k++;
			v *= atom();
		}
		return v;
	};
	const add = (): number => {
		let v = mul();
		while (t[k] === '+' || t[k] === '−') v = t[k++] === '+' ? v + mul() : v - mul();
		return v;
	};
	return add();
}
function biggest(shape: string, digits: number[]) {
	let best = -Infinity, worst = Infinity, at: number[] = [];
	const go = (rest: number[], got: number[]) => {
		if (!rest.length) {
			const v = evalShape(shape, got);
			if (v > best) {
				best = v;
				at = [...got];
			}
			worst = Math.min(worst, v);
			return;
		}
		rest.forEach((d, i) => go([...rest.slice(0, i), ...rest.slice(i + 1)], [...got, d]));
	};
	go(digits, []);
	return { best, at, worst };
}
