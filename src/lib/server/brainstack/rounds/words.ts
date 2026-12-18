// Words: letters, ladders, grids, links and rhymes.
import { BANNED_STEMS, BANNED_WORDS } from '$lib/server/profanity';
import { all } from '../bank';
import { LINKER } from '../data/knowledge';
import RHYMES from '../data/rhymes.json';
import WORDS from '../data/words.json';
import { type Crowd, type Makers, type Rng, answers, cap, clamp, fresh, hash, list, match, nearly, plain, text } from '../kit';

/** Every word, with how common it is (10 = everyday, 90 = dictionaries only). */
let tiers: Map<string, number> | null = null;
const dict = () => {
	if (tiers) return tiers;
	tiers = new Map();
	for (const [t, ws] of Object.entries(WORDS as Record<string, string>)) for (const w of ws.split(' ')) tiers.set(w, Number(t));
	return tiers;
};
/** In the dictionary. */
export const isWord = (w: string) => dict().has(w);
const rude = (w: string) => BANNED_WORDS.includes(w) || BANNED_STEMS.some((s) => s.length >= 4 && w.includes(s));
/** Fine to show people: common enough to know, and clean. */
export const nice = (w: string, max = 50) => (dict().get(w) ?? 99) <= max && !rude(w);

const count = (w: string) => {
	const c: Record<string, number> = {};
	for (const l of w) c[l] = (c[l] ?? 0) + 1;
	return c;
};
const canMake = (w: string, have: Record<string, number>) => Object.entries(count(w)).every(([l, n]) => (have[l] ?? 0) >= n);
const makeable = (letters: string, min: number) => {
	const have = count(letters);
	return [...dict().keys()].filter((w) => w.length >= min && w.length <= letters.length && canMake(w, have));
};
/** Two to four vowels, and not the source word itself. */
function letterSet(r: Rng, used: Set<string>): { letters: string; words: string[] } {
	const pool = [...dict()].filter(([w, t]) => w.length === 8 && t <= 35 && !rude(w)).map(([w]) => w);
	for (;;) {
		const w = fresh(r, pool, (x) => x, used);
		const v = (w.match(/[aeiou]/g) ?? []).length;
		if (v < 2 || v > 4) continue;
		const words = makeable(w, 3);
		if (words.filter((x) => nice(x, 35) && x.length >= 5).length < 12) continue;
		let letters = r.shuffle(w.split('')).join('');
		while (dict().has(letters)) letters = r.shuffle(w.split('')).join('');
		return { letters: letters.toUpperCase(), words };
	}
}

const RARE_TIER: Record<number, number> = { 10: 34, 20: 44, 35: 58, 40: 66, 50: 74, 55: 80, 60: 86, 70: 93, 90: 100 };
const HOW: Record<number, string> = { 10: 'An everyday word', 20: 'A common word', 35: 'A fairly common word', 40: 'A less common word', 50: 'A less common word', 55: 'An uncommon word', 60: 'A rare word', 70: 'A very rare word', 90: 'Straight from the depths of the dictionary' };
/** Rarer words score more, unless lots of players had the same idea. */
const rareWord = (w: string, crowd: Crowd, bonus = 0) => {
	const t = dict().get(w)!;
	const same = crowd.total >= 8 ? crowd.count(w) / crowd.total : 0;
	return clamp(Math.round(RARE_TIER[t] + bonus - same * 60), 20);
};

// ── Word Ladder ──
const ABC = 'abcdefghijklmnopqrstuvwxyz';
const near = (w: string, ok: (x: string) => boolean) => {
	const out: string[] = [];
	for (let i = 0; i < w.length; i++) for (const l of ABC) if (l !== w[i]) {
		const x = w.slice(0, i) + l + w.slice(i + 1);
		if (ok(x)) out.push(x);
	}
	return out;
};
function ladder(a: string, b: string, ok: (x: string) => boolean): string[] | null {
	const prev = new Map<string, string>([[a, '']]);
	const q = [a];
	for (const w of q) {
		if (w === b) {
			const out = [w];
			while (prev.get(out[0])) out.unshift(prev.get(out[0])!);
			return out;
		}
		for (const x of near(w, ok)) if (!prev.has(x)) {
			prev.set(x, w);
			q.push(x);
		}
	}
	return null;
}

