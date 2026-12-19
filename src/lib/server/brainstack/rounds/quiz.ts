// Quick questions: science, pop culture, the date in history, languages, sentences, logos and memes.
// All of them are a handful of questions with options, marked together at the end.
import { all as bank, extra } from '../bank';
import BIRTHS from '../data/births.json';
import HISTORY from '../data/history.json';
import LOGOS from '../data/logos.json';
import { MEMES } from '../data/memes';
import { CAST, FLICKS, POKEMON, POP, type Shelf } from '../data/pop';
import { ANATOMY, type Care, HEALTH, type Part } from '../data/body';
import { CREATURES, type Era, MYTHS, type Tradition } from '../data/lore';
import { GAPS, ODD, PHRASES } from '../data/quiz';
import { DISHES, type Dish, LARDER } from '../data/recipes';
import { ELEMENTS, type Field, GROUPS, LAB } from '../data/science';
import { type Ask, type Makers, type Rng, type SeriesSecret, askAll, cap, fresh, hash, lastTwo, list, outOfFour, outOfTwo, scoreSeries, shipped, unused } from '../kit';

const four = { score: (s: SeriesSecret, answer: unknown) => scoreSeries(s, answer, outOfFour), hint: lastTwo };
const SHELVES: Shelf[] = ['Books', 'Games', 'Films'];
const ONE: Record<Shelf, string> = { Books: 'Book', Games: 'Game', Films: 'Film' };

// ── On This Day ──
/** Each date's events; `v`: readers of the event's article lately, in thousands (rank-history.mjs). */
const PAST = HISTORY as Record<string, { y: number; t: string; v?: number }[]>;
/** Each date's births: name, year, what they're known for, how many people follow their article. */
const BORN = BIRTHS as unknown as Record<string, [string, number, string, number][]>;
/** Wars, courts and politics: fine in a history book, heavy for a morning puzzle. */
const HEAVY = /\bwars?\b|battle|\barm(y|ies)\b|forces|rebel|\bcoup\b|protest|convict|guilty|sentenc|overthr|invad|bombard|siege|revolt|troops|nationalist|elector|impeach|surrender|defeated .*(kingdom|empire|fleet)|conversion|separatist|militar|persecut|arrest|prison|depos|exile|occup/i;
const GRIM = /\bgang\b|cult leader|executed|murder|killer|nazi|\bSS\b|dictator|terroris|criminal|mobster|gangster|drug lord|porn|rapist|convict|assassin|politician|general|admiral|propagand/i;
/** The date the puzzles are being made for. */
let today = '2026-01-01';
export const setDay = (d: string) => (today = d);
const people = (date: string) => (BORN[date] ?? []).filter((p) => !GRIM.test(p[2]) && p[2].length <= 70);

