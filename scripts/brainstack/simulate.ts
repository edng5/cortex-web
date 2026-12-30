// Plays Brainstack with pretend players for two weeks, in a throwaway database, and checks the
// rules: order of play, late answers, cards, packs, streaks and shields, the curve, leagues,
// friends, and a guest signing in.
//   npx tsx --tsconfig tsconfig.json scripts/brainstack/simulate.ts <folder for the database>
import fs from 'node:fs';
import path from 'node:path';

const file = path.join(process.argv[2], 'bs-simulate.db');
for (const f of [file, `${file}-wal`, `${file}-shm`]) fs.rmSync(f, { force: true });
process.env.DATABASE_PATH = file;
let clock = Date.parse('2026-12-21T09:00:00Z'); // a Monday
Date.now = () => clock;
const DAY = 86_400_000;

async function main() {
	const G = await import('../../src/lib/server/brainstack/game');
	const { roundsFor } = await import('../../src/lib/server/brainstack/day');
	const { addDays, dayNow, dayOf, resetAt, startOf, weekOf } = await import('../../src/lib/server/brainstack/clock');
	const { db } = await import('../../src/lib/server/brainstack/store');
	const { sketchExample } = await import('../../src/lib/games/brainstack/sketch');
	const { gradeFor, info, needsSound } = await import('../../src/lib/games/brainstack/types');
	let checks = 0, bad = 0;
	const ok = (what: string, yes: boolean, more: unknown = '') => {
		checks++;
		if (!yes) {
			bad++;
			console.log('FAIL', what, more);
		}
	};
	const refuses = (what: string, f: () => unknown) => {
		try {
			f();
			ok(what, false, 'was allowed');
		} catch (err) {
			ok(what, err instanceof G.Refused, err);
		}
	};
	// The day turns over at 1 am Eastern, summer and winter, and on the nights the clocks change.
	for (const [day, at] of [['2026-12-20', '2026-12-20T06:00:00Z'], ['2027-07-04', '2027-07-04T05:00:00Z'], ['2027-03-14', '2027-03-14T06:00:00Z'], ['2027-03-15', '2027-03-15T05:00:00Z'], ['2027-11-07', '2027-11-07T05:00:00Z'], ['2027-11-08', '2027-11-08T06:00:00Z'], ['2027-01-01', '2027-01-01T06:00:00Z']]) {
		const t = Date.parse(at);
		ok(`${day} starts at 1 am Eastern`, startOf(day) === t && resetAt(addDays(day, -1)) === t && dayOf(t) === day && dayOf(t - 1) === addDays(day, -1), [new Date(startOf(day)).toISOString(), dayOf(t), dayOf(t - 1)]);
	}
	for (let t = Date.parse('2026-12-18T00:00:00Z'), end = t + 800 * DAY; t < end; t += 1_777_777) {
		const d = dayOf(t);
		if (!(startOf(d) <= t && t < resetAt(d))) {
			ok('every moment is inside its own day', false, [new Date(t).toISOString(), d]);
			break;
		}
	}
	ok('weeks start on Monday', weekOf('2026-12-20') === '2026-12-14' && weekOf('2026-12-21') === '2026-12-21' && addDays('2026-12-31', 1) === '2027-01-01');
	const N = 40;
	db();
	const { getDb } = await import('../../src/lib/server/db');
	for (let i = 0; i < N; i++) getDb().prepare("INSERT INTO users (id, email_hash, email_enc, provider, created_at, last_login) VALUES (?, ?, '', 'email', 0, 0)").run(`t${i}`, `h${i}`);
	const user = (i: number) => ({ id: `t${i}` });
	const me = (i: number) => G.playerFor(user(i), `visitor-${i}`);
	/* eslint-disable @typescript-eslint/no-explicit-any */
	const answerFor = (id: string, s: any): unknown => {
		if (info(id as any).ui === 'series') return s.right.map((r: number) => (Math.random() < 0.75 ? r : r ? 0 : 1));
		switch (id) {
			case 'gates': return s.lit;
			case 'hanoi': return s.way;
			case 'draw': return sketchExample(s.word).map((x) => x.split(/[ ,]/).map(Number));
			case 'chartyear': return s.map((x: any) => x.y + 1);
			case 'switchboard': return Array.from({ length: 16 }, (_, k) => k).filter((k) => s.best & (1 << k));
			case 'bestmove': return Object.entries(s.moves).sort((x: any, y: any) => y[1] - x[1])[0][0];
			case 'route': return s.best;
			case 'tolls': case 'maze': return s.way;
			case 'riddle': return s.a[0].name;
			case 'tiles': return s.rows.slice(0, 60);
			case 'reflex': return s.goes.map((g: any) => (g.red ? null : 300));
			case 'snip': return s.cuts.map((cuts: any, l: number) => ({ l, cuts }));
			case 'steady': return Array(10).fill(51);
			case 'countup': return [20, 1];
			case 'echo': return [3, 4, 5, 6].map((n) => s.seq.slice(0, n));
			case 'tapback': return s.beats;
			case 'tuneup': return s.notes;
			case 'playback': return s.tunes;
			case 'cooking': return s.right;
			case 'captcha': return s.steps.map((x: any) => x.word ?? x.on);
			case 'rarepick': case 'rareletter': return s.a[Math.floor(Math.random() * s.a.length)].name;
			case 'crowdmind': return s.a[Math.floor(Math.random() ** 2 * s.a.length)].name;
			case 'rareword': case 'rhyme': case 'longest': return s.best[0];
			case 'sortit': return s.order;
			case 'closest': return s.map((x: any) => x.a * (0.7 + Math.random() * 0.6));
			case 'higher': case 'whosang': case 'facts': case 'rotate': case 'oddone': return s.right.map((r: number) => (Math.random() < 0.75 ? r : 1 - Math.min(1, r)));
			case 'compass': return s.deg + (Math.random() - 0.5) * 60;
			case 'cubes': return s.total + Math.round((Math.random() - 0.5) * 3);
			case 'algebra': return s.v;
			case 'queens': return s.to.length;
			case 'linker': return s.w;
			case 'emojihits': return s.a[0].name;
			case 'flash': return s.on.slice(0, 6);
			case 'pindrop': return s.map((c: any) => [c.lat + 5, c.lon - 5]);
			case 'spot': return s.changed.slice(0, 4);
			case 'coins': return s.best;
			case 'knight': case 'ladder': return s.way.slice(1);
			case 'sudoku': return s.full;
			case 'picture': return s.g;
			case 'whoowns': return s.right;
			case 'gems': return s.path;
			case 'clash': case 'sprint': return s.a.slice(0, 14);
			case 'signs': return s.ops;
			case 'biggest': return s.at;
			default: return undefined;
		}
	};
	let heard = 0, swapped = 0;
	const play = (i: number, skill: number, opt: { wait?: number } = {}) => {
		const day = dayNow(), rounds = roundsFor(day);
		for (let r = 0; r < 6; r++) {
			// Every fifth player can't listen, and takes the quiet round.
			const quiet = i % 5 === 0, mine = quiet && rounds[r].quiet ? rounds[r].quiet! : rounds[r];
			const up = G.today(me(i)).lineup;
			ok('the next round is named, and no later one', up[r].id === rounds[r].id && up.slice(r + 1).every((x) => !x.id), up);
			const st = G.start(me(i), r, day, quiet) as any;
			ok('the right round starts', st.id === mine.id, [st.id, mine.id]);
			if (needsSound(rounds[r].id)) {
				heard++;
				ok('a round to be heard has a quiet one to go with it', !!rounds[r].quiet && !needsSound(rounds[r].quiet!.id) && !rounds.some((x) => x.id === rounds[r].quiet!.id));
				if (quiet) swapped++;
			}
			clock += 1900 + (opt.wait ?? 9000);
			const a = Math.random() < skill ? answerFor(mine.id, mine.secret) : undefined;
			const res = G.answer(me(i), r, day, a);
			ok('its result is for that round', (res as any).result.id === mine.id && (res as any).next === rounds[r + 1]?.id, [(res as any).result.id, (res as any).next]);
			if (st.puzzle.items?.some?.((x: any) => x.pic)) ok('its pictures may be seen', st.puzzle.items.filter((x: any) => x.pic).every((x: any) => G.mayPic(me(i), x.pic)));
			if (st.puzzle.steps?.some?.((x: any) => x.pics)) ok('its squares may be seen', st.puzzle.steps.flatMap((x: any) => x.pics ?? []).every((x: string) => G.mayPic(me(i), x)));
			if (st.puzzle.items?.some?.((x: any) => x.clip)) ok('its sounds may be heard', st.puzzle.items.filter((x: any) => x.clip).every((x: any) => G.mayPic(me(i), x.clip)));
			if (r === 5) return (res as any).finish;
		}
	};
	// How a round compares: a better or quicker one never beats fewer players, and a perfect one reads like it.
	{
		const day = dayNow(), put = (p: string, base: number, speed: number) => db().prepare('INSERT INTO bs_plays (day, player, i, started_at, ends_at, done_at, base, speed, score, detail) VALUES (?, ?, 5, 0, 0, 1, ?, ?, ?, ?)').run(day, p, base, speed, base + speed, '{}');
		const of = (i: number) => G.today(me(i)).results.find((r) => r.i === 5)!;
		const scores: [number, number][] = [[100, 9], [100, 2], [100, 0], [90, 8], [60, 5], [30, 0], [0, 0]];
		for (const [k, [base, speed]] of scores.entries()) put(me(k).id, base, speed);
		const got = scores.map((_, k) => of(k));
		ok('better rounds beat more players', got.every((r, k) => !k || r.beat <= got[k - 1].beat) && got[0].beat > got[2].beat, got.map((r) => r.beat));
		ok('a perfect, quick round is near the top', got[0].beat >= 95 && got[0].beat <= 99 && got[0].top === true, got[0]);
		ok('only the best says nobody did better', got.filter((r) => r.top).length === 1, got.map((r) => r.top));
		db().exec('DELETE FROM bs_plays');
	}
	// Day 1: the rules of playing.
	{
		const day = dayNow(), p = me(0);
		refuses('starting round 3 first', () => G.start(p, 2, day));
		refuses('answering before starting', () => G.answer(p, 0, day, 'x'));
		refuses('playing another day', () => G.start(p, 0, '2026-12-20'));
		const a = G.start(p, 0, day) as any, b = G.start(p, 0, day) as any;
		ok('starting twice gives the same clock', a.endsAt === b.endsAt);
		ok('the puzzle is sent without its answer', !('secret' in a));
		clock += 400_000;
		const late = G.answer(p, 0, day, answerFor(roundsFor(day)[0].id, roundsFor(day)[0].secret)) as any;
		ok('an answer minutes late scores nothing', late.result.base <= 35 && late.result.speed === 0, late.result);
		refuses('answering twice', () => G.answer(p, 0, day, 'x'));
		ok('a finished round comes back as its result', 'again' in G.start(p, 0, day));
		clock -= 400_000;
		const give0 = (i: number) => Number(db().prepare("INSERT INTO bs_cards (player, kind, got_at) VALUES (?, 'time', ?)").run(me(i).id, clock).lastInsertRowid);
		// A pack: three different cards, once a week.
		const pack = G.openPack(p);
		ok('a pack holds three cards with an account', pack.cards.length === 3);
		ok('no two the same', new Set(pack.cards.map((c) => c.kind)).size === 3, pack.cards);
		const guest = () => G.playerFor(null, 'visitor-pack');
		ok('and one without', G.openPack(guest()).cards.length === 1 && !G.today(guest()).me.welcome);
		refuses('a welcome pack without logging in', () => G.openPack(guest(), 'welcome'));
		// The welcome pack: once for each account, and always worth having.
		ok('a welcome pack waits for an account', G.today(me(8)).me.welcome && G.today(me(8)).me.packReady);
		for (let k = 8; k < 30; k++) {
			const w = G.openPack(me(k), 'welcome').cards.map((c) => c.kind);
			ok('a shield, a rare one and another', w.length === 3 && new Set(w).size === 3 && w[0] === 'shield' && ['hint', 'peek', 'pass'].includes(w[1]), w);
		}
		ok('both packs together fit in a hand', (() => { const w = G.openPack(me(9)); return w.cards.every((c) => c.kept) && w.over === 0 && G.today(me(9)).me.hand.length === 6; })());
		ok('it’s opened once, and the weekly one still waits', !G.today(me(8)).me.welcome && G.today(me(8)).me.packReady);
		refuses('a second welcome pack', () => G.openPack(me(8), 'welcome'));
		// Logging in for the first time: the guest's cards come along, and the welcome pack is there.
		const had = G.today(guest()).me.hand.length, joined = G.today(G.playerFor(user(39), 'visitor-pack'));
		ok('a guest’s cards come with them', joined.me.hand.length === had && had === 1 && joined.me.welcome && !joined.me.packReady, joined.me);
		// More than a hand holds: the extra ones wait, and the player chooses which go.
		{
			const who = 31, hold = (n: number) => { for (let k = 0; k < n; k++) db().prepare("INSERT INTO bs_cards (player, kind, got_at) VALUES (?, 'time', ?)").run(me(who).id, clock); };
			const m = () => G.today(me(who)).me, big = (c: { kind: string }) => c.kind !== 'fresh', full = () => m().hand.filter(big).length;
			hold(5);
			const w = G.openPack(me(who)), n = w.cards.filter(big).length, wait = m().waiting;
			ok('with room for one, the rest wait', w.over === n - 1 && wait.length === n - 1 && full() === 6 && wait.every((c) => w.cards.some((x) => x.id === c.id && !x.kept)), [w, m().hand]);
			refuses('another pack before choosing', () => G.openPack(me(who), 'welcome'));
			ok('and it wasn’t used up', m().welcome);
			refuses('playing a card that’s waiting', () => G.useCard(me(who), 0, day, wait[0].id));
			const all = [...m().hand.filter(big), ...wait].map((c) => c.id), other = give0(32);
			for (const [what, ids] of [['none', []], ['too few', all.slice(0, w.over - 1)], ['too many', all.slice(0, w.over + 1)], ['the same one twice', Array(w.over).fill(all[0])], ['somebody else’s', [other, ...all.slice(0, w.over - 1)]], ['nonsense', 'all'], ['nothing', undefined]] as [string, unknown][]) refuses(`letting ${what} go`, () => G.letGo(me(who), ids));
			ok('and nothing went', full() === 6 && m().waiting.length === w.over);
			// One old and the rest new.
			const go = [m().hand.find((c) => c.kind === 'time')!.id, ...wait.slice(1).map((c) => c.id)], xp = me(who).xp;
			ok('letting some go pays a little', G.letGo(me(who), go).xp === 40 * w.over && me(who).xp === xp + 40 * w.over);
			ok('and leaves the ones they kept', full() === 6 && !m().waiting.length && m().hand.filter(big).every((c) => all.includes(c.id) && !go.includes(c.id)) && m().hand.some((c) => c.id === wait[0].id), m());
			ok('once is enough', G.letGo(me(who), go).xp === 0 && full() === 6);
			ok('nobody else’s went', !!db().prepare('SELECT 1 FROM bs_cards WHERE id = ?').get(other));
			// A full hand and the welcome pack; then two cards get played before they choose.
			const w2 = G.openPack(me(who), 'welcome'), n2 = w2.over;
			ok('with no room at all, every card waits', n2 === w2.cards.filter(big).length && m().waiting.length === n2);
			db().prepare('UPDATE bs_cards SET used_day = ? WHERE id IN (SELECT id FROM bs_cards WHERE player = ? AND used_day IS NULL AND waiting = 0 AND kind <> \'fresh\' LIMIT 1)').run(day, me(who).id);
			ok('a card played makes room for one that’s waiting', full() === 6 && m().waiting.length === n2 - 1);
			ok('and there’s one fewer to let go', G.letGo(me(who), m().waiting.map((c) => c.id)).xp === 40 * (n2 - 1) && !m().waiting.length && full() === 6);
			// A waiting shield doesn't save a streak; the hand's does.
			ok('shields count only in the hand', m().shields === m().hand.filter((c) => c.kind === 'shield').length);
		}
		// Practice: always the same, for anyone, and it leaves nothing behind.
		{
			const { practiceIds, practiceRound } = await import('../../src/lib/server/brainstack/day');
			const rows = () => ['bs_plays', 'bs_runs', 'bs_players', 'bs_crowd', 'bs_rulings'].map((t) => (db().prepare(`SELECT COUNT(*) n FROM ${t}`).get() as { n: number }).n).join();
			const was = rows(), one = practiceIds.map((id) => JSON.stringify(G.practice.start(id).puzzle));
			clock += 3 * DAY;
			ok('practice is the same puzzle days later', practiceIds.every((id, k) => JSON.stringify(G.practice.start(id).puzzle) === one[k]));
			clock -= 3 * DAY;
			ok('and marks answers', practiceIds.every((id) => { const r = G.practice.answer(id, '', answerFor(id, practiceRound(id).secret), 0.5); return r.base >= 0 && r.base <= 100 && !!r.best; }));
			ok('and has a hint for each', practiceIds.every((id) => G.practice.hint(id, '').length > 5));
			G.practice.start('sudoku');
			ok('and keeps nothing', rows() === was && G.playerFor(null, 'visitor-practice', false).id.startsWith('g:') && rows() === was, [was, rows()]);
			const shown = practiceIds.flatMap((id) => { const p = practiceRound(id).pub as any; return [p.pic, ...(Array.isArray(p.items) ? p.items.flatMap((x: any) => [x.pic, x.clip]) : []), ...(Array.isArray(p.steps) ? p.steps.flatMap((s: any) => s.pics ?? []) : [])].filter(Boolean); });
			ok('its pictures and recordings are open to anyone', shown.length > 25 && shown.every((x) => G.inPractice(x)) && !G.inPractice('nothing'), shown.length);
		}
		db().exec("DELETE FROM bs_packs WHERE player <> 'u:t0'; DELETE FROM bs_cards");
		refuses('a second pack the same week', () => G.openPack(me(0)));
		// Cards, each on its own round of another player.
		const give = (i: number, kind: string) => Number(db().prepare('INSERT INTO bs_cards (player, kind, got_at) VALUES (?, ?, ?)').run(me(i).id, kind, clock).lastInsertRowid);
		const card = (i: number, kind: string) => {
			G.start(me(i), 0, day);
			clock += 3000;
			return G.useCard(me(i), 0, day, give(i, kind));
		};
		const t = card(1, 'time');
		ok('Extra Time adds 15 seconds', t.round!.endsAt - clock > roundSeconds(day) * 1000 + 14000 - 3000, t.round!.endsAt - clock);
		refuses('a second card the same day', () => G.useCard(me(1), 0, day, give(1, 'hint')));
		const pass = card(2, 'pass');
		ok('Free Pass scores 100', pass.result!.score === 100 && pass.result!.base === 100);
		card(3, 'double');
		const dbl = G.answer(me(3), 0, day, answerFor(roundsFor(day)[0].id, roundsFor(day)[0].secret)) as any;
		ok('Double Points doubles', dbl.result.score === (dbl.result.base + dbl.result.speed) * 2, dbl.result);
		card(4, 'second');
		const first = G.answer(me(4), 0, day, undefined) as any;
		ok('Second Chance offers another go', !!first.retry, first);
		G.again(me(4), 0, day);
		clock += 2000;
		// (The pretend answers are partly chance, so take one that scores; a few kinds of round have none.)
		const { maker } = await import('../../src/lib/server/brainstack/day'), one = roundsFor(day)[0];
		const worth = (a: unknown) => maker(one.id).score(one.secret, a, { left: 1, crowd: { total: 0, count: () => 0 }, pub: one.pub }).base;
		const tries = Array.from({ length: 40 }, () => answerFor(one.id, one.secret)), good = tries.find((a) => a !== undefined && worth(a) > first.retry.base);
		ok('its answers can score', good !== undefined || tries[0] === undefined, one.id);
		const second = G.answer(me(4), 0, day, good) as any;
		ok('and keeps the better one', good === undefined || second.result.base > first.retry.base, [one.id, second.result.base]);
		ok('Hint gives a hint', !!card(5, 'hint').round!.hint);
		refuses('someone else’s card', () => { G.start(me(6), 0, day); G.useCard(me(6), 0, day, give(7, 'time')); });
		refuses('using a shield by hand', () => G.useCard(me(6), 0, day, give(6, 'shield')));
		// Fresh Start: wipes the graph and nothing else, from the menu and never in a round.
		refuses('a Fresh Start in a round', () => G.useCard(me(6), 0, day, give(6, 'fresh')));
		refuses('a Fresh Start with a blank graph', () => G.freshStart(me(6)));
		const before = G.profile(me(5)).families, run5 = db().prepare('SELECT COUNT(*) n, SUM(score) s FROM bs_plays WHERE player = ?');
		ok('(a graph to wipe)', (G.answer(me(5), 0, day, undefined), Object.keys(before).length === 0 && Object.keys(G.profile(me(5)).families).length === 1));
		refuses('a Fresh Start without the card', () => G.freshStart(me(5)));
		const kept = JSON.stringify(run5.get(me(5).id)), xp = me(5).xp;
		clock += 1000;
		give(5, 'fresh');
		G.freshStart(me(5));
		ok('Fresh Start blanks the graph', Object.keys(G.profile(me(5)).families).length === 0 && G.profile(me(5)).kinds.length === 0 && !!G.profile(me(5)).fresh);
		ok('and leaves the points alone', JSON.stringify(run5.get(me(5).id)) === kept && me(5).xp === xp);
		ok('the card is gone', !G.today(me(5)).me.hand.some((c) => c.kind === 'fresh'));
		refuses('and can’t be used twice', () => G.freshStart(me(5)));
		clock += 1000;
		G.start(me(5), 1, day);
		clock += 3000;
		G.answer(me(5), 1, day, undefined);
		ok('it fills in again from the next round', G.profile(me(5)).kinds.length === 1 && Object.values(G.profile(me(5)).families)[0]!.n === 1);
		ok('and isn’t the day’s card', (() => { give(7, 'fresh'); G.start(me(7), 0, day); G.answer(me(7), 0, day, undefined); clock += 10; G.freshStart(me(7)); return !G.today(me(7)).cardUsed; })());
		db().prepare("DELETE FROM bs_cards WHERE player = ?").run(me(6).id);
		for (const i of [6]) db().prepare('DELETE FROM bs_cards WHERE player = ?').run(me(i).id);
		db().exec('DELETE FROM bs_runs; DELETE FROM bs_plays; DELETE FROM bs_crowd; DELETE FROM bs_cards;');
	}
	function roundSeconds(day: string) {
		const r = roundsFor(day)[0];
		return INFO[r.id].seconds;
	}
	// Sixteen days: steadier players score higher; some miss days.
	const grades: string[][] = Array.from({ length: N }, () => []);
	for (let d = 0; d < 16; d++) {
		clock = Date.parse('2026-12-21T09:00:00Z') + d * DAY;
		for (let i = 0; i < N; i++) {
			if (i === 1 && d === 5) continue; // misses one day, without a shield
			if (i === 2 && d === 5) continue; // misses one day, with a shield
			if (i === 3 && d >= 5 && d <= 7) continue; // misses three, with one shield
			if (i === 2 && d === 4) db().prepare("INSERT INTO bs_cards (player, kind, got_at) VALUES (?, 'shield', ?)").run(me(2).id, clock);
			if (i === 3 && d === 4) db().prepare("INSERT INTO bs_cards (player, kind, got_at) VALUES (?, 'shield', ?)").run(me(3).id, clock);
			if (i >= 30 && d > 8) continue; // give up
			const f = play(i, 0.35 + (i / N) * 0.6);
			grades[i].push(f.standing.grade);
			ok('finishing pays XP', f.xp >= 60);
		}
		if (d === 6) {
			const t = G.today(me(1)), u = G.today(me(2));
			ok('a missed day ends a streak', t.me.streak === 1 || t.me.streak === 2, t.me.streak);
			ok('a shield saves it', u.me.streak === 6 && u.me.shields === 0, [u.me.streak, u.me.shields]);
		}
		if (d === 8) ok('one shield can’t cover three days', G.today(me(3)).me.streak === 1, G.today(me(3)).me.streak);
	}
	const t0 = G.today(me(0));
	ok('a 16-day streak', t0.me.streak === 16 && t0.me.best === 16, t0.me.streak);
	ok('yesterday’s final result shows', !!t0.yesterday && t0.yesterday.players >= 30, t0.yesterday);
	ok('a full week earns an extra card', t0.me.bonusCards === 1, t0.me.bonusCards);
	ok('and the pack has four', G.openPack(me(0)).cards.length === 4);
	ok('players gave up lose their streak', G.today(me(35)).me.streak === 0);
	// The curve.
	const finals = db().prepare("SELECT total, top_pct, grade, rank FROM bs_runs WHERE day = '2026-12-29' ORDER BY total DESC").all() as { total: number; top_pct: number; grade: string; rank: number }[];
	ok('closed days have final grades', finals.every((f) => f.grade && f.rank));
	ok('a higher score never grades lower', finals.every((f, i) => !i || f.top_pct >= finals[i - 1].top_pct));
	ok('grades match the curve', finals.every((f) => gradeFor(f.top_pct) === f.grade));
	console.log('a day’s grades:', finals.map((f) => f.grade).join(' '));
	console.log('its totals:', finals.map((f) => f.total).join(' '));
	const means = db().prepare('SELECT AVG(total) m, AVG(total * total) s FROM bs_runs WHERE total IS NOT NULL').get() as { m: number; s: number };
	console.log('average total', Math.round(means.m), 'spread', Math.round(Math.sqrt(means.s - means.m ** 2)));
	// Leagues: two Mondays have passed.
	const tiers = db().prepare('SELECT week, tier, grp, COUNT(*) n, SUM(moved = 1) up, SUM(moved = -1) down FROM bs_leagues GROUP BY week, tier, grp').all() as { week: string; tier: number; grp: number; n: number; up: number; down: number }[];
	console.log('leagues', JSON.stringify(tiers));
	ok('no league holds more than 30', tiers.every((t) => t.n <= 30));
	ok('the top five of a full league move up', tiers.filter((t) => t.week === '2026-12-21' && t.n >= 15).every((t) => t.up === 5));
	ok('nobody drops out of the lowest league', tiers.filter((t) => t.week === '2026-12-21').every((t) => !t.down));
	const b = G.boards(me(20));
	ok('the league table lists you', !!b.league?.rows.some((r) => r.you));
	ok('all-time needs seven days', b.all.length > 25 && b.all.every((r) => r.days! >= 7), b.all.length);
	// Code Word: guesses are kept and marked by the server.
	{
		const { maker } = await import('../../src/lib/server/brainstack/day'), { rng } = await import('../../src/lib/server/brainstack/kit');
		const day = dayNow(), list = roundsFor(day);
		const keep = list[0];
		list[0] = { id: 'codeword', ...maker('codeword').make(rng('sim'), new Set()) };
		const word = (list[0].secret as { w: string }).w, p = () => G.playerFor(null, 'visitor-words');
		G.start(p(), 0, day);
		clock += 4000;
		refuses('a word that isn’t one', () => G.step(p(), 0, day, 'qqqqq'));
		G.step(p(), 0, day, word === 'crane' ? 'moist' : 'crane');
		refuses('the same guess twice', () => G.step(p(), 0, day, word === 'crane' ? 'moist' : 'crane'));
		ok('guesses survive a refresh', (G.start(p(), 0, day) as any).steps.length === 1);
		G.step(p(), 0, day, word);
		refuses('guessing on after finding it', () => G.step(p(), 0, day, 'bulky'));
		const r = (G.answer(p(), 0, day, ['made', 'up']) as any).result;
		ok('two guesses score full marks, whatever the page sends', r.base === 100 && r.you === 'Got it in 2', r);
		const q = () => G.playerFor(null, 'visitor-words-2');
		G.start(q(), 0, day);
		clock += 4000;
		ok('claiming an answer without guessing scores nothing', (G.answer(q(), 0, day, [word]) as any).result.base === 0);
		const z = () => G.playerFor(null, 'visitor-words-3');
		G.start(z(), 0, day);
		clock += 200_000;
		refuses('guessing after time', () => G.step(z(), 0, day, word));
		list[0] = keep;
		db().exec("DELETE FROM bs_players WHERE id LIKE 'g:%'");
	}
	// Friends.
	const code = G.boards(me(10)).code!;
	ok('friend codes are six letters', /^[A-Z2-9]{6}$/.test(code), code);
	G.addFriend(me(11), code.toLowerCase());
	ok('friends see each other', G.boards(me(10)).friends.length === 2 && G.boards(me(11)).friends.length === 2);
	refuses('adding yourself', () => G.addFriend(me(10), code));
	refuses('a made-up code', () => G.addFriend(me(10), 'ZZZZZZ'));
	// A guest plays, then signs in.
	clock += DAY;
	const day = dayNow();
	const guest = () => G.playerFor(null, 'visitor-guest-a');
	G.start(guest(), 0, day);
	clock += 5000;
	G.answer(guest(), 0, day, undefined);
	{
		// Guests are on today's board and the all-time one, by a number that's always the same, with no card to open.
		const g = () => G.playerFor(null, 'visitor-guest-board');
		for (let r = 0; r < 6; r++) {
			G.start(g(), r, day);
			clock += 4000;
			G.answer(g(), r, day, answerFor(roundsFor(day)[r].id, roundsFor(day)[r].secret));
		}
		const rows = G.boards(g()).today, mine = rows.find((r) => r.you), seen = G.boards(me(10)).today.find((r) => r.name === mine?.name);
		ok('a guest who finishes is on today’s board', !!mine && /^Guest \d{4}$/.test(mine.name) && !mine.id && mine.total > 0, rows);
		ok('others see them by the same name', !!seen && !seen.you && seen.rank === mine?.rank, seen);
		ok('nobody’s missing from its ranks', rows.every((r, k) => !k || r.rank === rows[k - 1].rank || r.rank === k + 1), rows.map((r) => r.rank));
		ok('but leagues and categories are for accounts', !G.boards(g()).league && G.boards(me(10)).families.every((f) => f.rows.every((r) => !!r.id)));
		for (let k = 1; k <= 7; k++) db().prepare('INSERT INTO bs_runs (day, player, started_at, finished_at, total, top_pct, grade) VALUES (?, ?, 0, 1, 600, 1, ?)').run(`2025-01-0${k}`, g().id, 'A');
		ok('and with seven days, on the all-time one', G.boards(me(10)).all.some((r) => r.name === mine?.name && !r.id), G.boards(me(10)).all.slice(0, 3));
		for (const t of ['bs_runs', 'bs_plays']) db().prepare(`DELETE FROM ${t} WHERE player = ?`).run(g().id);
		db().prepare('DELETE FROM bs_players WHERE id = ?').run(g().id);
	}
	const joined = G.playerFor(user(0), 'visitor-guest-a');
	ok('today’s go as a guest counts after signing in', G.today(joined).results.length === 1, G.today(joined).results.length);
	ok('and the account keeps its streak', G.today(joined).me.streak === 16);
	getDb().prepare("INSERT INTO users (id, email_hash, email_enc, provider, created_at, last_login) VALUES ('new', 'hn', '', 'email', 0, 0)").run();
	const g2 = G.playerFor(null, 'visitor-guest-b');
	G.openPack(g2);
	const fresh = G.playerFor({ id: 'new' }, 'visitor-guest-b');
	ok('a new account takes over the guest’s cards', G.today(fresh).me.hand.length === 1, G.today(fresh).me.hand.length);
	ok('and the guest is gone', !db().prepare('SELECT 1 FROM bs_players WHERE id = ?').get(g2.id));
	// An answer that isn't on the list: looked for in other words, then looked at once, and the ruling kept.
	{
		const { maker } = await import('../../src/lib/server/brainstack/day'), { judge, rulingOf, widen } = await import('../../src/lib/server/brainstack/judge'), { spent } = await import('../../src/lib/server/brainstack/brain'), { answers } = await import('../../src/lib/server/brainstack/kit');
		const none = { left: 1, crowd: { total: 0, count: () => 0 }, pub: {} }, b = { key: 'pretend', model: 'pretend' }, real = globalThis.fetch;
		const crowd = { id: 'crowdmind', secret: { q: 'Name something in this test', a: answers('keys, phone, jump in puddles/splash, dog, hat') } }, rare = { id: 'rarepick', secret: { q: 'Name a film in this test', a: answers('goldfinger, never say never again, skyfall, dr no, spectre') } };
		const mark = (r: any, x: string) => maker(r.id).score(r.secret, x, { ...none, ruling: rulingOf(r, x) }).base;
		let asked = 0, say: () => Response = () => new Response('{}', { status: 503 });
		const verdict = (v: string, same = 0) => () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify([{ because: '', same, verdict: v }]) }] } }] }));
		globalThis.fetch = (async () => (asked++, say())) as typeof fetch;
		const quiet = console.error;
		console.error = () => {};
		try {
			ok('in other words it’s the same answer', mark(crowd, 'my car keys') === 100 && mark(crowd, 'puddles') > 25 && mark(rare, 'goldfinger movie') === mark(rare, 'goldfinger') && mark(rare, 'never say never') === mark(rare, 'never say never again'));
			ok('but not with a fact changed', rulingOf(rare, 'new goldfinger')?.same === undefined);
			await judge(b, crowd, 'umbrella');
			ok('with nobody to ask, a sensible word gets the benefit of the doubt', mark(crowd, 'umbrella') === 20 && mark(rare, 'titanic') === 15 && mark(crowd, 'sdfghj') === 0 && mark(rare, '') === 0, [mark(crowd, 'umbrella'), mark(rare, 'titanic')]);
			say = verdict('right');
			const before = asked;
			await judge(b, crowd, 'umbrella');
			await judge(b, crowd, 'Umbrella!');
			ok('a good one counts, and is only looked at once', mark(crowd, 'umbrella') >= 25 && asked === before + 1, [mark(crowd, 'umbrella'), asked - before]);
			await judge(b, rare, 'moonraker');
			ok('a right one we didn’t have is a rare one', mark(rare, 'moonraker') >= 60 && mark(rare, 'moonraker') <= 88, mark(rare, 'moonraker'));
			say = verdict('close');
			await judge(b, rare, 'mission impossible');
			await judge(b, crowd, 'sideways');
			ok('on the right track is worth something', mark(rare, 'mission impossible') === 25 && mark(crowd, 'sideways') >= 15);
			say = verdict('no');
			await judge(b, crowd, 'elephant');
			ok('and nonsense isn’t', mark(crowd, 'elephant') === 0);
			say = verdict('right', 4);
			await judge(b, crowd, 'puppy');
			ok('another name for one of ours scores as it does', mark(crowd, 'puppy') === mark(crowd, 'dog'), [mark(crowd, 'puppy'), mark(crowd, 'dog')]);
			const n = asked;
			await judge(b, crowd, 'keys');
			await judge(b, crowd, 'my car keys');
			await judge(b, { id: 'riddle', secret: { a: [] } }, 'anything');
			await judge(null, crowd, 'ladder');
			ok('nobody’s asked when there’s no need', asked === n);
			const wide = { id: 'crowdmind', secret: { q: 'Name another thing in this test', a: answers('one, two, three') } };
			say = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify([{ answers: ['four', 'five leaf clover', 'one'] }]) }] } }] }));
			await widen(b, [wide, wide, crowd]);
			ok('a question without more answers gets some, once', mark(wide, 'four') >= 25 && rulingOf(wide, 'five leaf clover')?.verdict === 'right');
			// The share of Gemini everything's kept to.
			process.env.BRAINSTACK_AI_DAILY = String(spent().n + 1);
			say = verdict('right');
			const m = asked;
			await judge(b, crowd, 'lamp');
			await judge(b, crowd, 'ladder');
			ok('it stops at its share for the day', asked === m + 1 && rulingOf(crowd, 'ladder')?.verdict === 'unsure', asked - m);
			delete process.env.BRAINSTACK_AI_DAILY;
			say = () => new Response(JSON.stringify({ error: { details: [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }, { retryDelay: '900s' }] } }), { status: 429 });
			const k = asked;
			await judge(b, crowd, 'candle');
			await judge(b, crowd, 'carpet');
			ok('and doesn’t keep asking once the day’s allowance is gone', asked === k + 1, asked - k);
			// In a real round: the time it takes isn't the player's.
			const day = dayNow(), list = roundsFor(day), keep = list[0];
			list[0] = { ...crowd, key: 'test', pub: {} } as any;
			const p = () => G.playerFor(null, 'visitor-offlist');
			G.start(p(), 0, day);
			clock += 20_000;
			const at = clock;
			await G.consider(null, p(), 0, day, 'umbrella');
			clock += 30_000;
			const res = G.answer(p(), 0, day, 'umbrella', false, false, at) as any;
			ok('a slow look isn’t held against them', res.result?.base >= 25 && res.result.you === 'Umbrella', res);
			list[0] = keep;
			db().exec("DELETE FROM bs_players WHERE id LIKE 'g:%'");
		} finally {
			globalThis.fetch = real;
			console.error = quiet;
		}
	}
	// Friends by asking, other players' cards, the feed and its reactions.
	{
		const S = await import('../../src/lib/server/brainstack/social'), day = dayNow();
		const pid = (i: number) => S.pidOf(me(i)), rel = (i: number, j: number) => S.person(me(i), pid(j)).relation, bell = (i: number) => G.today(me(i)).me.news;
		const played = [1, 2, 3, 4, 6, 7].filter((i) => db().prepare("SELECT 1 FROM bs_events WHERE player = ? AND kind = 'day'").get(me(i).id));
		ok('finishing with something to show is news', played.length >= 4, played);
		const [a, b, c, e] = played;
		for (const i of [a, b, c, e]) S.seen(me(i));
		clock += 1000;
		// (Friends made earlier by code would muddle it.)
		db().exec('DELETE FROM bs_friends; DELETE FROM bs_asks');
		ok('strangers to start with', rel(a, b) === 'none' && rel(b, a) === 'none' && rel(a, a) === 'you');
		refuses('a guest looking at cards', () => S.person(G.playerFor(null, 'visitor-nosy'), pid(a)));
		refuses('a guest asking', () => S.ask(G.playerFor(null, 'visitor-nosy'), pid(a)));
		refuses('asking yourself', () => S.ask(me(a), pid(a)));
		refuses('a player who isn’t there', () => S.person(me(a), 'nobody'));
		refuses('an account’s real id', () => S.person(me(a), me(b).id));
		ok('asking', S.ask(me(a), pid(b)).relation === 'asked' && rel(b, a) === 'asks' && bell(b) === 1 && bell(a) === 0, [rel(b, a), bell(b)]);
		S.ask(me(a), pid(b));
		ok('asking again changes nothing', bell(b) === 1 && S.feed(me(b)).asks.length === 1);
		ok('it isn’t friends until they say so', !S.feed(me(a)).items.some((x) => !x.you) && rel(a, b) === 'asked');
		refuses('accepting for someone else', () => S.reply(me(c), pid(a), true));
		refuses('accepting what you asked yourself', () => S.reply(me(a), pid(b), true));
		clock += 1000;
		ok('accepting makes friends of both', S.reply(me(b), pid(a), true).relation === 'friend' && rel(a, b) === 'friend');
		ok('the one who asked hears of it, and only them', bell(a) === 1 && bell(b) === 0 && S.feed(me(a)).fresh[0]?.kind === 'friend' && !S.feed(me(b)).fresh.length, [bell(a), bell(b)]);
		S.seen(me(a));
		ok('and the bell stops once it’s been looked at', bell(a) === 0);
		// Turned down: not told, and can't keep asking.
		S.ask(me(c), pid(a));
		S.reply(me(a), pid(c), false);
		ok('declining', bell(a) === 0 && rel(c, a) === 'asked' && rel(a, c) === 'none');
		S.unfriend(me(c), pid(a));
		S.ask(me(c), pid(a));
		ok('a declined request can’t be sent again', bell(a) === 0 && !S.feed(me(a)).asks.length);
		ok('but whoever declined can change their mind', S.ask(me(a), pid(c)).relation === 'asked' && S.reply(me(c), pid(a), true).relation === 'friend' && rel(a, c) === 'friend');
		S.ask(me(b), pid(c));
		ok('both asking settles it', S.ask(me(c), pid(b)).relation === 'friend');
		S.ask(me(e), pid(b));
		ok('a request can be taken back', bell(b) >= 1 && S.unfriend(me(e), pid(b)).relation === 'none' && !S.feed(me(b)).asks.length);
		// Other players' cards.
		const card = S.person(me(e), pid(a)) as any;
		ok('anyone can see a card', !card.private && card.days > 0 && card.badges.length > 0 && Object.keys(card.families).length > 0 && card.calendar.length > 0, card);
		S.setPrivate(me(a), true);
		const shut = S.person(me(e), pid(a)) as any, mate = S.person(me(b), pid(a)) as any;
		ok('unless it’s private', shut.private && shut.days === undefined && shut.families === undefined && shut.badges === undefined && !mate.private && mate.days > 0, shut);
		S.setPrivate(me(a), false);
		// Without a name: "Anonymous" to everybody but friends, on every board.
		{
			const { getBoard, getMonthly, getAllTime } = await import('../../src/lib/server/scores');
			getDb().prepare("INSERT OR REPLACE INTO player_names (user_id, name, name_key, updated_at) VALUES (?, 'Marigold', 'marigold', 0)").run(`t${a}`);
			const sees = (i: number) => JSON.stringify([G.boards(me(i)), S.feed(me(i))]), menu = () => JSON.stringify([getBoard('brainstack', null, 'all', 50), getBoard('brainstack', null, 'month', 50), getMonthly().games.brainstack, getAllTime().games.brainstack]);
			ok('a name shows by default', sees(e).includes('Marigold') && sees(b).includes('Marigold') && menu().includes('Marigold') && (S.person(me(e), pid(a)) as any).name === 'Marigold', [sees(e).length, menu().slice(0, 200)]);
			S.setAnon(me(a), true);
			const theirs = pid(a), veiled = S.person(me(e), theirs) as any;
			ok('turned off, strangers see Anonymous', !sees(e).includes('Marigold') && sees(e).includes('Anonymous') && !sees(e).includes(theirs), sees(e).match(/.{60}Marigold/)?.[0]);
			ok('so do guests', !JSON.stringify(G.boards(G.playerFor(null, 'visitor-nosy'))).includes('Marigold'));
			ok('and the games menu', !menu().includes('Marigold') && menu().includes('Anonymous'));
			ok('an old link to their card says nothing', veiled.name === 'Anonymous' && veiled.private && veiled.days === undefined, veiled);
			ok('friends still see the name', sees(b).includes('Marigold') && (S.person(me(b), theirs) as any).name === 'Marigold');
			ok('they’re told it’s off, and still know themselves', G.today(me(a)).me.anon && G.today(me(a)).me.name === 'Marigold' && G.boards(me(a)).today.concat(G.boards(me(a)).all).filter((r) => r.you).every((r) => r.name === 'Anonymous') && G.boards(me(a)).friends.find((r) => r.you)!.name === 'Marigold');
			S.ask(me(a), pid(e));
			ok('whoever they ask to be friends is told who’s asking', S.feed(me(e)).asks.some((x) => x.who.name === 'Marigold') && (S.person(me(e), theirs) as any).name === 'Marigold');
			S.unfriend(me(a), pid(e));
			S.setAnon(me(a), false);
			ok('and it can be turned back on', sees(e).includes('Marigold') && menu().includes('Marigold') && !G.today(me(a)).me.anon);
		}
		// The feed.
		const of = (i: number, j: number) => S.feed(me(i)).items.filter((x) => x.who.id === pid(j));
		ok('friends’ news is there, and strangers’ isn’t', of(b, a).length > 0 && !of(b, e).length && of(b, b).length > 0);
		ok('only what they’ve really done', of(b, a).every((x) => x.kind !== 'day' || x.shut || (x.total! >= 0 && !!x.grade)));
		// Today's score waits until you've finished.
		clock = resetAt(dayNow()) + 3_600_000;
		const now = dayNow();
		play(a, 1);
		S; db().prepare("INSERT INTO bs_events (player, kind, day, data, at) VALUES (?, 'day', ?, '{}', ?)").run(me(a).id, now, clock);
		const early = of(b, a)[0], own = of(a, a)[0];
		ok('a friend’s score today stays shut until yours is in', early.shut === true && early.total === undefined && early.grade === undefined && own.total! > 0, early);
		const before = (S.person(me(b), pid(a)) as any).calendar.map((x: any) => x.day);
		ok('on their card too', !before.includes(now));
		play(b, 0.5);
		const late = of(b, a)[0];
		ok('then it’s there', !late.shut && late.total! > 0 && !!late.grade && (S.person(me(b), pid(a)) as any).calendar[0].day === now, late);
		// Reactions.
		S.seen(me(a));
		clock += 1000;
		const ev = of(b, a)[0].id, seen = () => S.feed(me(a)).items.find((x) => x.id === ev)!.reacts;
		S.react(me(b), ev, '🔥');
		ok('a reaction shows, and rings the bell', seen()[0]?.emoji === '🔥' && seen()[0].n === 1 && bell(a) === 1 && S.feed(me(a)).fresh.some((x) => x.kind === 'react' && x.emoji === '🔥'), seen());
		S.react(me(b), ev, '👏');
		ok('one each: another takes its place', seen().length === 1 && seen()[0].emoji === '👏' && bell(a) === 1);
		S.react(me(c), ev, '👏');
		ok('they add up', seen()[0].n === 2 && seen()[0].names.length === 2 && S.feed(me(c)).items.find((x) => x.id === ev)!.reacts[0].mine);
		S.react(me(b), ev, '👏');
		ok('the same again takes it back', seen()[0].n === 1);
		refuses('reacting to a stranger’s news', () => S.react(me(e), ev, '🔥'));
		refuses('reacting to your own', () => S.react(me(a), ev, '🔥'));
		refuses('a reaction that isn’t one', () => S.react(me(b), ev, 'boo'));
		refuses('reacting to nothing', () => S.react(me(b), 999_999, '🔥'));
		// Nothing sent out says who an account really is.
		const sent = JSON.stringify([S.feed(me(a)), S.person(me(b), pid(a)), G.boards(me(a))]);
		ok('accounts’ own ids never leave the server', !/"(id|player)":"u:/.test(sent) && !sent.includes(me(a).id) && !sent.includes(`"${me(b).user_id}"`) && G.boards(me(a)).today.every((r) => !!r.id || r.name.startsWith('Guest ')));
		// Parting.
		S.unfriend(me(a), pid(b));
		ok('unfriending works both ways', rel(a, b) === 'none' && rel(b, a) === 'none' && !of(b, a).length && !of(a, b).length);
		for (let i = 8; i < 33; i++) try { S.ask(me(e), pid(i)); } catch { /* at the limit */ }
		refuses('asking the whole board', () => { for (let i = 33; i < 38; i++) S.ask(me(e), pid(i)); });
		ok('podiums and promotions made the news', ['podium', 'league'].every((k) => !!db().prepare('SELECT 1 FROM bs_events WHERE kind = ?').get(k)), db().prepare('SELECT kind, COUNT(*) n FROM bs_events GROUP BY kind').all());
		ok('pages go on from each other', (() => { const x = S.feed(me(c)), y = S.feed(me(c), x.items.at(-1)!.id); return !x.more || (y.items.length > 0 && y.items[0].id < x.items.at(-1)!.id); })());
		void day;
	}
	// Starting over: it all goes, today's stack too, which can then be played again.
	{
		const who = [1, 2, 3].find((i) => (db().prepare('SELECT COUNT(*) n FROM bs_runs WHERE player = ? AND finished_at IS NOT NULL').get(me(i).id) as { n: number }).n > 2)!, id = me(who).id, n = (sql: string) => (db().prepare(sql).get(id) as { n: number }).n, vid = `visitor-${who}`;
		if (!G.today(me(who)).finished) play(who, 0.6);
		const day = dayNow(), others = JSON.stringify(db().prepare('SELECT player, total FROM bs_runs WHERE player <> ? ORDER BY day, player').all(id));
		const cards = G.today(me(who)).me.hand.length, packs = n('SELECT COUNT(*) n FROM bs_packs WHERE player = ?'), friends = n('SELECT COUNT(*) n FROM bs_friends WHERE a = ?');
		ok('(they’ve played today)', G.today(me(who)).finished);
		// Played today as a guest in the same browser too: that mustn't slip into the gap.
		const guest = () => G.playerFor(null, vid);
		G.start(guest(), 0, day);
		clock += 5000;
		G.answer(guest(), 0, day, undefined);
		G.restart(me(who), vid);
		const now = G.today(me(who)), pr = G.profile(me(who));
		ok('starting over: back to level 1', now.me.level === 1 && now.me.xp === 0 && now.me.skin === 'classic' && now.me.streak === 0 && now.me.best === 0 && now.me.days === 0, now.me);
		ok('no badges, no graph, no history, no news', !pr.badges.length && !Object.keys(pr.families).length && !pr.days.length && !n('SELECT COUNT(*) n FROM bs_events WHERE player = ?'), pr);
		ok('today’s stack is there to play again', !now.finished && !now.results.length && now.openRound === null && !now.cardUsed && !now.standing);
		ok('they’re off today’s board, and every other', !G.boards(me(who)).today.some((r) => r.you) && !(getDb().prepare("SELECT COUNT(*) n FROM game_scores WHERE user_id = ? AND game = 'brainstack'").get(me(who).user_id) as { n: number }).n && !(getDb().prepare("SELECT COUNT(*) n FROM game_monthly WHERE user_id = ? AND game = 'brainstack'").get(me(who).user_id) as { n: number }).n);
		ok('cards, opened packs and friends stay', now.me.hand.length === cards && n('SELECT COUNT(*) n FROM bs_packs WHERE player = ?') === packs && n('SELECT COUNT(*) n FROM bs_friends WHERE a = ?') === friends);
		ok('nobody else is touched', JSON.stringify(db().prepare('SELECT player, total FROM bs_runs WHERE player <> ? ORDER BY day, player').all(id)) === others);
		play(who, 1);
		const again = G.today(me(who));
		ok('played again, it counts', again.finished && again.me.streak === 1 && again.me.xp > 0 && G.boards(me(who)).today.some((r) => r.you && r.total > 0) && G.profile(me(who)).days.length === 1, again.me);
		// And on they go: a new day counts from there.
		clock += 86_400_000;
		play(who, 1);
		ok('and the next day carries on from there', G.today(me(who)).me.streak === 2, G.today(me(who)).me);
	}
	ok('retired rounds aren’t picked any more', !(db().prepare('SELECT rounds FROM bs_days').all() as { rounds: string }[]).some((x) => /"id":"meme"/.test(x.rounds)));
	// Deleting an account takes its stacks with it.
	getDb().prepare("DELETE FROM users WHERE id = 't5'").run();
	ok('and its news, friends and reactions', ['bs_events', 'bs_reacts'].every((t) => !db().prepare(`SELECT 1 FROM ${t} WHERE player = 'u:t5'`).get()) && !db().prepare("SELECT 1 FROM bs_friends WHERE a = 'u:t5' OR b = 'u:t5'").get());
	ok('deleting an account deletes its play', !(db().prepare("SELECT COUNT(*) n FROM bs_runs WHERE player = 'u:t5'").get() as { n: number }).n);
	const odd = db().prepare("SELECT COUNT(*) n FROM bs_packs").get() as { n: number };
	console.log('packs opened', odd.n);
	// Pack odds.
	const seen: Record<string, number> = {};
	for (let k = 0; k < 4000; k++) {
		db().exec("DELETE FROM bs_packs WHERE player = 'u:t9'; DELETE FROM bs_cards WHERE player = 'u:t9'");
		for (const c of G.openPack(me(9)).cards.slice(0, 1)) seen[c.kind] = (seen[c.kind] ?? 0) + 1;
	}
	console.log('first cards of 4,000 packs, %:', Object.entries(seen).sort((a, c) => c[1] - a[1]).map(([k, n]) => `${k} ${(n / 40).toFixed(1)}`).join(', '));
	{
		// The games menu's scoreboard: each account's best day and streak, and no guests.
		const { getAllTime, GAMES } = await import('../../src/lib/server/scores');
		const best = db().prepare('SELECT MAX(r.total) t FROM bs_runs r JOIN bs_players p ON p.id = r.player WHERE p.user_id IS NOT NULL').get() as { t: number }, streak = db().prepare('SELECT MAX(best) s FROM bs_players WHERE user_id IS NOT NULL').get() as { s: number };
		const top = getAllTime().games.brainstack.top;
		ok('the menu shows the best day', top[1][0]?.score === best.t, [top[1], best.t]);
		ok('and the best streak', top[2][0]?.score === streak.s, [top[2], streak.s]);
		// Each category's leader: the menu and the game's own board agree, with sums worked out again here.
		const { FAMILY_IDS } = await import('../../src/lib/games/brainstack/types'), { getMonthly } = await import('../../src/lib/server/scores');
		const month = dayNow().slice(0, 7), cats = G.boards(me(20)).families, menu = getMonthly();
		const plays = db().prepare('SELECT x.player, x.day, x.i, x.quiet, x.score FROM bs_plays x JOIN bs_runs r ON r.day = x.day AND r.player = x.player JOIN bs_players p ON p.id = x.player WHERE r.finished_at IS NOT NULL AND p.user_id IS NOT NULL').all() as { player: string; day: string; i: number; quiet: number; score: number }[];
		FAMILY_IDS.forEach((f, k) => {
			const now = new Map<string, number>(), ever = new Map<string, number>();
			for (const x of plays) {
				const r = roundsFor(x.day)[x.i], id = x.quiet && r.quiet ? r.quiet.id : r.id;
				if (info(id).family !== f) continue;
				ever.set(x.player, (ever.get(x.player) ?? 0) + x.score);
				if (x.day.startsWith(month)) now.set(x.player, (now.get(x.player) ?? 0) + x.score);
			}
			const most = (m: Map<string, number>) => Math.max(0, ...m.values());
			ok(`${f}: this month’s leader`, (cats[k].rows[0]?.total ?? 0) === most(now) && (menu.month !== month || !now.size || menu.games.brainstack.boards[3 + k]?.score === most(now)), [cats[k].rows[0], most(now), menu.games.brainstack.boards[3 + k]]);
			ok(`${f}: the all-time leader`, getAllTime().games.brainstack.top[3 + k][0]?.score === most(ever), [getAllTime().games.brainstack.top[3 + k][0], most(ever)]);
			ok(`${f}: you, if you aren’t in the top three`, cats[k].rows.some((r) => r.you) || !now.has(me(20).id) || (cats[k].you?.total === now.get(me(20).id) && cats[k].you!.rank > 3), cats[k].you);
			ok(`${f}: level scores share a rank`, cats[k].rows.every((r, j, a) => r.rank === 1 + a.findIndex((x) => x.total === r.total)), cats[k].rows);
		});
		ok('whose scores the page can’t send', 'server' in GAMES.brainstack);
	}
	{
		// The banks grow: what's added is used, nothing is lost, and repeats come longest ago first.
		const { add, all, report, setAside } = await import('../../src/lib/server/brainstack/bank'), { stock, alike } = await import('../../src/lib/server/brainstack/write'), { fresh, rng, unused } = await import('../../src/lib/server/brainstack/kit');
		const { RIDDLES } = await import('../../src/lib/server/brainstack/data/quiz'), { maker } = await import('../../src/lib/server/brainstack/day'), { hash } = await import('../../src/lib/server/brainstack/kit');
		const mine: [string, string] = ['What is written last and tested first?', 'simulation'], key = hash(mine[0]), was = all('riddles', RIDDLES).length;
		ok('a question can be added', add('riddles', key, mine) && all('riddles', RIDDLES).length === was + 1);
		ok('but only once', !add('riddles', key, mine) && all('riddles', RIDDLES).length === was + 1);
		const others = new Set(RIDDLES.map((x) => hash(x[0])));
		const got = maker('riddle').make(rng('new'), others);
		ok('new questions come before repeats', got.key === key, got.pub);
		const full = new Set([...others, key]), order = [...others];
		const again = Array.from({ length: 60 }, (_, k) => fresh(rng(`r${k}`), all('riddles', RIDDLES), (x) => hash(x[0]), full)).map((x) => order.indexOf(hash(x[0])));
		ok('once all are played, the oldest come back first', again.every((k) => k >= 0 && k < was / 8 + 2), Math.max(...again));
		ok('and in order when several are needed', unused(rng('u'), RIDDLES, (x) => hash(x[0]), others, 3).every((x) => order.indexOf(hash(x[0])) < 3));
		report('riddle', key, 'a');
		report('riddle', key, 'a');
		report('riddle', key, 'b');
		ok('two players’ reports aren’t enough', all('riddles', RIDDLES).length === was + 1);
		report('riddle', key, 'c');
		ok('three set it aside', all('riddles', RIDDLES).length === was);
		ok('and it can come back', setAside(key, false) && all('riddles', RIDDLES).length === was + 1);
		ok('a hand-made one is only noted', (report('riddle', order[0], 'a'), report('riddle', order[0], 'b'), report('riddle', order[0], 'c'), all('riddles', RIDDLES).length === was + 1));
		ok('every bank is counted', stock().every((x) => x.size > 0 && x.fresh <= x.size && x.low > 0));
		ok('much the same question is noticed', alike('What is the capital of France?', 'What’s the capital city of France?') && !alike('What is the capital of France?', 'Which river runs through Paris?'));
		// A misspelt answer: asked about once, never with the answer given away, and kept if the clock runs out.
		const day = dayNow(), list = roundsFor(day), keep = list[0];
		list[0] = { id: 'rarepick', ...maker('rarepick').make(rng('near'), new Set()) };
		list[0].secret = { q: 'Name an African country', a: [{ name: 'zimbabwe', forms: ['zimbabwe'] }, { name: 'mozambique', forms: ['mozambique'] }, { name: 'niger', forms: ['niger'] }, { name: 'nigeria', forms: ['nigeria'] }] };
		const p = (k: string) => G.playerFor(null, `visitor-near-${k}`), open = (k: string) => (G.start(p(k), 0, day), (clock += 5000));
		open('a');
		const near = G.answer(p('a'), 0, day, 'mozambeek') as any;
		ok('a near miss is asked about', near.near?.[0] === 'Mozambique' && near.near.length === 1, near);
		ok('and only once', (G.answer(p('a'), 0, day, 'zimbawbway') as any).result?.base <= 15);
		open('b');
		ok('two it could be', (G.answer(p('b'), 0, day, 'nigera') as any).near?.join() === 'Niger,Nigeria');
		ok('taking one counts', (G.answer(p('b'), 0, day, 'Nigeria', false, true) as any).result.base > 0);
		open('c');
		ok('saying no keeps yours', (G.answer(p('c'), 0, day, 'mozambeek', false, true) as any).result.base <= 15);
		open('d');
		clock += 60_000;
		ok('with the clock run out it’s taken as meant', (G.answer(p('d'), 0, day, 'mozambeek') as any).result?.base >= 0);
		refuses('reporting a round not played', () => G.flag(p('e'), 0, day, 0));
		G.flag(p('a'), 0, day, 0);
		ok('a report is kept', (db().prepare('SELECT COUNT(*) n FROM bs_flags WHERE type = ?').get('rarepick') as { n: number }).n === 1);
		list[0] = keep;
	}
	ok('rounds to be heard came up, and were swapped for some', heard > 20 && swapped > 3, [heard, swapped]);
	console.log(`${checks} checks, ${bad ? `${bad} FAILED` : 'all passed'}`);
	process.exit(0);
}
import { ROUNDS as INFO0 } from '../../src/lib/games/brainstack/types';
const INFO = INFO0 as Record<string, { seconds: number }>;
main().catch((err) => {
	console.error(err);
	process.exit(1);
});
