// Checks Brainstack's puzzles: every kind can be made, nothing scores for no answer or nonsense,
// the right answer scores 100, hints work, and a few hundred days of lineups keep to the rules.
//   npx tsx scripts/brainstack/check.ts [puzzles of each kind]
import { ROUNDS, type RoundId, info } from '../../src/lib/games/brainstack/types';
import { fits, maker, lineup, practiceIds, practiceRound } from '../../src/lib/server/brainstack/day';
import { answers, match, nearly, plain, rng } from '../../src/lib/server/brainstack/kit';
import { isWord } from '../../src/lib/server/brainstack/rounds/words';
import { logoIds, setDay } from '../../src/lib/server/brainstack/rounds/quiz';
import { clipIds } from '../../src/lib/server/brainstack/rounds/sound';
import { sketchExample } from '../../src/lib/games/brainstack/sketch';
import { ODD, TUNES, GAPS, PHRASES } from '../../src/lib/server/brainstack/data/quiz';
import { MEMES } from '../../src/lib/server/brainstack/data/memes';
import { CAST, FLICKS, POKEMON, POP } from '../../src/lib/server/brainstack/data/pop';
import { GROUPS, LAB } from '../../src/lib/server/brainstack/data/science';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { grim, problem } from '../../src/lib/server/brainstack/brain';

// (A database of its own, so the real one isn't touched.)
process.env.DATABASE_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-check-')), 'check.db');
import { CROWD_MORE } from '../../src/lib/server/brainstack/data/crowd-more';
import { rulingOf } from '../../src/lib/server/brainstack/judge';
import { CROWD } from '../../src/lib/server/brainstack/data/knowledge';
import CAPTCHA from '../../src/lib/server/brainstack/data/captcha.json';
import { ANATOMY, HEALTH } from '../../src/lib/server/brainstack/data/body';
import { CREATURES, MYTHS } from '../../src/lib/server/brainstack/data/lore';
import { DISHES, LARDER } from '../../src/lib/server/brainstack/data/recipes';
import { marks } from '../../src/lib/server/brainstack/rounds/words';
import { hopper, walk } from '../../src/lib/games/brainstack/border';
import { borderHops, checkPlaces, mapName as key } from '../../src/lib/server/brainstack/rounds/places';