function dateQuestions(r: Rng): Ask[] {
	const date = today.slice(5), now = Number(today.slice(0, 4));
	const all = PAST[date] ?? [], light = all.filter((e) => !HEAVY.test(e.t));
	const events = [...(light.length >= 4 ? light : all)].sort((a, b) => (b.v ?? 0) - (a.v ?? 0)).slice(0, 7);
	const born = people(date);
	const key = `${today}`;
	/** Wrong years far enough away to rule out with a little thought. */
	const years = (y: number) => {
		const gap = Math.max(6, Math.round((now - y) * 0.14));
		const at = r.int(0, 3);
		const set = [0, 1, 2, 3].map((k) => y + (k - at) * gap + (k === at ? 0 : r.int(-Math.floor(gap / 4), Math.floor(gap / 4))));
		// (Nothing in the future: shift the set back a place.)
		return set.some((v) => v > now) ? [y, y - gap, y - 2 * gap - r.int(0, 3), y - 3 * gap + r.int(0, 2)] : set;
	};
	const out: Record<'year' | 'first' | 'century' | 'who' | 'cake', Ask[]> = { year: [], first: [], century: [], who: [], cake: [] };
	for (const e of r.shuffle(events)) {
		if (e.y < 1800) {
			const c = Math.floor(e.y / 100) * 100, at = r.int(0, 3), set = [0, 1, 2, 3].map((k) => c + (k - at) * 100).filter((v) => v >= 0 && v <= now);
			if (set.length === 4) out.century.push({ q: e.t, right: `${c}s`, wrong: [], fixed: set.map((v) => `${v}s`), key, info: `${e.y}`, show: { tag: 'Which century?' } });
		} else {
			const set = years(e.y).sort((a, b) => a - b).map(String);
			out.year.push({ q: e.t, right: String(e.y), wrong: [], fixed: set, key, show: { tag: 'Which year?' } });
		}
	}
	const brief = events.filter((e) => e.t.length <= 120);
	for (let t = 0; t < 30 && brief.length > 1 && !out.first.length; t++) {
		const [a, b] = r.sample(brief, 2);
		if (Math.abs(a.y - b.y) < 15) continue;
		const [early, late] = a.y < b.y ? [a, b] : [b, a];
		out.first.push({ q: 'Which came first?', right: early.t, wrong: [late.t], key, info: `${early.y} v ${late.y}`, show: { tag: 'On this day', long: true } });
	}
	const others = Object.keys(BORN).filter((d) => d !== date);
	const strangers = (y: number, n: number, not: string[]) => {
		const set: string[] = [];
		for (let t = 0; t < 400 && set.length < n; t++) {
			const p = people(r.pick(others)).slice(0, 4);
			const x = p.length ? r.pick(p) : null;
			if (x && Math.abs(x[1] - y) <= 45 && !set.includes(x[0]) && !not.includes(x[0])) set.push(x[0]);
		}
		return set;
	};
	for (const p of r.shuffle(born.slice(0, 5))) {
		const wrong = strangers(p[1], 3, born.map((x) => x[0]));
		if (wrong.length < 3) continue;
		if (out.who.length < 2) out.who.push({ q: `Born on this day in ${p[1]}: ${p[2]}.`, right: p[0], wrong, key, show: { tag: 'Who is it?' } });
		else if (!out.cake.length) out.cake.push({ q: 'Whose birthday is it today?', right: p[0], wrong, key, info: `Born ${p[1]}`, show: { tag: 'On this day' } });
	}
	// One of each kind first, then more years and birthdays until there are six.
	const kinds = r.shuffle([out.year, out.who, out.first, out.cake, out.century]);
	const pick = kinds.flatMap((k) => k.splice(0, 1));
	const rest = r.shuffle([...out.year, ...out.who, ...out.century]);
	return r.shuffle([...pick, ...rest].slice(0, 6));
}

// ── Logos ──
interface Logo { id: string; name: string; kind: string }
const logos = LOGOS as Logo[];
export const logoIds = new Set(logos.map((l) => l.id));

/** Wrong answers of the same sort first, so it can't be guessed from the sort. */
const decoys = <T extends { name: string; kind: string }>(r: Rng, right: T, all: readonly T[], n = 3) => {
	const same = r.shuffle(all.filter((x) => x.kind === right.kind && x.name !== right.name)), rest = r.shuffle(all.filter((x) => x.kind !== right.kind));
	return [...same, ...rest].slice(0, n).map((x) => x.name);
};

/** What each part of the body quizzes is called on its questions. */
const PARTS: Record<Part, string> = { Frame: 'Bones and muscles', Organs: 'Organs', Nerves: 'Brain and senses' };
const CARES: Record<Care, string> = { Illness: 'Illness', Medicine: 'Medicine', Living: 'Healthy living' };

