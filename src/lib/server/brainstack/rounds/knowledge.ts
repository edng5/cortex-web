// Knowledge: what you know, how close you get, and what everyone else said.
import { CLOSEST, COMPARE, CROWD, EMOJI, FACTS, HITS, SORT } from '../data/knowledge';
import { RARE } from '../data/rarepick';
import { all as bank } from '../bank';
import type { Ruling } from '../judge';
import { NEWS_SIZE, newestNews, newsFor } from '../news';
import { type Answer, type Crowd, type Makers, type SeriesSecret, answers, cap, clamp, fmt, fresh, hash, list, match, nearly, num, offList, pct, plain, rarityScore, scoreSeries, share, text, unused } from '../kit';

const title = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\b(And|Of|The|In|Of)\b/g, (w, _x, i) => (i ? w.toLowerCase() : w));

// ── Rare Pick (and its Capstone twist) ──
interface RareSecret { q: string; a: Answer[]; letter?: string }
/** Where it is on the list, by any name; −1 if it isn't. */
const placeOf = (s: RareSecret, typed: string, ruling?: Ruling) => {
	const i = match(typed, s.a);
	return i < 0 && ruling?.same ? s.a.findIndex((a) => a.forms[0] === ruling.same) : i;
};
/** The most a right answer we didn't have can be worth: a little under the best of those we're sure of. */
const OFF_LIST = 88, CLOSE = 25;
const offKey = (typed: string) => plain(typed).slice(0, 30);
function scoreRare(s: RareSecret, raw: unknown, crowd: Crowd, ruling?: Ruling) {
	const typed = text(raw);
	const i = placeOf(s, typed, ruling);
	const ranked = s.a.map((a, k) => ({ a, v: share(k, s.a.length, a.forms[0], crowd) })).sort((x, y) => x.v - y.v);
	const best = title(ranked[0].a.name);
	const top = [...ranked].reverse().slice(0, 5).map((x) => ({ a: title(x.a.name), n: Math.round(x.v * 100) }));
	if (i < 0) {
		const off = { you: typed || 'No answer', best, reveal: { top } };
		if (typed && ruling?.verdict === 'right') return { ...off, you: title(typed), base: Math.min(OFF_LIST, rarityScore(offList(s.a.length, offKey(typed), crowd))), crowdKey: offKey(typed), note: 'Right, and it wasn’t even on our list.' };
		if (typed && ruling?.verdict === 'close') return { ...off, base: CLOSE, note: 'Not quite one, but on the right track.' };
		if (typed && ruling?.verdict === 'unsure') return { ...off, base: 15, note: 'We couldn’t check that one, so it gets the benefit of the doubt.' };
		return { ...off, base: 0, note: typed ? 'That isn’t one, so it scores nothing.' : undefined };
	}
	const a = s.a[i];
	const v = share(i, s.a.length, a.forms[0], crowd);
	const base = a === ranked[0].a ? 100 : rarityScore(v);
	return { base, you: title(a.name), best, crowdKey: a.forms[0], note: `${cap(pct(v))} of players say that.`, reveal: { top }, badge: v < 0.02 ? 'rare' : undefined };
}
const rarePeek = (s: RareSecret, typed: string, crowd: Crowd, ruling?: Ruling) => {
	const i = placeOf(s, typed, ruling);
	if (i < 0) return ruling?.verdict === 'right' ? { ok: true, text: `Right, and not on our list: worth ${Math.min(OFF_LIST, rarityScore(offList(s.a.length, offKey(typed), crowd)))}` } : { ok: false, text: ruling?.verdict === 'close' ? `On the right track: worth ${CLOSE}` : 'Not one of them' };
	const v = share(i, s.a.length, s.a[i].forms[0], crowd);
	return { ok: true, text: `${cap(pct(v))} say that: worth ${rarityScore(v)}` };
};
/** "Did you mean…?", as it's shown. */
const nearOne = (show: (x: string) => string) => (s: { a: Answer[] }, typed: string) => nearly(typed, s.a).map((i) => show(s.a[i].name));
const rareHint = (s: RareSecret) => {
	const a = s.a[Math.floor(s.a.length * 0.7)];
	return `A rare one starts with “${a.name.slice(0, 2).toUpperCase()}” and has ${a.name.replace(/ /g, '').length} letters.`;
};

// ── Numbers and years ──
const closeness = (guess: number | null, real: number) => {
	if (guess === null || (real > 0 && guess <= 0)) return 0;
	const off = Math.abs(Math.log(guess / real));
	return clamp(Math.round(100 * Math.exp(-off * 2.2)) + (off < 0.02 ? 2 : 0));
};
const yearCloseness = (guess: number | null, real: number, spread: number) => (guess === null ? 0 : clamp(Math.round(104 * Math.exp(-Math.abs(guess - real) / spread))));
const mean = (a: number[]) => Math.round(a.reduce((x, y) => x + y, 0) / Math.max(1, a.length));

