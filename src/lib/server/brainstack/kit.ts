// Brainstack's server toolkit: the day's random numbers, matching typed answers, the crowd's
// share of each answer, and what every kind of round has to provide.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { RoundId } from '$lib/games/brainstack/types';
import type { Ruling } from './judge';

// ── Random numbers from a seed (the same seed always gives the same puzzle) ──
export interface Rng {
	(): number;
	int(lo: number, hi: number): number;
	pick<T>(a: readonly T[]): T;
	shuffle<T>(a: readonly T[]): T[];
	sample<T>(a: readonly T[], n: number): T[];
	chance(p: number): boolean;
}
export function rng(seed: string): Rng {
	const h = crypto.createHash('sha256').update(seed).digest();
	let a = h.readUInt32LE(0), b = h.readUInt32LE(4), c = h.readUInt32LE(8), d = h.readUInt32LE(12);
	// sfc32
	const next = () => {
		const t = (((a + b) | 0) + d) | 0;
		d = (d + 1) | 0;
		a = b ^ (b >>> 9);
		b = (c + (c << 3)) | 0;
		c = (c << 21) | (c >>> 11);
		c = (c + t) | 0;
		return (t >>> 0) / 4294967296;
	};
	for (let i = 0; i < 12; i++) next();
	const r = next as Rng;
	r.int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
	r.pick = (arr) => arr[Math.floor(next() * arr.length)];
	r.shuffle = (arr) => {
		const out = [...arr];
		for (let i = out.length - 1; i > 0; i--) {
			const j = Math.floor(next() * (i + 1));
			[out[i], out[j]] = [out[j], out[i]];
		}
		return out;
	};
	r.sample = (arr, n) => r.shuffle(arr).slice(0, n);
	r.chance = (p) => next() < p;
	return r;
}

// ── A round, on the server ──
export interface Puzzle {
	/** What it was about, so the same one doesn't come back for a long time. */
	key: string;
	/** Sent to the player when they start the round. */
	pub: unknown;
	/** Never sent: the answer, and anything that gives it away. */
	secret: unknown;
}
export interface Scored {
	/** 0 to 100. */
	base: number;
	you: string;
	best: string;
	note?: string;
	reveal?: unknown;
	/** The answer as the crowd counts it (Rare Pick's element, Crowd Mind's phrase…). */
	crowdKey?: string;
	/** Where the pin went, for the crowd's map. */
	pin?: [number, number];
	/** No speed bonus (the clock already counts, or everyone uses all of it). */
	noSpeed?: boolean;
	badge?: string;
}
export interface Crowd {
	/** Players counted so far in this puzzle. */
	total: number;
	count(key: string): number;
}
export interface Maker<P = any, S = any> {
	make(r: Rng, used: Set<string>): Puzzle & { pub: P; secret: S };
	/** `left`: how much of the clock was left (0 to 1). */
	score(s: S, answer: unknown, ctx: { left: number; crowd: Crowd; pub: P; steps?: unknown[]; /** For an answer that isn't on our list (judge.ts). */ ruling?: Ruling }): Scored;
	/** For rounds played a guess at a time: what one guess gets back, after the ones before it. The
	    server keeps them, so the answer never has to leave it. */
	step?(s: S, past: unknown[], input: unknown): { error: string } | { step: unknown };
	hint?(s: S, pub: P): string;
	/** Crowd Peek: what an answer would be worth now. */
	peek?(s: S, answer: string, crowd: Crowd, ruling?: Ruling): { ok: boolean; text: string };
	/** Typed rounds: what a misspelling was probably meant to be, as it's shown (one answer, or two it could be). */
	near?(s: S, typed: string): string[];
	/** Not available yet (no content for it). */
	ready?(): boolean;
}
export type Makers = Partial<Record<RoundId, Maker>>;

/** These, the one played longest ago first. (`used` is in the order they were played.) */
function oldest<T>(items: readonly T[], key: (t: T) => string, used: Set<string>): T[] {
	const at = new Map([...used].map((k, i) => [k, i]));
	return [...items].sort((a, b) => (at.get(key(a)) ?? -1) - (at.get(key(b)) ?? -1));
}
/** One that hasn't been played; or, once they all have, one of those played longest ago. */
export function fresh<T>(r: Rng, items: readonly T[], key: (t: T) => string, used: Set<string>): T {
	const left = items.filter((i) => !used.has(key(i)));
	return r.pick(left.length ? left : oldest(items, key, used).slice(0, Math.max(1, Math.ceil(items.length / 8))));
}

/** Whether a round's pictures or recordings are on this machine (data/brainstack has to be shipped with the site). */
export const shipped = (folder: 'pics' | 'sounds') => fs.existsSync(path.resolve(process.cwd(), 'data/brainstack', folder));