// ── Letter Grid: 4×4 ──
const TOUCH = Array.from({ length: 16 }, (_, i) => {
	const out: number[] = [];
	for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
		const c = (i % 4) + x, r = (i >> 2) + y;
		if ((x || y) && c >= 0 && c < 4 && r >= 0 && r < 4) out.push(r * 4 + c);
	}
	return out;
});
const BAG = 'eeeeeeeeeaaaaaaaiiiiiioooooottttttnnnnnrrrrrsssslllldddcccuuummmpppgghhbbffywwkv';
let starts: Set<string> | null = null;
const prefixes = () => {
	if (starts) return starts;
	starts = new Set();
	for (const w of dict().keys()) for (let i = 1; i <= w.length; i++) starts.add(w.slice(0, i));
	return starts;
};
function gridWords(g: string): string[] {
	const pre = prefixes(), d = dict(), out = new Set<string>();
	const go = (i: number, w: string, seen: number) => {
		if (!pre.has(w)) return;
		if (w.length >= 3 && d.has(w)) out.add(w);
		for (const j of TOUCH[i]) if (!(seen & (1 << j))) go(j, w + g[j], seen | (1 << j));
	};
	for (let i = 0; i < 16; i++) go(i, g[i], 1 << i);
	return [...out];
}
export const gridPoints = (w: string) => [0, 0, 0, 1, 2, 4, 6, 9, 12][Math.min(8, w.length)];
/** A short code for a word, so the page can tell a word counts without being sent the list. */
export const wordCode = (w: string) => {
	let h = 0x811c9dc5;
	for (const c of w) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
	return h;
};

// ── Code Word ──
export interface Guess {
	w: string;
	/** For each letter: 2 right, 1 in the word but not there, 0 not in it. */
	m: number[];
}
const TRIES = 6;
export function marks(guess: string, word: string): number[] {
	const out: number[] = [...guess].map((c, i) => (c === word[i] ? 2 : 0));
	// Letters left over once the right ones are taken; each can only be pointed to once.
	const spare = [...word].filter((_, i) => out[i] !== 2);
	[...guess].forEach((c, i) => {
		const k = out[i] === 2 ? -1 : spare.indexOf(c);
		if (k >= 0) {
			out[i] = 1;
			spare.splice(k, 1);
		}
	});
	return out;
}