export const quiz: Makers = {
	lab: {
		make(r, used) {
			const asks = r.shuffle(Object.keys(LAB) as Field[]).map((f): Ask => {
				const [q, right, ...wrong] = fresh(r, bank(`lab:${f}`, LAB[f]), (x) => hash(x[0]), used);
				return { q, right, wrong, key: hash(q), show: { tag: f } };
			});
			return askAll(r, asks);
		},
		...four
	},
	myths: {
		make(r, used) {
			// One of each, then two from the rest of the world.
			const asks = (Object.keys(MYTHS) as Tradition[]).flatMap((t) => unused(r, bank(`myth:${t}`, MYTHS[t]), (x) => hash(x[0]), used, t === 'World' ? 2 : 1).map(([q, right, ...wrong]): Ask => ({ q, right, wrong, key: hash(q), show: { tag: t === 'World' ? 'Around the world' : t } })));
			return askAll(r, r.shuffle(asks));
		},
		...four
	},
	creatures: {
		make(r, used) {
			const asks = (Object.keys(CREATURES) as Era[]).flatMap((e) => unused(r, bank(`animal:${e}`, CREATURES[e]), (x) => hash(x[0]), used, 3).map(([q, right, ...wrong]): Ask => ({ q, right, wrong, key: hash(q), show: { tag: e === 'Living' ? 'Today' : 'Long ago' } })));
			return askAll(r, r.shuffle(asks));
		},
		...four
	},
	anatomy: {
		make(r, used) {
			const asks = (Object.keys(ANATOMY) as Part[]).flatMap((k) => unused(r, bank(`body:${k}`, ANATOMY[k]), (x) => hash(x[0]), used, 2).map(([q, right, ...wrong]): Ask => ({ q, right, wrong, key: hash(q), show: { tag: PARTS[k] } })));
			return askAll(r, r.shuffle(asks));
		},
		...four
	},
	health: {
		make(r, used) {
			const asks = (Object.keys(HEALTH) as Care[]).flatMap((k) => unused(r, bank(`health:${k}`, HEALTH[k]), (x) => hash(x[0]), used, 2).map(([q, right, ...wrong]): Ask => ({ q, right, wrong, key: hash(q), show: { tag: CARES[k] } })));
			return askAll(r, r.shuffle(asks));
		},
		...four
	},
	cooking: {
		make(r, used) {
			const some = unused(r, bank('dishes', DISHES), (d) => hash(d[0]), used, 3).map(([name, emoji, from, has, not]: Dish) => {
				const right = r.sample(has.split(', '), 6), shelf = r.shuffle([...right, ...r.sample(not.split(', '), 12 - right.length)]);
				return { item: { q: name, emoji, from, pick: right.length, shelf: shelf.map((x) => [cap(x), LARDER[x] ?? '🥣']) }, right: shelf.flatMap((x, i) => (right.includes(x) ? [i] : [])) };
			});
			return { key: some.map((x) => hash(x.item.q)).join('+'), pub: { items: some.map((x) => x.item) }, secret: { right: some.map((x) => x.right) } };
		},
		score(s: { right: number[][] }, answer) {
			const got = list(answer, 3);
			// They pick as many as go in, so half right is what guessing gets.
			const marks = s.right.map((right, i) => ({ hits: new Set(list(got[i], right.length).filter((k) => right.includes(k as number))).size, of: right.length }));
			const all = marks.reduce((a, m) => a + m.of, 0), hits = marks.reduce((a, m) => a + m.hits, 0);
			return { base: Math.round(100 * Math.max(0, (hits / all - 0.4) / 0.6)), you: `${hits} of ${all} ingredients`, best: `All ${all}`, reveal: { right: s.right } };
		},
		hint: (s: { right: number[][] }, p: { items: { q: string; shelf: [string, string][] }[] }) => `In the last one, ${p.items[2].q}: ${s.right[2].slice(0, 3).map((k) => p.items[2].shelf[k][0].toLowerCase()).join(', ')}.`
	},
	symbols: {
		make(r, used) {
			const asks = unused(r, ELEMENTS, (x) => x[0], used, 8).map(([sym, name], i): Ask => {
				const alike = r.shuffle(ELEMENTS.filter((x) => x[0] !== sym)).sort((a, b) => Number(b[1][0] === name[0] || b[0][0] === sym[0]) - Number(a[1][0] === name[0] || a[0][0] === sym[0])).slice(0, 5);
				const wrong = r.sample(alike, 3);
				return i % 2 ? { q: `Which is ${name}?`, right: sym, wrong: wrong.map((x) => x[0]), key: sym, show: { name } } : { right: name, wrong: wrong.map((x) => x[1]), key: sym, show: { big: sym } };
			});
			return askAll(r, asks, { q: 'Which element is this?' });
		},
		...four
	},
	sorting: {
		make(r, used) {
			const g = fresh(r, bank('groups', GROUPS), (x) => hash(x.q), used);
			const each = g.items.map((list) => r.shuffle(list.split(', ')));
			// A fair share from each group, then whatever makes eight.
			const some = each.flatMap((list, k) => list.slice(0, 2).map((name) => ({ name, k }))), more = r.shuffle(each.flatMap((list, k) => list.slice(2).map((name) => ({ name, k }))));
			const items = r.shuffle([...some, ...more].slice(0, 8));
			return { ...askAll(r, items.map((x) => ({ right: g.bins[x.k], wrong: [], fixed: g.bins, key: '', show: { big: x.name } })), { q: g.q, field: g.field }), key: hash(g.q) };
		},
		score: (s: SeriesSecret, answer, { pub }) => scoreSeries(s, answer, (pub as { items: { options: string[] }[] }).items[0].options.length === 2 ? outOfTwo : (n, of) => Math.round(100 * Math.max(0, (n / of - 0.15) / 0.85) ** 1.2)),
		hint: lastTwo
	},
	popquiz: {
		make(r, used) {
			// Two from each shelf; now and then one of the games is Pokémon.
			const poke = r.chance(0.4) ? unused(r, POKEMON, (x) => hash(x[0]), used, 1) : [];
			const asks = SHELVES.flatMap((s) => [...(s === 'Games' ? poke : []), ...unused(r, bank(`pop:${s}`, POP[s]), (x) => hash(x[0]), used, s === 'Games' ? 2 - poke.length : 2)].map(([q, right, ...wrong]): Ask => ({ q, right, wrong, key: hash(q), show: { tag: s } })));
			return askAll(r, r.shuffle(asks));
		},
		...four
	},
	flicks: {
		make(r, used) {
			const all = (Object.keys(FLICKS) as (keyof typeof FLICKS)[]).flatMap((kind) => bank(`flicks:${kind}`, FLICKS[kind]).map(([em, name]) => ({ em, name, kind })));
			const asks = unused(r, all, (x) => hash(x.name), used, 5).map((x): Ask => ({ right: x.name, wrong: decoys(r, x, all), key: hash(x.name), show: { emoji: x.em, tag: x.kind[0].toUpperCase() + x.kind.slice(1) } }));
			return askAll(r, asks, { q: 'What’s the title?' });
		},
		...four
	},
	whoseworld: {
		make(r, used) {
			const asks = SHELVES.flatMap((s) => unused(r, bank(`cast:${s}`, CAST[s]), (x) => hash(x[0]), used, 2).map(([who, right]): Ask => ({ q: who, right, wrong: r.sample([...new Set(bank(`cast:${s}`, CAST[s]).map((x) => x[1]))].filter((t) => t !== right), 3), key: hash(who), show: { tag: ONE[s] } })));
			return askAll(r, r.shuffle(asks), { q: 'Where do you know them from?' });
		},
		...four
	},
	onthisday: {
		ready: () => (PAST[today.slice(5)] ?? []).length >= 3,
		make(r) {
			const asks = dateQuestions(r);
			return { ...askAll(r, asks, { credit: 'Events and birthdays from Wikipedia, CC BY-SA' }), key: today };
		},
		...four
	},
	oddword: {
		make(r, used) {
			const asks = unused(r, bank('odd', ODD), (x) => hash(x[0]), used, 6).map(([right, wrong, info]): Ask => ({ right, wrong, info, key: hash(right) }));
			return askAll(r, asks, { q: 'Which is the odd one out?' });
		},
		...four
	},
	translate: {
		make(r, used) {
			const asks = r.sample(Object.keys(PHRASES), 6).map((lang): Ask => {
				const [word, right, ...wrong] = fresh(r, [...PHRASES[lang], ...extra<[string, string, string, string, string, string]>('phrases').filter((x) => x[0] === lang).map(([, ...x]) => x)], (x) => hash(lang + x[0]), used);
				return { right, wrong, key: hash(lang + word), show: { big: word, tag: lang } };
			});
			return askAll(r, asks, { q: 'What does it mean?' });
		},
		...four
	},
	fillin: {
		make(r, used) {
			const asks = unused(r, bank('gaps', GAPS), (x) => hash(x[0]), used, 6).map(([q, right, ...wrong]): Ask => ({ q, right, wrong, key: hash(q) }));
			return askAll(r, asks);
		},
		...four
	},
	logo: {
		ready: () => logos.length >= 20 && shipped('pics'),
		make(r, used) {
			const asks = unused(r, logos, (x) => x.id, used, 6).map((l): Ask => ({ right: l.name, wrong: decoys(r, l, logos), key: l.id, show: { pic: l.id } }));
			return askAll(r, asks, { q: 'Whose logo is it?', credit: 'Logos belong to their owners, and are shown only to be named.' });
		},
		...four
	},
	meme: {
		make(r, used) {
			const asks = unused(r, MEMES, (x) => hash(x.name), used, 5).map((m): Ask => ({ right: m.name, wrong: r.sample(MEMES.map((x) => x.name).filter((n) => n !== m.name), 3), key: hash(m.name), show: { scene: m.scene } }));
			return askAll(r, asks, { q: 'Which meme is this?' });
		},
		...four
	}
};