export const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
export const hash = (s: string) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 12);
export const num = (v: unknown): number | null => {
	const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v.replace(/[, ]/g, '')) : NaN;
	return Number.isFinite(n) ? n : null;
};
export const text = (v: unknown, max = 60) => (typeof v === 'string' ? v.slice(0, max).trim() : '');
export const list = (v: unknown, max = 100): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const fmt = (n: number) => (Math.abs(n) >= 10000 ? Math.round(n).toLocaleString('en-US') : String(Math.round(n * 100) / 100));

// ── Typed answers ──
/** Lower case, no accents, no punctuation, no leading "the". */
export const plain = (s: string) =>
	s
		.normalize('NFKD')
		.replace(/[\u0300-\u036f’'`.]/g, '')
		.toLowerCase()
		.replace(/&/g, ' and ')
		.replace(/[^a-z0-9+# ]+/g, ' ')
		.replace(/\s+/g, ' ')
		.trim()
		.replace(/^(the|a|an) (?=\S)/, '');

/** Letters to add, drop, change or swap to turn one word into another (gives up above `max`). */
export function edits(a: string, b: string, max = 2): number {
	if (Math.abs(a.length - b.length) > max) return max + 1;
	let before: number[] = [], prev = Array.from({ length: b.length + 1 }, (_, i) => i);
	for (let i = 1; i <= a.length; i++) {
		const row = [i];
		for (let j = 1; j <= b.length; j++) {
			const same = a[i - 1] === b[j - 1] ? 0 : 1;
			row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + same);
			if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
		}
		before = prev;
		prev = row;
	}
	return prev[b.length];
}

export interface Answer {
	/** As shown ("Côte d'Ivoire"). */
	name: string;
	/** Every way to write it, plain. */
	forms: string[];
}
/** "oxygen, czechia/czech republic": answers in order, with their other spellings. */
export function answers(listed: string): Answer[] {
	return listed.split(',').map((a) => {
		const forms = a.split('/').map((f) => f.trim()).filter(Boolean);
		return { name: forms[0], forms: [...new Set(forms.map(plain))] };
	});
}
const singular = (s: string) => s.replace(/ies$/, 'y').replace(/([^s])s$/, '$1');

/**
 * Find what was typed among the answers: exact first, then plurals, then small typos (one slip in
 * a word of five letters or more, two from nine), as long as only one answer is that close.
 */
export function match(typed: string, among: Answer[]): number {
	const t = plain(typed);
	if (!t) return -1;
	let i = among.findIndex((a) => a.forms.includes(t));
	if (i >= 0) return i;
	const tight = t.replace(/ /g, '');
	i = among.findIndex((a) => a.forms.some((f) => f.replace(/ /g, '') === tight || singular(f) === singular(t)));
	if (i >= 0) return i;
	const allow = t.length >= 9 ? 2 : t.length >= 5 ? 1 : 0;
	if (!allow) return -1;
	let best = allow + 1, found = -1, ties = 0;
	among.forEach((a, k) => {
		const d = Math.min(...a.forms.map((f) => (f.length < 4 ? 99 : edits(t, f, allow))));
		if (d < best) {
			best = d;
			found = k;
			ties = 0;
		} else if (d === best && d <= allow) ties++;
	});
	return best <= allow && !ties ? found : -1;
}

/** Roughly how it sounds, so "mozambeek" and "mozambique" come out the same. */
const sound = (s: string) =>
	s.replace(/ph/g, 'f').replace(/que?$/, 'k').replace(/qu/g, 'kw').replace(/ck|q|c(?=[aouklrt]|$)/g, 'k').replace(/c/g, 's').replace(/x/g, 'ks').replace(/z/g, 's').replace(/gh|h(?![aeiou])/g, '').replace(/ee|ea|ie|ei|y/g, 'i').replace(/oo|ou/g, 'u').replace(/(.)\1+/g, '$1').replace(/e$/, '');
/**
 * A misspelling too far out for `match` to put right by itself, but still plainly one of the answers:
 * two letters out in a word of five or more, three in eight, four in twelve, or much the same out loud.
 * Two answers if it's as near to both; none if it isn't near any, or is near too many.
 */
export function nearly(typed: string, among: Answer[]): number[] {
	const t = plain(typed).replace(/ /g, '');
	if (t.length < 5 || match(typed, among) >= 0) return [];
	const allow = t.length >= 12 ? 4 : t.length >= 8 ? 3 : 2;
	const far = among.map((a) =>
		Math.min(
			99,
			...a.forms.map((f) => f.replace(/ /g, '')).filter((f) => f.length >= 5 && Math.abs(f.length - t.length) <= allow).map((f) => {
				// (The same first letter counts for a lot: people rarely miss it.)
				const d = edits(t, f, allow) + (f[0] === t[0] ? 0 : 1);
				return d > allow && t.length >= 6 && edits(sound(t), sound(f), 1) <= 1 ? allow : d;
			})
		)
	);
	const best = Math.min(99, ...far), near = far.flatMap((d, k) => (d === best ? [k] : []));
	return best <= allow && near.length <= 2 ? near : [];
}

// ── Several quick questions, marked together at the end ──
export interface SeriesSecret { right: number[]; names: string[]; info?: (string | undefined)[] }
export const scoreSeries = (s: SeriesSecret, answer: unknown, curve: (right: number, of: number) => number): Scored => {
	const got = list(answer).map(num);
	const ok = s.right.map((r, i) => got[i] === r);
	const n = ok.filter(Boolean).length;
	return { base: curve(n, ok.length), you: `${n} of ${ok.length} right`, best: `${ok.length} of ${ok.length}`, reveal: { right: s.right, got, info: s.info } };
};
/** Four options each, so a guess is right a quarter of the time… */
export const outOfFour = (n: number, of: number) => Math.round(100 * (n / of) ** 1.15);
/** …and two, where half of them come free. */
export const outOfTwo = (n: number, of: number) => clamp(Math.round(100 * Math.max(0, (n / of - 0.4) / 0.6) ** 1.1));
/** A question to put: its right answer, the wrong ones, and whatever is shown or played with it. */
export interface Ask { q?: string; right: string; wrong: string[]; key: string; info?: string; show?: Record<string, unknown>; fixed?: string[] }
/** Questions with their options mixed up (or in a set order: `fixed`), ready to send. */
export function askAll(r: Rng, asks: Ask[], more: Record<string, unknown> = {}): Puzzle & { secret: SeriesSecret } {
	const items = asks.map((a) => ({ ...(a.q ? { q: a.q } : {}), ...a.show, options: a.fixed ?? r.shuffle([a.right, ...a.wrong]) }));
	return { key: asks.map((a) => a.key).join('+'), pub: { ...more, items }, secret: { right: asks.map((a, i) => items[i].options.indexOf(a.right)), names: [], info: asks.map((a) => a.info) } };
}
/** `n` that haven't been played, made up with those played longest ago if there aren't enough. */
export function unused<T>(r: Rng, items: readonly T[], key: (t: T) => string, used: Set<string>, n: number): T[] {
	const left = r.shuffle(items.filter((i) => !used.has(key(i))));
	return left.length >= n ? left.slice(0, n) : [...left, ...oldest(items.filter((i) => used.has(key(i))), key, used).slice(0, n - left.length)];
}
/** Give away the last two. */
export const lastTwo = (s: SeriesSecret, pub: { items: { options: string[] }[] }) => {
	const n = s.right.length;
	return `Number ${n} is “${pub.items[n - 1].options[s.right[n - 1]]}” and number ${n - 1} is “${pub.items[n - 2].options[s.right[n - 2]]}”.`;
};

// ── How common an answer is ──
/** How many players the starting estimate counts as: real answers soon outweigh it. */
const PRIOR = 25;
/** The share of players expected to give the answer in place `i` of `n` (most common first). */
export function priorShare(i: number, n: number): number {
	let sum = 0;
	for (let k = 0; k < n; k++) sum += 1 / (k + 1.6);
	return 1 / (i + 1.6) / sum;
}
/** The estimate, moved towards what players really answered. */
export function share(i: number, n: number, key: string, crowd: Crowd): number {
	return (priorShare(i, n) * PRIOR + crowd.count(key)) / (PRIOR + crowd.total);
}
/** The same for a right answer that isn't on our list: rarer than anything that is, until players say otherwise. */
export const offList = (n: number, key: string, crowd: Crowd): number => (priorShare(n, n + 1) * PRIOR * 0.5 + crowd.count(key)) / (PRIOR + crowd.total);
/** Rare answers score more: about 40 for the one everybody gives, 100 for one in a hundred. */
export const rarityScore = (s: number) => {
	const v = 40 + 60 * (1 - Math.min(1, Math.sqrt(Math.max(0, s - 0.004) / 0.26)));
	return Math.round(v >= 96 ? 100 : v);
};
export const pct = (s: number) => (s < 0.01 ? 'under 1%' : `about ${Math.round(s * 100)}%`);

// ── Distances ──
const R = Math.PI / 180;
export function km(lat1: number, lon1: number, lat2: number, lon2: number): number {
	const a = Math.sin(((lat2 - lat1) * R) / 2) ** 2 + Math.cos(lat1 * R) * Math.cos(lat2 * R) * Math.sin(((lon2 - lon1) * R) / 2) ** 2;
	return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}
/** The direction to set off in (degrees from north) to go the shortest way. */
export function bearing(lat1: number, lon1: number, lat2: number, lon2: number): number {
	const y = Math.sin((lon2 - lon1) * R) * Math.cos(lat2 * R);
	const x = Math.cos(lat1 * R) * Math.sin(lat2 * R) - Math.sin(lat1 * R) * Math.cos(lat2 * R) * Math.cos((lon2 - lon1) * R);
	return (Math.atan2(y, x) / R + 360) % 360;
}
