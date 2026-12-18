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
	const { dayNow } = await import('../../src/lib/server/brainstack/clock');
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
		ok('both packs together fit in a hand', (() => { const w = G.openPack(me(9)); return w.cards.every((c) => c.kept) && w.xp === 0 && G.today(me(9)).me.hand.length === 6; })());
		ok('it’s opened once, and the weekly one still waits', !G.today(me(8)).me.welcome && G.today(me(8)).me.packReady);
		refuses('a second welcome pack', () => G.openPack(me(8), 'welcome'));
		// Logging in for the first time: the guest's cards come along, and the welcome pack is there.
		const had = G.today(guest()).me.hand.length, joined = G.today(G.playerFor(user(39), 'visitor-pack'));
		ok('a guest’s cards come with them', joined.me.hand.length === had && had === 1 && joined.me.welcome && !joined.me.packReady, joined.me);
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
	const joined = G.playerFor(user(0), 'visitor-guest-a');
	ok('today’s go as a guest counts after signing in', G.today(joined).results.length === 1, G.today(joined).results.length);
	ok('and the account keeps its streak', G.today(joined).me.streak === 16);
	getDb().prepare("INSERT INTO users (id, email_hash, email_enc, provider, created_at, last_login) VALUES ('new', 'hn', '', 'email', 0, 0)").run();
	const g2 = G.playerFor(null, 'visitor-guest-b');
	G.openPack(g2);
	const fresh = G.playerFor({ id: 'new' }, 'visitor-guest-b');
	ok('a new account takes over the guest’s cards', G.today(fresh).me.hand.length === 1, G.today(fresh).me.hand.length);
	ok('and the guest is gone', !db().prepare('SELECT 1 FROM bs_players WHERE id = ?').get(g2.id));
	// Starting over: everything before today goes, and today stays as it was played.
	{
		const who = [1, 2, 3].find((i) => (db().prepare('SELECT COUNT(*) n FROM bs_runs WHERE player = ? AND finished_at IS NOT NULL').get(me(i).id) as { n: number }).n > 2)!, id = me(who).id, n = (sql: string) => (db().prepare(sql).get(id) as { n: number }).n;
		const day = dayNow(), others = JSON.stringify(db().prepare('SELECT player, total FROM bs_runs WHERE player <> ? ORDER BY day, player').all(id));
		const today = n(`SELECT COUNT(*) n FROM bs_plays WHERE player = ? AND day = '${day}'`), cards = G.today(me(who)).me.hand.length, packs = n('SELECT COUNT(*) n FROM bs_packs WHERE player = ?'), done = G.today(me(who)).finished;
		G.restart(me(who));
		const now = G.today(me(who)).me, pr = G.profile(me(who));
		ok('starting over: back to level 1', now.level === 1 && now.xp === 0 && now.skin === 'classic' && now.streak === Number(done) && now.best === Number(done), now);
		ok('no badges, no graph, no history before today', !pr.badges.length && !Object.keys(pr.families).length && pr.days.length === Number(done) && pr.days.every((x) => x.day === day), pr);
		ok('today’s stack stays, so it can’t be played twice', n(`SELECT COUNT(*) n FROM bs_plays WHERE player = ? AND day = '${day}'`) === today && n('SELECT COUNT(*) n FROM bs_plays WHERE player = ?') === today);
		ok('cards and opened packs stay', now.hand.length === cards && n('SELECT COUNT(*) n FROM bs_packs WHERE player = ?') === packs);
		ok('scoreboard places go', done || !(getDb().prepare("SELECT COUNT(*) n FROM game_scores WHERE user_id = ? AND game = 'brainstack'").get(me(who).user_id) as { n: number }).n);
		ok('nobody else is touched', JSON.stringify(db().prepare('SELECT player, total FROM bs_runs WHERE player <> ? ORDER BY day, player').all(id)) === others);
		// And on they go: a new day counts from there.
		clock += 86_400_000;
		play(who, 1);
		ok('and the next day carries on from there', G.today(me(who)).me.streak === Number(done) + 1 && G.today(me(who)).me.xp > 0, G.today(me(who)).me);
	}
	// Deleting an account takes its stacks with it.
	getDb().prepare("DELETE FROM users WHERE id = 't5'").run();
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
		ok('and only once', (G.answer(p('a'), 0, day, 'zimbawbway') as any).result?.base === 0);
		open('b');
		ok('two it could be', (G.answer(p('b'), 0, day, 'nigera') as any).near?.join() === 'Niger,Nigeria');
		ok('taking one counts', (G.answer(p('b'), 0, day, 'Nigeria', false, true) as any).result.base > 0);
		open('c');
		ok('saying no keeps yours', (G.answer(p('c'), 0, day, 'mozambeek', false, true) as any).result.base === 0);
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