export const words: Makers = {
	codeword: {
		make(r, used) {
			// Everyday words; no plurals or past tenses, which make for dull answers.
			const pool = [...dict()].filter(([w, t]) => w.length === 5 && t <= 20 && !rude(w) && !/[^s]s$|ed$/.test(w)).map(([w]) => w);
			const w = fresh(r, pool, (x) => x, used), at = r.int(0, 4);
			return { key: w, pub: { n: 5, tries: TRIES, at, letter: w[at].toUpperCase() }, secret: { w } };
		},
		step(s: { w: string }, past, input) {
			const g = plain(text(input)).replace(/ /g, ''), had = past as Guess[];
			if (had.length >= TRIES || had.some((x) => x.w === s.w)) return { error: 'No guesses left.' };
			if (g.length !== 5) return { error: 'Five letters, please.' };
			if (!dict().has(g)) return { error: `${g.toUpperCase()} isn’t in the dictionary` };
			if (had.some((x) => x.w === g)) return { error: 'You’ve tried that one' };
			return { step: { w: g, m: marks(g, s.w) } satisfies Guess };
		},
		score(s: { w: string }, _answer, { steps }) {
			const g = (steps ?? []) as Guess[], n = g.findIndex((x) => x.w === s.w) + 1;
			const best = s.w.toUpperCase();
			if (n) return { base: [100, 100, 94, 85, 74, 62][n - 1], you: `Got it in ${n}`, best, note: n === 1 ? 'First try!' : undefined };
			const close = Math.max(0, ...g.map((x) => x.m.reduce((a, v) => a + [0, 3, 6][v], 0)));
			return { base: close, you: g.length ? `Not found in ${g.length}` : 'No guesses', best };
		},
		hint: (s: { w: string }) => `It has ${new Set(s.w).size === 5 ? 'no repeated letters' : 'a repeated letter'}, and its vowels are ${[...new Set(s.w.match(/[aeiouy]/g) ?? [])].join(', ').toUpperCase() || 'missing'}.`
	},
	longest: {
		make(r, used) {
			const { letters, words } = letterSet(r, used);
			const best = words.filter((w) => nice(w)).sort((a, b) => b.length - a.length).slice(0, 4);
			return { key: best[0], pub: { letters, min: 3 }, secret: { letters, best } };
		},
		score(s: { letters: string; best: string[] }, answer) {
			const w = plain(text(answer)).replace(/ /g, '');
			const best = s.best[0].toUpperCase();
			if (!w) return { base: 0, you: 'No answer', best };
			const ok = canMake(w, count(s.letters.toLowerCase())) && dict().has(w) && w.length >= 3;
			return { base: ok ? [0, 0, 0, 12, 32, 52, 70, 87, 100][w.length] : 0, you: w.toUpperCase(), best, note: ok ? `${w.length} letters.` : canMake(w, count(s.letters.toLowerCase())) ? 'Not in the dictionary.' : 'Those letters aren’t all there.', reveal: { others: s.best.slice(1).map((x) => x.toUpperCase()) } };
		},
		hint: (s: { best: string[] }) => `An ${s.best[0].length}-letter word starts with ${s.best[0].slice(0, 2).toUpperCase()}.`
	},
	rareword: {
		make(r, used) {
			const { letters, words } = letterSet(r, used);
			const shown = words.filter((w) => w.length >= 4 && nice(w, 70)).sort((a, b) => dict().get(b)! - dict().get(a)! || b.length - a.length).slice(0, 4);
			return { key: hash(letters), pub: { letters, min: 4 }, secret: { letters, best: shown } };
		},
		score(s: { letters: string; best: string[] }, answer, { crowd }) {
			const w = plain(text(answer)).replace(/ /g, '');
			const best = s.best[0].toUpperCase();
			if (!w) return { base: 0, you: 'No answer', best };
			const ok = canMake(w, count(s.letters.toLowerCase())) && dict().has(w) && w.length >= 4;
			if (!ok) return { base: 0, you: w.toUpperCase(), best, note: w.length < 4 ? 'Four letters or more.' : 'Not a word we know.' };
			return { base: rareWord(w, crowd, (w.length - 4) * 2), you: w.toUpperCase(), best, note: `${HOW[dict().get(w)!]}.`, crowdKey: rude(w) ? undefined : w, reveal: { others: s.best.slice(1).map((x) => x.toUpperCase()) }, badge: dict().get(w)! >= 70 ? 'rare' : undefined };
		},
		hint: (s: { best: string[] }) => `A rare one here: ${s.best[1][0].toUpperCase()}${' _'.repeat(s.best[1].length - 2)} ${s.best[1].at(-1)!.toUpperCase()}.`,
		peek: (s: { letters: string }, typed, crowd) => {
			const w = plain(typed).replace(/ /g, '');
			if (!dict().has(w) || w.length < 4 || !canMake(w, count(s.letters.toLowerCase()))) return { ok: false, text: 'Doesn’t count' };
			return { ok: true, text: `${HOW[dict().get(w)!]}: worth ${rareWord(w, crowd, (w.length - 4) * 2)}` };
		}
	},
	ladder: {
		make(r, used) {
			const easy = [...dict()].filter(([w, t]) => w.length === 4 && t <= 20 && !rude(w)).map(([w]) => w);
			const known = new Set([...dict()].filter(([w, t]) => w.length === 4 && t <= 50 && !rude(w)).map(([w]) => w));
			const all = [...dict().keys()].filter((w) => w.length === 4);
			const any = new Set(all);
			for (;;) {
				const [a, b] = r.sample(easy, 2);
				if (used.has(`${a}-${b}`) || [...a].some((l, i) => l === b[i])) continue;
				const way = ladder(a, b, (x) => known.has(x));
				if (!way || way.length < 5 || way.length > 6) continue;
				const min = ladder(a, b, (x) => any.has(x))!.length - 1;
				return { key: `${a}-${b}`, pub: { from: a, to: b, words: all.join('') }, secret: { from: a, to: b, way, min } };
			}
		},
		score(s: { from: string; to: string; way: string[]; min: number }, answer) {
			let at = s.from, n = 0;
			for (const x of list(answer, 40).map((v) => plain(String(v)))) {
				if (!near(at, (w) => w === x && dict().has(w)).length) break;
				at = x;
				n++;
				if (at === s.to) break;
			}
			const best = s.way.map((w) => w.toUpperCase()).join(' → ');
			if (at !== s.to) return { base: n ? [...at].filter((l, i) => l === s.to[i]).length * 9 : 0, you: n ? `Got to ${at.toUpperCase()}` : 'No answer', best, reveal: { way: s.way } };
			const par = s.way.length - 1;
			return { base: n <= par ? 100 : clamp(Math.round(55 + 45 * (par / n) ** 1.5)), you: `${n} steps`, best, note: n < par ? 'Shorter than ours!' : undefined, reveal: { way: s.way } };
		},
		hint: (s: { way: string[] }) => `Try ${s.way[1].toUpperCase()} first, and ${s.way.at(-2)!.toUpperCase()} just before the end.`
	},
	lettergrid: {
		make(r) {
			for (;;) {
				const g = Array.from({ length: 16 }, () => r.pick(BAG.split(''))).join('');
				const v = (g.match(/[aeiou]/g) ?? []).length;
				if (v < 5 || v > 7) continue;
				const all = gridWords(g);
				const known = all.filter((w) => nice(w, 35));
				const points = known.reduce((a, w) => a + gridPoints(w), 0);
				if (known.length < 45 || points < 70 || !known.some((w) => w.length >= 6)) continue;
				return { key: g, pub: { g: g.toUpperCase(), codes: all.map(wordCode) }, secret: { g, par: 26, top: known.sort((a, b) => b.length - a.length).slice(0, 6) } };
			}
		},
		score(s: { g: string; par: number; top: string[] }, answer) {
			const got = [...new Set(list(answer, 80).map((w) => plain(String(w))))];
			const can = new Set(gridWords(s.g));
			const ok = got.filter((w) => can.has(w));
			const pts = ok.reduce((a, w) => a + gridPoints(w), 0);
			return { base: clamp(Math.round(100 * Math.min(1, pts / s.par) ** 0.85)), you: `${ok.length} word${ok.length === 1 ? '' : 's'}, ${pts} points`, best: `${s.par} points for full marks`, noSpeed: true, reveal: { top: s.top.map((w) => w.toUpperCase()) } };
		},
		hint: (s: { top: string[] }) => `Look for ${s.top[0].toUpperCase()} and ${s.top[1].toUpperCase()}.`
	},
	linker: {
		make(r, used) {
			const [w, c] = fresh(r, all('linker', LINKER), (x) => hash(x.join()), used);
			return { key: hash(`${w},${c}`), pub: { words: c.split(', '), place: 'One word' }, secret: { w, c: c.split(', ') } };
		},
		score(s: { w: string; c: string[] }, answer) {
			const typed = text(answer);
			const ok = match(typed, answers(s.w)) === 0;
			return { base: ok ? 100 : 0, you: cap(typed) || 'No answer', best: cap(s.w), reveal: { links: s.c } };
		},
		near: (s: { w: string }, typed) => nearly(typed, answers(s.w)).map(() => cap(s.w)),
		hint: (s: { w: string }) => `It has ${s.w.length} letters and starts with ${s.w[0].toUpperCase()}.`
	},
	rhyme: {
		make(r, used) {
			const groups = RHYMES as string[];
			for (;;) {
				const g = fresh(r, groups, (x) => hash(x), used);
				const all = g.split(' ');
				const heads = all.filter((w) => w.length <= 5 && (dict().get(w) ?? 99) <= 10 && !rude(w));
				if (!heads.length) continue;
				const word = r.pick(heads);
				const rest = all.filter((w) => w !== word);
				// Worth asking only if there's a good rare one to find.
				if (rest.filter((w) => nice(w, 70) && dict().get(w)! >= 55).length < 3 || !rest.some((w) => nice(w, 70) && rareWord(w, { total: 0, count: () => 0 }) >= 90)) continue;
				return { key: hash(g), pub: { q: word.toUpperCase(), rhyme: true, place: `Rhymes with ${word}` }, secret: { word, rest, best: rest.filter((w) => nice(w, 70)).sort((a, b) => dict().get(b)! - dict().get(a)!).slice(0, 5) } };
			}
		},
		score(s: { word: string; rest: string[]; best: string[] }, answer, { crowd }) {
			const w = plain(text(answer)).replace(/ /g, '');
			const best = cap(s.best[0]);
			if (!w) return { base: 0, you: 'No answer', best };
			if (!s.rest.includes(w)) return { base: 0, you: cap(w), best, note: w === s.word ? 'That’s the same word.' : 'We don’t have that as a rhyme.', reveal: { others: s.best.slice(1).map(cap) } };
			return { base: rareWord(w, crowd), you: cap(w), best, note: `${HOW[dict().get(w)!]}.`, crowdKey: rude(w) ? undefined : w, reveal: { others: s.best.slice(1).map(cap) } };
		},
		hint: (s: { best: string[] }) => `A rarer one starts with “${s.best[1].slice(0, 2).toUpperCase()}”.`,
		peek: (s: { rest: string[] }, typed, crowd) => {
			const w = plain(typed).replace(/ /g, '');
			return s.rest.includes(w) ? { ok: true, text: `${HOW[dict().get(w)!]}: worth ${rareWord(w, crowd)}` } : { ok: false, text: 'Not on our list of rhymes' };
		}
	}
};