const N = Number(process.argv[2] ?? 30);
const none = { total: 0, count: () => 0 };
/* eslint-disable @typescript-eslint/no-explicit-any */
const solve: Partial<Record<RoundId, (s: any, p: any) => unknown>> = {
	rarepick: (s) => s.a.at(-1).name, rareletter: (s) => s.a.at(-1).name, crowdmind: (s) => s.a[0].name, closest: (s) => s.map((x: any) => x.a), sortit: (s) => s.order, higher: (s) => s.right, emojihits: (s) => s.a[0].name, chartyear: (s) => s.map((x: any) => x.y), whosang: (s) => s.right, facts: (s) => s.right,
	sudoku: (s) => s.full, picture: (s) => s.g, whoowns: (s) => s.right, switchboard: (s) => Array.from({ length: 16 }, (_, i) => i).filter((i) => s.best & (1 << i)), gems: (s) => s.path, bestmove: (s) => Object.entries(s.moves).sort((a: any, b: any) => b[1] - a[1])[0][0], matein2: (s) => [s.first, s.tree[s.first].mates[0]], knight: (s) => s.way.slice(1), queens: (s) => s.to.length,
	signs: (s) => s.ops, biggest: (s) => s.at, sprint: (s) => s.a, coins: (s) => s.best, algebra: (s) => s.v, longest: (s) => s.best[0], ladder: (s) => s.way.slice(1), linker: (s) => s.w, rareword: (s) => s.best[0], rhyme: (s) => s.best[0],
	flash: (s) => s.on, spot: (s) => s.changed, rotate: (s) => s.right, oddone: (s) => s.right, cubes: (s) => s.total, clash: (s) => s.a, pindrop: (s) => s.map((c: any) => [c.lat, c.lon]), snapshot: (s) => [s.lat, s.lon], compass: (s) => s.deg, border: (s, p) => maker('border').score(s, undefined, { left: 1, crowd: none, pub: p }).best.split(' → ').slice(1),
	gates: (s) => s.lit, hanoi: (s) => s.way, route: (s) => s.best, tolls: (s) => s.way, riddle: (s) => s.a[0].name, draw: (s) => sketchExample(s.word).map((x) => x.split(/[ ,]/).map(Number)),
	tiles: (s) => s.rows, reflex: (s) => s.goes.map((g: any) => (g.red ? null : 230)), snip: (s) => s.cuts.map((cuts: any, l: number) => ({ l, cuts })), maze: (s) => s.way, steady: () => Array(10).fill(50), countup: () => [20, 0],
	echo: (s) => [3, 4, 5, 6, 7, 8].map((n) => s.seq.slice(0, n)), tapback: (s) => s.beats, tuneup: (s) => s.notes, playback: (s) => s.tunes, cooking: (s) => s.right, captcha: (s) => s.steps.map((x: any) => x.word ?? x.on)
};
/** Quick-question rounds all mark the same way. */
const SERIES = (id: RoundId) => info(id).ui === 'series';
setDay('2026-07-04');
let bad = 0;
for (const id of Object.keys(ROUNDS) as RoundId[]) {
	const m = maker(id);
	if (m.ready && !m.ready()) {
		console.log(`${id.padEnd(12)} not ready (no content yet)`);
		continue;
	}
	let slow = 0, size = 0, low = 101, lowKey = '';
	const keys = new Set<string>();
	for (let i = 0; i < N; i++) {
		const t = performance.now();
		const p = m.make(rng(`check${i}${id}`), new Set());
		slow = Math.max(slow, performance.now() - t);
		keys.add(p.key);
		size = Math.max(size, JSON.stringify(p.pub).length);
		const pub = JSON.parse(JSON.stringify(p.pub)), secret = JSON.parse(JSON.stringify(p.secret));
		for (const junk of [undefined, null, 'zzqx', [], {}, [null, null, null], -5, 'a'.repeat(500), [[1e99, 'x']]]) {
			const s = m.score(secret, junk, { left: 1, crowd: none, pub });
			// (For the compass, −5° is a real direction.)
			if (id === 'compass' && junk === -5) continue;
			// (Sixteen of the squares and half the true-or-falses come free.)
			if (!(s.base >= 0 && s.base <= 35) || !Number.isInteger(s.base)) {
				bad++;
				console.log('JUNK SCORES', id, s.base, JSON.stringify(junk)?.slice(0, 30));
			}
		}
		if (m.step) {
			// Played a guess at a time: the right word first time, then after misses, then never.
			const one = m.step(secret, [], secret.w), no = m.step(secret, [], 'zzzzz');
			const tries: unknown[] = [];
			for (const w of ['crane', 'moist', 'bulky', 'wedge', 'fjord', 'empty', 'happy'].filter((x) => x !== secret.w)) {
				const s = m.step(secret, tries, w);
				if ('step' in s) tries.push(s.step);
			}
			const ctx = { left: 1, crowd: none, pub };
			const win = 'step' in one ? m.score(secret, undefined, { ...ctx, steps: [one.step] }).base : -1;
			const lost = m.score(secret, undefined, { ...ctx, steps: tries }).base;
			if (win !== 100 || !('error' in no) || tries.length !== 6 || lost > 35 || !/^[a-z]{5}$/.test(secret.w) || pub.letter !== secret.w[pub.at].toUpperCase() || JSON.stringify(pub).includes(secret.w)) {
				bad++;
				console.log('GUESSES GO WRONG', id, secret.w, win, lost, tries.length);
			}
		}
		if (SERIES(id)) {
			// Every question has its right answer among different options, and nothing else gives it away.
			const items = pub.items as { options: string[]; pic?: string; clip?: string }[];
			const badly = items.findIndex((x, k) => new Set(x.options).size !== x.options.length || !x.options[secret.right[k]] || x.options.length < 2 || (x.pic && !fs.existsSync(`data/brainstack/pics/${x.pic}.jpg`)) || (x.clip && !fs.existsSync(`data/brainstack/sounds/${x.clip}.mp3`)));
			if (badly >= 0 || items.length < 4 || items.length !== secret.right.length) {
				bad++;
				console.log('BAD QUESTION', id, badly, JSON.stringify(items[Math.max(0, badly)]).slice(0, 300));
			}
		}
		const right = solve[id]?.(secret, pub) ?? (SERIES(id) ? secret.right : undefined);
		if (right !== undefined) {
			const s = m.score(secret, right, { left: 1, crowd: none, pub });
			if (s.base < low) {
				low = s.base;
				lowKey = `${p.key} ${s.you} / ${s.best}`;
			}
		}
		const h = m.hint?.(secret, pub);
		if (h !== undefined && /undefined|NaN|null/.test(h)) {
			bad++;
			console.log('BAD HINT', id, h);
		}
	}
	const want = ['rareword', 'rhyme'].includes(id) ? 85 : 100;
	if (low < want) bad++;
	console.log(`${id.padEnd(12)} right=${low > 100 ? 'n/a' : low}${low < want ? ` LOW ${lowKey}` : ''} different=${keys.size}/${N} slowest=${Math.round(slow)}ms sent=${Math.round(size / 102.4) / 10}KB`);
}
for (const [g, w, want] of [['allow', 'llama', '12100'], ['speed', 'erase', '10110'], ['eerie', 'where', '10102'], ['crane', 'crane', '22222'], ['geese', 'these', '00222']]) if (marks(g, w).join('') !== want) {
	bad++;
	console.log('MARKS WRONG', g, w, marks(g, w).join(''), 'not', want);
}
console.log('places', JSON.stringify(checkPlaces()));
// Border Hop: at every stop there's a way on that keeps to a shortest trip, only some of what's offered
// touches, and trying everything comes out well under knowing.
{
	const few: string[] = [];
	let stops = 0, real = 0, offered = 0, guessing = 0, n = 0;
	for (const { from, to, least, map } of borderHops()) {
		const hop = hopper(map, from, to), trip = [from], r = rng(`hop${from}${to}`);
		while (trip.at(-1) !== to) {
			const at = trip.at(-1)!, offer = hop.offer(at, trip), yes = offer.filter((c) => hop.touches(at, c)), best = hop.best(at)[0];
			stops++;
			offered += offer.length;
			real += yes.length;
			if (offer.length !== 6 || new Set(offer).size !== 6 || !offer.includes(best) || yes.length > 3 || offer.some((c) => trip.includes(c))) few.push(`${at} (${from} to ${to}): ${offer.join(', ')}`);
			if (!best) break;
			trip.push(best);
		}
		if (trip.length - 1 !== least) few.push(`${from} to ${to}: ${trip.length - 1} not ${least}`);
		// Someone who knows no borders: taps at random, steps back from dead ends.
		const picks: string[] = [], tried = new Set<string>();
		for (let k = 0; k < 60; k++) {
			const w = walk(picks, from, to, hop.touches), at = w.trip.at(-1)!;
			if (at === to) break;
			const left = hop.offer(at, w.trip).filter((c) => !tried.has(`${at}|${c}`));
			const c = left.length ? r.pick(left) : '';
			if (c) tried.add(`${at}|${c}`);
			picks.push(c);
		}
		const w = walk(picks, from, to, hop.touches);
		n++;
		guessing += maker('border').score({ from: key(from), to: key(to), way: trip.map(key) }, picks, { left: 1, crowd: none, pub: {} }).base;
		if (w.trip.length < 1) few.push('lost');
	}
	console.log(`border hop: ${n} trips, ${(offered / stops).toFixed(1)} to pick from, ${(real / stops).toFixed(1)} of them touch, tapping at random gets ${Math.round(guessing / n)}`);
	const [a] = borderHops(), hop = hopper(a.map, a.from, a.to), way = [a.from];
	while (way.at(-1) !== a.to) way.push(hop.best(way.at(-1)!)[0]);
	const secret = { from: key(a.from), to: key(a.to), way: way.map(key) }, mark = (x: string[]) => maker('border').score(secret, x, { left: 1, crowd: none, pub: {} }).base;
	const miss = hop.offer(a.from, way.slice(0, 1)).find((c) => !hop.touches(a.from, c))!;
	const got = [mark(way.slice(1)), mark([miss, ...way.slice(1)]), mark([way[1], '', ...way.slice(1)]), mark(way.slice(1, -1))];
	if (few.length || got[0] !== 100 || got[1] !== 90 || got[2] !== 100 || got[3] < 20 || got[3] > 40 || guessing / n > 60) {
		bad++;
		console.log('BORDER HOP GOES WRONG', got, few.length, few.slice(0, 5));
	}
}
// The lists themselves: nothing asked twice, and no right answer among the wrong ones.
const twice = (name: string, a: string[]) => {
	const d = a.filter((x, i) => a.indexOf(x) !== i);
	if (d.length) {
		bad++;
		console.log('TWICE IN', name, d.join(' | '));
	}
};
const clean = (name: string, rows: string[][]) => {
	for (const r of rows) if (new Set(r.map((x) => x.toLowerCase())).size !== r.length) {
		bad++;
		console.log('SAME OPTION TWICE IN', name, r.join(' | '));
	}
};
twice('tunes', TUNES.map((t) => t.name));
twice('memes', MEMES.map((t) => t.name));
twice('odd ones', ODD.map((t) => t[0]));
twice('gaps', GAPS.map((t) => t[0]));
clean('odd ones', ODD.map(([a, b]) => [a, ...b]));
clean('gaps', GAPS.map((g) => g.slice(1)));
for (const [l, p] of Object.entries(PHRASES)) clean(l, p.map((x) => x.slice(1)));
for (const [l, p] of [...Object.entries(POP), ['Pokémon', POKEMON] as const, ...Object.entries(LAB)]) {
	clean(l, p.map((x) => x.slice(1)));
	twice(l, p.map((x) => x[0]));
}
for (const [k, l] of [...Object.entries(FLICKS), ...Object.entries(CAST)]) twice(k, l.map((x) => x.join()));
for (const g of GROUPS) {
	twice(g.q, g.items.flatMap((x) => x.split(', ')));
	if (g.items.length !== g.bins.length || g.items.some((x) => x.split(', ').length < 4)) {
		bad++;
		console.log('UNEVEN GROUPS', g.q);
	}
}
console.log(`${logoIds.size} logos, ${clipIds.size} sounds, ${MEMES.length} memes, ${TUNES.length} tunes`);
const recent: RoundId[][] = [];
const seen = new Map<string, number>();
const t0 = performance.now();
for (let d = 0; d < 400; d++) {
	const l = lineup(`day${d}`, recent);
	const fam = new Map<string, number>();
	for (const id of l) {
		fam.set(info(id).family, (fam.get(info(id).family) ?? 0) + 1);
		seen.set(id, (seen.get(id) ?? 0) + 1);
	}
	const crowd = l.slice(0, 5).filter((x) => info(x).crowd).length, chess = l.filter((x) => info(x).chess).length;
	const back = l.find((x) => recent.slice(0, info(x).crowd || info(x).capstone ? 3 : 4).flat().includes(x));
	const place = l.filter((x) => info(x).place).length, heard = l.filter((x) => info(x).family === 'sound').length;
	if (l.length !== 6 || fam.size < 4 || Math.max(...fam.values()) > 2 || crowd !== 1 || chess > 1 || place > 1 || heard > 1 || !fits(l) || back || !info(l[5]).capstone) {
		bad++;
		console.log('LINEUP BREAKS A RULE', d, l.join(), back ?? '');
	}
	recent.unshift(l);
	recent.length = Math.min(recent.length, 6);
}
console.log('400 lineups in', Math.round(performance.now() - t0), 'ms; times each came up:', [...seen].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', '));
// Recipes: every ingredient has a picture, and nothing is both in and out. Myths and animals: like the other quizzes.
for (const [name, , , has, not] of DISHES) {
	const a = has.split(', '), b = not.split(', '), lost = [...a, ...b].filter((x) => !(x in LARDER));
	if (lost.length || a.length < 4 || a.length + b.length < 12 || new Set([...a, ...b]).size !== a.length + b.length) {
		bad++;
		console.log('BAD RECIPE', name, lost.join(', '), a.length, b.length);
	}
}
twice('dishes', DISHES.map((d) => d[0]));
for (const [l, p] of [...Object.entries(MYTHS), ...Object.entries(CREATURES), ...Object.entries(ANATOMY), ...Object.entries(HEALTH)]) {
	clean(l, p.map((x) => x.slice(1)));
	twice(l, p.map((x) => x[0]));
}
// Captcha's photos are all here, credited, and enough of each kind.
{
	const photos = CAPTCHA as { id: string; kind: string; by: string; lic: string; page: string }[], per = new Map<string, number>();
	for (const x of photos) per.set(x.kind, (per.get(x.kind) ?? 0) + 1);
	const lost = photos.filter((x) => !x.by || !x.lic || !x.page || !fs.existsSync(`data/brainstack/pics/${x.id}.jpg`));
	if (lost.length || [...per.values()].some((n) => n < 5)) {
		bad++;
		console.log('BAD PHOTOS', lost.length, [...per].map((x) => x.join(' ')).join(', '));
	}
}
// Crowd Mind: every question of ours has plenty more answers that count, and they do.
{
	const lost = CROWD.filter(([q]) => (CROWD_MORE[q]?.split(', ').length ?? 0) < 30).map((x) => x[0]), stray = Object.keys(CROWD_MORE).filter((q) => !CROWD.some((x) => x[0] === q));
	const low: string[] = [];
	for (const [q, list] of CROWD) for (const x of (CROWD_MORE[q] ?? '').split(/, |\//)) {
		const r = { id: 'crowdmind', secret: { q, a: answers(list) } }, s = maker('crowdmind').score(r.secret, x, { left: 1, crowd: none, pub: {}, ruling: rulingOf(r, x) });
		if (s.base < 25) low.push(`${x} (${s.base}) for ${q}`);
	}
	if (lost.length || stray.length || low.length) {
		bad++;
		console.log('CROWD ANSWERS', lost, stray, low.slice(0, 12), low.length);
	}
}
// Rare Pick's worked-out prompts: plenty of them, and each list is what it says.
{
	const { twists } = await import('../../src/lib/server/brainstack/write'), all = twists(), get = (q: string) => all.find((x) => x[0] === q)?.[1];
	const two = get('Name a US state with two words in its name');
	if (all.length < 100 || new Set(all.map((x) => x[0])).size !== all.length || two?.split(', ').sort().join() !== 'new hampshire,new jersey,new mexico,new york,north carolina,north dakota,rhode island,south carolina,south dakota,west virginia') {
		bad++;
		console.log('BAD TWISTS', all.length, two);
	}
}
// Misspellings: put right, asked about, or left alone.
{
	const africa = answers('egypt, niger, nigeria, mozambique, zimbabwe, kenya, cameroon'), song = answers('bohemian rhapsody'), riddle = answers('shadow');
	const cases: [string, ReturnType<typeof answers>, string][] = [['Zimbabwi', africa, '=zimbabwe'], ['cameron', africa, '=cameroon'], ['zimbawbway', africa, '?zimbabwe'], ['mozambeek', africa, '?mozambique'], ['nigera', africa, '?niger/nigeria'], ['japan', africa, ''], ['bohemian rapsidey', song, '?bohemian rhapsody'], ['another one bites the dust', song, ''], ['shaddoe', riddle, '?shadow'], ['shade', riddle, 'word'], ['window', riddle, 'word']];
	for (const [typed, list, want] of cases) {
		const m = match(typed, list), got = m >= 0 ? `=${list[m].name}` : isWord(plain(typed)) ? 'word' : nearly(typed, list).length ? `?${nearly(typed, list).map((k) => list[k].name).join('/')}` : '';
		if (got !== want && !(want === '' && got === 'word')) {
			bad++;
			console.log('SPELLING', typed, 'gave', got || 'nothing', 'not', want || 'nothing');
		}
	}
}
// Key Dash: more keys, quicker and cleaner each score more, and hitting everything doesn't pay.
{
	const m = maker('tiles'), { pub, secret } = m.make(rng('keydash'), new Set()) as any, rows = secret.rows as number[];
	/** So many right keys, this far apart, with a miss before every nth. */
	const go = (n: number, gap: number, miss = 0) => rows.slice(0, n).flatMap((k, i) => [...(miss && i % miss === miss - 1 ? [[(k + 1) % 4, i * gap - 90]] : []), [k, i * gap]]);
	const of = (a: unknown) => m.score(secret, a, { left: 0, crowd: none, pub }).base;
	const mash = Array.from({ length: 300 }, (_, i) => [i % 4, i * 80]);
	const t = { best: of(go(80, 300)), good: of(go(55, 430)), fewer: of(go(35, 430)), slower: of(go(55, 800)), sloppy: of(go(55, 430, 4)), beginner: of(go(25, 800, 6)), one: of(go(1, 300)), mash: of(mash), bare: of(rows.slice(0, 55)) };
	console.log('Key Dash:', JSON.stringify(t));
	const parts = (m.score(secret, go(55, 430, 9), { left: 0, crowd: none, pub }) as any);
	if (t.best !== 100 || t.good < 70 || t.good > 88 || t.fewer >= t.good || t.slower >= t.good || t.sloppy >= t.good || t.beginner < 20 || t.beginner > 50 || t.one > 5 || t.mash > 15 || Math.abs(t.bare - t.good) > 15 || parts.reveal.parts.reduce((a: number, x: any) => a + x.got, 0) !== parts.base) {
		bad++;
		console.log('KEY DASH SCORES WRONG', t, parts);
	}
}
// This Week publishes without anyone reading it first: its checks have to catch each kind of mistake.
{
	const src = 'The comet survey names the newly found moon of Uranus Puck II after a public vote.', notes = `* ${src}\n* Something else happened.`;
	const q = { q: 'Which planet has a newly found moon called Puck II?', options: ['Saturn', 'Uranus', 'Neptune', 'Jupiter'], right: 1, source: src };
	const cases: [string, object, boolean][] = [
		['a sound question', {}, true],
		['a made-up sentence', { source: 'Scientists say the moon is in fact made of cheese, and always was.' }, false],
		['an answer its sentence doesn’t hold', { right: 0 }, false],
		['two answers in the sentence', { options: ['Saturn', 'Uranus', 'moon', 'Jupiter'] }, false],
		['an answer in the question', { q: 'Which planet, Uranus or not, has a moon called Puck II?' }, false],
		['three options', { options: ['Saturn', 'Uranus', 'Neptune'] }, false],
		['the same option twice', { options: ['Saturn', 'Uranus', 'saturn', 'Jupiter'] }, false],
		['no right answer', { right: 7 }, false],
		['grim news', { q: 'Which planet has a moon named after people killed this week?' }, false],
		['nothing at all', { q: null, options: null }, false]
	];
	for (const [what, change, ok] of cases) if ((problem({ ...q, ...change } as any, notes) === null) !== ok) {
		bad++;
		console.log('NEWS CHECK WRONG ABOUT', what, problem({ ...q, ...change } as any, notes));
	}
	// The health quizzes may speak of heart attacks and flu shots; nothing else may, and nobody dies in either.
	if (grim('a heart attack', true) || grim('an injured knee', true) || !grim('a heart attack') || !grim('people killed in an attack', true)) {
		bad++;
		console.log('THE GRIM WORDS ARE WRONG');
	}
}
// Practice: a puzzle of every kind that's still played, each one solvable, and none of them in a stack.
{
	const kinds = (Object.keys(ROUNDS) as RoundId[]).filter((id) => !info(id).retired), missing = kinds.filter((id) => !practiceIds.includes(id));
	if (missing.length || practiceIds.length !== kinds.length) {
		bad++;
		console.log('NOT IN PRACTICE (run make-practice.ts)', missing);
	}
	for (const id of practiceIds) {
		const m = maker(id), { pub, secret } = practiceRound(id) as any, ctx = { left: 0.5, crowd: none, pub };
		const right = solve[id]?.(secret, pub) ?? (SERIES(id) ? secret.right : undefined);
		const best = m.step ? m.score(secret, undefined, { ...ctx, steps: [(m.step(secret, [], secret.w) as any).step] }).base : right === undefined ? -1 : m.score(secret, right, ctx).base;
		const none0 = m.score(secret, null, ctx).base, files = [pub.pic, ...(Array.isArray(pub.items) ? pub.items.flatMap((x: any) => [x.pic, x.clip && `!${x.clip}`]) : []), ...(Array.isArray(pub.steps) ? pub.steps.flatMap((s: any) => s.pics ?? []) : [])].filter(Boolean) as string[];
		const gone = files.filter((f) => !fs.existsSync(f[0] === '!' ? `data/brainstack/sounds/${f.slice(1)}.mp3` : `data/brainstack/pics/${f}.jpg`));
		// (Four kinds have no answer worked out here to try; and counting up at a steady pace isn't the best there is.)
		if ((right !== undefined || m.step ? best < 80 : false) || none0 > 35 || gone.length) {
			bad++;
			console.log('PRACTICE PUZZLE WRONG', id, 'solved', best, 'blank', none0, 'missing', gone);
		}
	}
	console.log(`practice: ${practiceIds.length} kinds`);
}
console.log(bad ? `${bad} PROBLEMS` : 'ALL GOOD');