/** Several quick either/or or four-way questions, marked together at the end. */
const seriesScore = (right: number, of: number) => [0, 0, 5, 15, 30, 50, 70, 85, 100][Math.round((right / of) * 8)] ?? 0;

const COMMON_LETTERS = 'ABCDEFGHILMNOPRSTW';

export const knowledge: Makers = {
	rarepick: {
		make(r, used) {
			const [q, a] = fresh(r, bank('rare', RARE), (x) => hash(x[0]), used);
			return { key: hash(q), pub: { q, place: 'One answer' }, secret: { q, a: answers(a) } };
		},
		score: (s, answer, { crowd, ruling }) => scoreRare(s, answer, crowd, ruling),
		hint: rareHint,
		peek: rarePeek,
		near: nearOne(title)
	},
	rareletter: {
		make(r, used) {
			for (let tries = 0; tries < 200; tries++) {
				const [q, a] = r.pick(bank('rare', RARE));
				const L = r.pick(COMMON_LETTERS.split(''));
				const key = hash(`${q}|${L}`);
				const fits = answers(a).filter((x) => x.name[0].toUpperCase() === L);
				if (fits.length < 4 || fits.length > 30 || used.has(key)) continue;
				return { key, pub: { q, twist: `It has to start with ${L}`, letter: L, place: `Starts with ${L}` }, secret: { q, a: fits, letter: L } };
			}
			return knowledge.rarepick!.make(r, used);
		},
		score: (s, answer, { crowd, ruling }) => scoreRare(s, answer, crowd, ruling),
		hint: rareHint,
		peek: rarePeek,
		near: nearOne(title)
	},
	crowdmind: {
		make(r, used) {
			const [q, a] = fresh(r, bank('crowd', CROWD), (x) => hash(x[0]), used);
			return { key: hash(q), pub: { q, place: 'What would most people say?' }, secret: { q, a: answers(a) } };
		},
		score(s: RareSecret, answer, { crowd, ruling }) {
			const typed = text(answer);
			const i = placeOf(s, typed, ruling), v = i < 0 ? ruling?.verdict : undefined;
			const all = s.a.map((a, k) => ({ a: cap(a.name), v: share(k, s.a.length, a.forms[0], crowd) })).sort((x, y) => y.v - x.v);
			const key = i >= 0 ? s.a[i].forms[0] : plain(typed).slice(0, 30);
			const mine = i >= 0 ? share(i, s.a.length, key, crowd) : v === 'right' ? offList(s.a.length, key, crowd) : crowd.count(key) / (25 + crowd.total);
			// Anything sensible is worth something, however few people say it.
			const least = i >= 0 || v === 'right' ? 25 : v === 'unsure' ? 20 : v === 'close' ? 15 : 0;
			const base = typed ? clamp(Math.max(least, Math.round(100 * (mine / all[0].v) ** 0.6))) : 0;
			const place = all.findIndex((x) => i >= 0 && x.a === cap(s.a[i].name)) + 1;
			return { base, you: cap(i >= 0 ? s.a[i].name : typed) || 'No answer', best: all[0].a, crowdKey: key || undefined, note: place === 1 ? 'The crowd’s favourite.' : place ? `Number ${place} with the crowd.` : v === 'right' ? 'Not one of the top answers, but it counts.' : v === 'close' ? 'Not quite what was asked, but on the right track.' : v === 'unsure' ? 'We couldn’t check that one, so it gets the benefit of the doubt.' : typed ? 'That doesn’t fit the question.' : undefined, reveal: { top: all.slice(0, 5).map((x) => ({ a: x.a, n: Math.round(x.v * 100) })) }, badge: place === 1 ? 'crowd' : undefined };
		},
		near: nearOne(cap),
		hint: (s: RareSecret) => `One of the top three starts with “${s.a[0].name[0].toUpperCase()}”.`,
		peek(s: RareSecret, typed, crowd, ruling) {
			const i = placeOf(s, typed, ruling);
			if (i < 0) return { ok: ruling?.verdict === 'right', text: ruling?.verdict === 'right' ? 'It counts, but hardly anyone says that' : 'Hardly anyone says that' };
			const v = share(i, s.a.length, s.a[i].forms[0], crowd);
			return { ok: true, text: `${cap(pct(v))} of players say that` };
		}
	},
	closest: {
		make(r, used) {
			const items = unused(r, bank('closest', CLOSEST), (c) => hash(c[0]), used, 3);
			return { key: items.map((c) => hash(c[0])).join('+'), pub: { items: items.map(([q, , unit]) => ({ q, unit })) }, secret: items.map(([q, a, unit]) => ({ q, a, unit })) };
		},
		score(s: { q: string; a: number; unit: string }[], answer) {
			const got = list(answer).map(num);
			const marks = s.map((x, i) => closeness(got[i] ?? null, x.a));
			return { base: mean(marks), you: s.map((x, i) => (got[i] == null ? '–' : fmt(got[i]!))).join(' · '), best: s.map((x) => fmt(x.a)).join(' · '), reveal: { items: s.map((x, i) => ({ q: x.q, unit: x.unit, a: x.a, got: got[i] ?? null, mark: marks[i] })) } };
		},
		hint: (s: { a: number; unit: string }[]) => `In order, between: ${s.map((x) => `${fmt(Number((x.a * 0.7).toPrecision(2)))} and ${fmt(Number((x.a * 1.5).toPrecision(2)))} ${x.unit}`).join('; ')}.`
	},
	sortit: {
		make(r, used) {
			const [q, lo, hi, items] = fresh(r, bank('sort', SORT), (x) => hash(x[0]), used);
			const all = items.split(', ');
			const keep = all.length > 6 ? r.sample(all.map((_, i) => i), 6).sort((a, b) => a - b).map((i) => all[i]) : all;
			let mixed = r.shuffle(keep);
			while (mixed.every((x, i) => x === keep[i])) mixed = r.shuffle(keep);
			return { key: hash(q), pub: { q, lo, hi, items: mixed }, secret: { order: keep } };
		},
		score(s: { order: string[] }, answer) {
			const got = list(answer).map((x) => String(x)).filter((x) => s.order.includes(x));
			const n = s.order.length;
			if (new Set(got).size !== n) return { base: 0, you: 'Not finished', best: s.order.join(', '), reveal: { order: s.order, got } };
			let good = 0, pairs = 0;
			for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
				pairs++;
				if (s.order.indexOf(got[i]) < s.order.indexOf(got[j])) good++;
			}
			const base = clamp(Math.round(((good / pairs - 0.4) / 0.6) * 100));
			return { base, you: good === pairs ? 'All in order' : `${good} of ${pairs} pairs right`, best: s.order.join(', '), reveal: { order: s.order, got } };
		},
		hint: (s: { order: string[]; }) => `“${s.order[0]}” comes first and “${s.order[s.order.length - 1]}” comes last.`
	},
	higher: {
		make(r, used) {
			const set = fresh(r, COMPARE, (c) => c.id, used);
			const pairs: [number, number][] = [];
			const usedItems = new Map<number, number>();
			for (let t = 0; t < 4000 && pairs.length < 8; t++) {
				const a = r.int(0, set.items.length - 1), b = r.int(0, set.items.length - 1);
				if (a === b || (usedItems.get(a) ?? 0) > 0 || (usedItems.get(b) ?? 0) > 0) continue;
				const x = set.items[a][1], y = set.items[b][1];
				const far = set.low ? Math.abs(x - y) : Math.max(x, y) / Math.min(x, y);
				// Later pairs are closer together.
				const [lo, hi] = set.low ? [pairs.length < 4 ? 40 : 9, 900] : [pairs.length < 4 ? 1.6 : 1.15, pairs.length < 4 ? 30 : 3.2];
				if (far < lo || far > hi) continue;
				usedItems.set(a, 1);
				usedItems.set(b, 1);
				pairs.push([a, b]);
			}
			const right = pairs.map(([a, b]) => ((set.items[a][1] > set.items[b][1]) !== !!set.low ? 0 : 1));
			const say = (v: number) => (set.low ? (v < 0 ? `${-v} BC` : String(v)) : fmt(v));
			return { key: `${set.id}#${hash(String(r()))}`, pub: { q: set.q, items: pairs.map(([a, b]) => ({ options: [set.items[a][0], set.items[b][0]] })) }, secret: { right, names: [], info: pairs.map(([a, b]) => `${say(set.items[a][1])} v ${say(set.items[b][1])}${set.unit ? ` ${set.unit}` : ''}`) } };
		},
		score: (s, answer) => scoreSeries(s, answer, seriesScore),
		hint: (s: SeriesSecret) => `Number 8 is the ${s.right.at(-1) === 0 ? 'left' : 'right'} one, and number 7 is the ${s.right.at(-2) === 0 ? 'left' : 'right'} one.`
	},
	emojihits: {
		make(r, used) {
			const [e, t, by] = fresh(r, bank('emojihits', EMOJI), (x) => hash(x[1]), used);
			return { key: hash(t), pub: { q: e, emoji: true, place: 'Song title' }, secret: { a: answers(t.replace(/,/g, '')), by } };
		},
		score(s: { a: Answer[]; by: string }, answer) {
			const typed = text(answer);
			const best = `${title(s.a[0].name)}, ${s.by}`;
			if (match(typed, s.a) === 0) return { base: 100, you: title(s.a[0].name), best };
			// Most of the words right is worth something.
			const want = plain(s.a[0].name).split(' '), got = new Set(plain(typed).split(' '));
			const part = want.filter((w) => got.has(w)).length / want.length;
			return { base: part >= 0.5 ? Math.round(part * 60) : 0, you: typed || 'No answer', best };
		},
		near: nearOne(title),
		hint: (s: { a: Answer[]; by: string }) => `It’s by ${s.by}, and has ${s.a[0].name.split(' ').length} word${s.a[0].name.includes(' ') ? 's' : ''}.`
	},
	chartyear: {
		make(r, used) {
			const items = unused(r, bank('songs', HITS), (h) => hash(h[0]), used, 3);
			return { key: items.map((h) => hash(h[0])).join('+'), pub: { q: 'When did each come out?', items: items.map(([t, by]) => ({ q: t, by })), lo: 1960, hi: 2026 }, secret: items.map(([t, by, y]) => ({ t, by, y })) };
		},
		score(s: { t: string; by: string; y: number }[], answer) {
			const got = list(answer).map(num);
			const marks = s.map((x, i) => yearCloseness(got[i] ?? null, x.y, 8));
			return { base: mean(marks), you: s.map((_, i) => got[i] ?? '–').join(' · '), best: s.map((x) => x.y).join(' · '), reveal: { items: s.map((x, i) => ({ q: `${x.t}, ${x.by}`, a: x.y, got: got[i] ?? null, mark: marks[i] })) } };
		},
		hint: (s: { y: number }[]) => `Decades: ${s.map((x) => `${Math.floor(x.y / 10)}0s`).join(', ')}.`
	},
	whosang: {
		make(r, used) {
			const songs = bank('songs', HITS), items: typeof HITS = [];
			for (const h of unused(r, songs, (x) => `s${hash(x[0])}`, used, 24)) {
				if (items.length === 6) break;
				if (!items.some((x) => x[1] === h[1])) items.push(h);
			}
			const qs = items.map(([t, by, y]) => {
				const others = [...new Set(songs.filter((h) => h[1] !== by && Math.abs(h[2] - y) <= 7).map((h) => h[1]))];
				const options = r.shuffle([by, ...r.sample(others, 3)]);
				return { q: t, options, right: options.indexOf(by) };
			});
			return { key: items.map((h) => `s${hash(h[0])}`).join('+'), pub: { q: 'Who sang it?', items: qs.map(({ q, options }) => ({ q, options })) }, secret: { right: qs.map((q) => q.right), names: [] } };
		},
		score: (s, answer) => scoreSeries(s, answer, (n, of) => [0, 15, 32, 50, 68, 85, 100][Math.round((n / of) * 6)]),
		hint: (s: SeriesSecret) => `Number 6 is option ${s.right[5] + 1}, and number 5 is option ${s.right[4] + 1}.`
	},
	news: {
		ready: () => !!newsFor(),
		make() {
			// (Trying the round out shows the newest set, even one that's been played.)
			const s = newsFor() ?? newestNews();
			if (!s) throw new Error('No news questions just now. New ones are on their way.');
			const items = s.items.slice(0, NEWS_SIZE);
			return { key: s.day, pub: { q: 'In the news', items: items.map(({ q, options }) => ({ q, options })), credit: 'From Wikipedia’s Current events, CC BY-SA' }, secret: { right: items.map((i) => i.right), names: [], info: items.map((i) => i.source) } };
		},
		score: (s, answer) => scoreSeries(s, answer, (n, of) => [0, 20, 40, 60, 80, 100][Math.round((n / of) * 5)])
	},
	facts: {
		make(r, used) {
			const pool = bank('facts', FACTS), yes = r.int(4, 6);
			const items = r.shuffle([true, false].flatMap((t) => unused(r, pool.filter((f) => f[1] === t), (f) => hash(f[0]), used, t ? yes : 10 - yes)));
			return { key: items.map((f) => hash(f[0])).join('+'), pub: { q: 'True or false?', items: items.map(([q]) => ({ q, options: ['True', 'False'] })) }, secret: { right: items.map((f) => (f[1] ? 0 : 1)), names: [] } };
		},
		score: (s, answer) => scoreSeries(s, answer, (n) => [0, 0, 0, 5, 12, 25, 42, 58, 74, 88, 100][n]),
		hint: (s: SeriesSecret) => `${s.right.filter((x) => x === 0).length} of the ten are true.`
	}
};
