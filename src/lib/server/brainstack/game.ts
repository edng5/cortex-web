// Brainstack, as it's played: starting a round, marking an answer, cards, streaks, the curve,
// packs, leagues and badges. The browser only ever shows what this says.
import crypto from 'node:crypto';
import { decrypt, keysConfigured } from '$lib/server/crypto';
import { getPlayerName } from '$lib/server/player-name';
import { report } from './bank';
import { MILES, tell } from './events';
import { judge, rulingOf, widen } from './judge';
import type { Brain } from './brain';
import { befriend, friends as areFriends, pidOf, unseen } from './social';
import { isWord } from './rounds/words';
import { clearScores, maskEmail, submitScore } from '$lib/server/scores';
import {
	BADGES, CAPSTONE_WORTH, CARDS, CARD_XP, type Card, type CardId, FAMILY_IDS, type Family, type FinishInfo, HAND_MAX, LEAGUES, type Me, PER_DAY, ROUNDS, type RoundId, type RoundResult, SKINS, type Standing, type StartedRound, type Strengths, type Today, gradeFor, info, isA, levelOf, packSize
} from '$lib/games/brainstack/types';
import { addDays, dayNow, dayOf, daysBetween, resetAt, stackNo, startOf, weekOf } from './clock';
import { type DayRound, maker, practiceIds, practiceRound, roundsFor, sample, warm } from './day';
import { type Crowd, type Scored, plain } from './kit';
import { db } from './store';

export class Refused extends Error {}
const no = (msg: string): never => {
	throw new Refused(msg);
};

// ── Who's playing ──
export interface Player { id: string; user_id: string | null; xp: number; streak: number; best: number; last_day: string | null; days: number; skin: string; bonus: number; tier: number; code: string | null; fresh_at?: number | null; pid?: string | null; hidden?: number; anon?: number; seen_at?: number | null }
const guestId = (vid: string) => `g:${crypto.createHash('sha256').update(vid).digest('hex').slice(0, 32)}`;
export const getPlayer = (id: string) => db().prepare('SELECT * FROM bs_players WHERE id = ?').get(id) as Player | undefined;

/** A month's days, first to just past the last. */
const span = (month: string) => [`${month}-01`, `${month}-32`] as const;
/** A finished day, onto the games menu's scoreboard (accounts only, like every game there). */
function toBoards(p: Player, day: string) {
	const run = runOf(day, p.id);
	if (!p.user_id || !run?.finished_at) return;
	const month = day.slice(0, 7);
	submitScore(p.user_id, 'brainstack', 1, run.total!, null, { month });
	submitScore(p.user_id, 'brainstack', 2, p.streak, null, { month });
	// Each category: the points made in it, adding up over the month (and for good).
	const sums = db().prepare('SELECT x.family, SUM(x.score) ever, SUM(CASE WHEN x.day >= ? AND x.day < ? THEN x.score ELSE 0 END) month FROM bs_plays x JOIN bs_runs r ON r.day = x.day AND r.player = x.player WHERE x.player = ? AND r.finished_at IS NOT NULL AND x.family IS NOT NULL GROUP BY x.family').all(...span(month), p.id) as { family: Family; ever: number; month: number }[];
	for (const s of sums) if (FAMILY_IDS.includes(s.family)) submitScore(p.user_id, 'brainstack', 3 + FAMILY_IDS.indexOf(s.family), s.month, null, { month, ever: s.ever });
}

/** `keep` false: only looking, so a new guest isn't saved yet (most visitors never play). */
export function playerFor(user: { id: string } | null, vid: string, keep = true): Player {
	const d = db();
	const guest = getPlayer(guestId(vid));
	if (!user) {
		if (guest) return guest;
		if (!keep) return { id: guestId(vid), user_id: null, xp: 0, streak: 0, best: 0, last_day: null, days: 0, skin: 'classic', bonus: 0, tier: 0, code: null };
		d.prepare('INSERT OR IGNORE INTO bs_players (id, created_at) VALUES (?, ?)').run(guestId(vid), Date.now());
		return getPlayer(guestId(vid))!;
	}
	const id = `u:${user.id}`;
	const had = getPlayer(id);
	if (!had) {
		// First time signed in: what this browser did as a guest becomes the account's.
		if (guest) d.prepare('UPDATE bs_players SET id = ?, user_id = ? WHERE id = ?').run(id, user.id, guest.id);
		else d.prepare('INSERT OR IGNORE INTO bs_players (id, user_id, created_at) VALUES (?, ?, ?)').run(id, user.id, Date.now());
		toBoards(getPlayer(id)!, dayNow());
		return getPlayer(id)!;
	}
	// Played today as a guest, then signed in: that's today's go (no second look at the answers).
	if (guest) {
		const day = dayNow();
		const theirs = runOf(day, guest.id);
		if (theirs && !runOf(day, id)) {
			d.transaction(() => {
				d.prepare('UPDATE bs_runs SET player = ? WHERE day = ? AND player = ?').run(id, day, guest.id);
				d.prepare('UPDATE bs_plays SET player = ? WHERE day = ? AND player = ?').run(id, day, guest.id);
				if (theirs.finished_at) keepStreak(getPlayer(id)!, day);
			})();
			toBoards(getPlayer(id)!, day);
			return getPlayer(id)!;
		}
	}
	return had;
}

// ── The curve ──
interface Run { day: string; player: string; started_at: number; finished_at: number | null; total: number | null; card: string | null; top_pct: number | null; grade: string | null; rank: number | null; players: number | null }
interface Play { day: string; player: string; i: number; started_at: number; ends_at: number; done_at: number | null; card: CardId | null; first: string | null; steps: string | null; quiet: number; peeks: number; base: number | null; speed: number | null; score: number | null; left_frac: number | null; detail: string | null }
const playsOf = (day: string, p: string) => db().prepare('SELECT * FROM bs_plays WHERE day = ? AND player = ? ORDER BY i').all(day, p) as Play[];
/** The round as this player has it: the quiet one, if they couldn't listen. */
const roundOf = (pl: { day: string; i: number; quiet: number }): DayRound => {
	const r = roundsFor(pl.day)[pl.i];
	return pl.quiet && r.quiet ? r.quiet : r;
};
export const runOf = (day: string, p: string) => db().prepare('SELECT * FROM bs_runs WHERE day = ? AND player = ?').get(day, p) as Run | undefined;

/** Before many have played, the curve leans on this estimate, counted as 20 players. */
const PRIOR = 20, MEAN = 372, SPREAD = 92;
const ENOUGH = 30;
/** Share of a bell curve below x. */
const below = (x: number, mean: number, sd: number) => {
	const z = (x - mean) / sd, t = 1 / (1 + 0.2316419 * Math.abs(z));
	const p = 0.3989423 * Math.exp((-z * z) / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
	return z > 0 ? 1 - p : p;
};
export function standing(day: string, total: number, self: string): Standing {
	const c = db().prepare('SELECT COUNT(*) n, SUM(total > ?) above, SUM(total = ? AND player <> ?) level FROM bs_runs WHERE day = ? AND finished_at IS NOT NULL').get(total, total, self, day) as { n: number; above: number | null; level: number | null };
	const n = Math.max(1, c.n), above = c.above ?? 0, level = c.level ?? 0;
	// The estimate fades out as real players come in.
	const prior = PRIOR * Math.max(0, 1 - n / (ENOUGH * 4));
	// (Rounded before grading, so the grade always matches the figure shown.)
	const topPct = Math.round(Math.max(0.5, Math.min(100, (100 * (above + level / 2 + prior * (1 - below(total, MEAN, SPREAD)) + 0.5)) / (n + prior))) * 10) / 10;
	const totals = (db().prepare('SELECT total FROM bs_runs WHERE day = ? AND finished_at IS NOT NULL LIMIT 4000').all(day) as { total: number }[]).map((x) => x.total);
	const curve = Array.from({ length: 36 }, (_, k) => {
		const x = (k + 0.5) * 20, g = (m: number, sd: number) => Math.exp(-((x - m) ** 2) / (2 * sd * sd)) / sd;
		return prior * g(MEAN, SPREAD) + totals.reduce((a, t) => a + g(t, 34), 0);
	});
	const top = Math.max(...curve);
	return { total, topPct, grade: gradeFor(topPct), rank: above + 1, players: n, estimated: n < ENOUGH, curve: curve.map((v) => Math.round((v / top) * 1000) / 1000) };
}
/** How many of a round's players a score usually beats, before enough have played to say. Speed
    counts, and a perfect round is rare: 97 in 100 fall short of one, and most of the rest are slower. */
const usually = (base: number, speed: number) => (base >= 100 ? 0.97 + 0.0025 * Math.min(10, speed) : Math.min(0.96, below(base + speed, 59, 31)));
/** Share of players beaten in one round (points and speed, cards aside), and whether nobody has done better. */
function beat(day: string, i: number, base: number, speed: number, self: string): { beat: number; top: boolean } {
	const v = base + speed;
	const c = db().prepare('SELECT COUNT(*) n, SUM(base + speed < ?) less, SUM(base + speed = ?) level FROM bs_plays WHERE day = ? AND i = ? AND done_at IS NOT NULL AND player <> ?').get(v, v, day, i, self) as { n: number; less: number | null; level: number | null };
	const less = c.less ?? 0, level = c.level ?? 0;
	return { beat: Math.min(99, Math.round((100 * (less + level / 2 + PRIOR * usually(base, speed))) / (c.n + PRIOR))), top: base >= 80 && c.n > 0 && less + level === c.n };
}

// ── Streaks ──
const shieldsOf = (p: string) => (db().prepare("SELECT COUNT(*) n FROM bs_cards WHERE player = ? AND kind = 'shield' AND used_day IS NULL AND waiting = 0").get(p) as { n: number }).n;
/** The streak as it stands today: missed days can still be covered by shields. */
export function streakNow(p: Player, day: string): { streak: number; need: number } {
	if (!p.last_day) return { streak: 0, need: 0 };
	const missed = daysBetween(p.last_day, day) - 1;
	if (missed <= 0) return { streak: p.streak, need: 0 };
	return missed <= shieldsOf(p.id) ? { streak: p.streak, need: missed } : { streak: 0, need: 0 };
}
/** Today is finished: the streak goes up (using shields for missed days), or starts again. */
function keepStreak(p: Player, day: string): { streak: number; shieldUsed: boolean } {
	if (p.last_day === day) return { streak: p.streak, shieldUsed: false };
	const { streak, need } = streakNow(p, day);
	if (need) db().prepare("UPDATE bs_cards SET used_day = ? WHERE id IN (SELECT id FROM bs_cards WHERE player = ? AND kind = 'shield' AND used_day IS NULL AND waiting = 0 ORDER BY id LIMIT ?)").run(day, p.id, need);
	const next = streak + 1;
	db().prepare('UPDATE bs_players SET streak = ?, best = MAX(best, ?), last_day = ?, days = days + 1 WHERE id = ?').run(next, next, day, p.id);
	return { streak: next, shieldUsed: need > 0 };
}
/** Days in a row at A− or better, up to yesterday (and today, so far). */
function aStreak(p: string, day: string, today: string | null): number {
	const rows = db().prepare('SELECT day, grade FROM bs_runs WHERE player = ? AND day < ? AND grade IS NOT NULL ORDER BY day DESC LIMIT 400').all(p, day) as { day: string; grade: string }[];
	let n = isA(today) ? 1 : 0, want = addDays(day, -1);
	if (today && !n) return 0;
	for (const r of rows) {
		if (r.day !== want || !isA(r.grade)) break;
		n++;
		want = addDays(want, -1);
	}
	return n;
}

// ── Leagues: up to 30 players at the same level, a new table every Monday ──
const GROUP = 30;
const moves = (n: number) => (n >= 15 ? { up: 5, down: 5 } : { up: Math.ceil(n / 3), down: n >= 6 ? Math.floor(n / 4) : 0 });
function table(week: string, tier: number, grp: number): { player: string; points: number; days: number }[] {
	return db()
		.prepare(`SELECT l.player, COALESCE(SUM(r.total), 0) points, COUNT(r.total) days FROM bs_leagues l
			LEFT JOIN bs_runs r ON r.player = l.player AND r.finished_at IS NOT NULL AND r.day >= ? AND r.day < ?
			WHERE l.week = ? AND l.tier = ? AND l.grp = ? GROUP BY l.player ORDER BY points DESC, days DESC, l.player`)
		.all(week, addDays(week, 7), week, tier, grp) as { player: string; points: number; days: number }[];
}
function joinLeague(p: Player, day: string) {
	if (!p.user_id) return;
	const d = db(), week = weekOf(day);
	if (d.prepare('SELECT 1 FROM bs_leagues WHERE week = ? AND player = ?').get(week, p.id)) return;
	const open = d.prepare('SELECT grp, COUNT(*) n FROM bs_leagues WHERE week = ? AND tier = ? GROUP BY grp ORDER BY grp DESC LIMIT 1').get(week, p.tier) as { grp: number; n: number } | undefined;
	d.prepare('INSERT INTO bs_leagues (week, player, tier, grp) VALUES (?, ?, ?, ?)').run(week, p.id, p.tier, !open ? 1 : open.n < GROUP ? open.grp : open.grp + 1);
}

// ── Closing days and weeks ──
/** Days that are over: everyone's final rank and grade. Then, after Sunday, the leagues move. */
function closeOld(today: string) {
	const d = db();
	const open = d.prepare('SELECT day FROM bs_days WHERE day < ? AND closed = 0 ORDER BY day').all(today) as { day: string }[];
	for (const { day } of open) {
		d.transaction(() => {
			const runs = d.prepare('SELECT player, total FROM bs_runs WHERE day = ? AND finished_at IS NOT NULL').all(day) as { player: string; total: number }[];
			for (const r of runs) {
				const s = standing(day, r.total, r.player);
				d.prepare('UPDATE bs_runs SET top_pct = ?, grade = ?, rank = ?, players = ? WHERE day = ? AND player = ?').run(s.topPct, s.grade, s.rank, s.players, day, r.player);
				if (s.grade === 'A+' && badge(r.player, 'aplus', day)) tell(r.player, 'badge', day, { badges: ['aplus'] });
				if (s.rank <= 3 && s.players >= 5) tell(r.player, 'podium', day, { rank: s.rank, players: s.players });
			}
			d.prepare('UPDATE bs_days SET closed = 1 WHERE day = ?').run(day);
		})();
	}
	const weeks = d.prepare('SELECT DISTINCT week FROM bs_leagues WHERE week < ? AND moved IS NULL').all(weekOf(today)) as { week: string }[];
	for (const w of weeks) {
		const groups = d.prepare('SELECT DISTINCT tier, grp FROM bs_leagues WHERE week = ?').all(w.week) as { tier: number; grp: number }[];
		d.transaction(() => {
			for (const g of groups) {
				const t = table(w.week, g.tier, g.grp);
				const { up, down } = moves(t.length);
				t.forEach((row, k) => {
					const by = k < up && g.tier < LEAGUES.length - 1 ? 1 : k >= t.length - down && g.tier > 0 ? -1 : 0;
					d.prepare('UPDATE bs_leagues SET moved = ? WHERE week = ? AND player = ?').run(by, w.week, row.player);
					d.prepare('UPDATE bs_players SET tier = ? WHERE id = ?').run(g.tier + by, row.player);
					if (by > 0 && row.days) tell(row.player, 'league', addDays(w.week, 6), { tier: g.tier + by });
				});
			}
		})();
	}
}
let closedFor = '';
export function tidy() {
	const day = dayNow();
	if (closedFor === day) return;
	closeOld(day);
	// Rounds finished before categories were kept with them.
	for (const x of db().prepare('SELECT day, player, i, quiet FROM bs_plays WHERE done_at IS NOT NULL AND family IS NULL LIMIT 2000').all() as { day: string; player: string; i: number; quiet: number }[]) db().prepare('UPDATE bs_plays SET family = ? WHERE day = ? AND player = ? AND i = ?').run(info(roundOf(x).id).family, x.day, x.player, x.i);
	closedFor = day;
}

// ── Badges ──
const badge = (p: string, b: string, day: string) => db().prepare('INSERT OR IGNORE INTO bs_badges (player, badge, day) VALUES (?, ?, ?)').run(p, b, day).changes > 0;

// ── What a player sees ──
const handOf = (p: string, waiting = 0): Card[] => db().prepare("SELECT id, kind FROM bs_cards WHERE player = ? AND used_day IS NULL AND waiting = ? ORDER BY CASE kind WHEN 'fresh' THEN -1 WHEN 'pass' THEN 0 WHEN 'peek' THEN 1 WHEN 'hint' THEN 2 ELSE 3 END, id").all(p, waiting) as Card[];
export function nameOf(p: { id: string; user_id: string | null }): string {
	// (A number of their own, always the same, so one guest can be told from another.)
	if (!p.user_id) return `Guest ${1000 + (parseInt(crypto.createHash('sha256').update(`name:${p.id}`).digest('hex').slice(0, 8), 16) % 9000)}`;
	const n = getPlayerName(p.user_id);
	if (n) return n;
	const u = db().prepare('SELECT email_enc FROM users WHERE id = ?').get(p.user_id) as { email_enc: string } | undefined;
	try {
		return u && keysConfigured() ? maskEmail(decrypt(u.email_enc)) : 'Player';
	} catch {
		return 'Player';
	}
}
/** What other players see: a name, unless they've turned it off (their friends still do). */
export const seenAs = (x: Player, by: Player) => (x.anon && !areFriends(by.id, x.id) ? 'Anonymous' : nameOf(x));
function me(p: Player, day: string, today: string | null): Me {
	const { streak } = streakNow(p, day);
	const week = weekOf(day);
	const lg = db().prepare('SELECT tier FROM bs_leagues WHERE week = ? AND player = ?').get(week, p.id) as { tier: number } | undefined;
	const tier = lg?.tier ?? p.tier;
	return {
		signedIn: !!p.user_id, name: p.user_id ? getPlayerName(p.user_id) : null, streak, best: p.best, aStreak: aStreak(p.id, day, today), safe: p.last_day === day, shields: shieldsOf(p.id),
		xp: p.xp, ...levelOf(p.xp), days: p.days, skin: p.skin, hand: handOf(p.id), waiting: handOf(p.id, 1), packReady: !db().prepare('SELECT 1 FROM bs_packs WHERE player = ? AND week = ?').get(p.id, week), nextPackAt: startOf(addDays(week, 7)), bonusCards: p.bonus,
		welcome: !!p.user_id && !db().prepare('SELECT 1 FROM bs_packs WHERE player = ? AND week = ?').get(p.id, WELCOME),
		league: p.user_id ? { tier, name: LEAGUES[tier] } : null, news: unseen(p), private: !!p.hidden, anon: !!p.anon
	};
}
function resultOf(id: RoundId, pl: Play, day: string, p: string): RoundResult {
	const d = JSON.parse(pl.detail!) as Partial<RoundResult>;
	const out: RoundResult = { i: pl.i, id, base: pl.base!, speed: pl.speed!, score: pl.score!, card: pl.card, you: d.you ?? '', best: d.best ?? '', note: d.note, reveal: d.reveal, ...beat(day, pl.i, pl.base!, pl.speed ?? 0, p) };
	if (info(id).ui === 'pin') {
		const pins = db().prepare('SELECT lat, lon FROM bs_plays WHERE day = ? AND i = ? AND lat IS NOT NULL AND player <> ? ORDER BY done_at DESC LIMIT 200').all(day, pl.i, p) as { lat: number; lon: number }[];
		out.crowd = { pins: pins.map((x) => [x.lat, x.lon]), total: pins.length };
	}
	return out;
}
const playersToday = (day: string) => (db().prepare('SELECT COUNT(*) n FROM bs_runs WHERE day = ? AND finished_at IS NOT NULL').get(day) as { n: number }).n;

export function today(p: Player): Today {
	tidy();
	settle(p.id);
	const day = dayNow();
	const rounds = roundsFor(day);
	warm();
	const plays = playsOf(day, p.id), run = runOf(day, p.id);
	const results = plays.filter((x) => x.done_at).map((x) => resultOf(roundOf(x).id, x, day, p.id));
	const st = run?.finished_at ? standing(day, run.total!, p.id) : null;
	const y = runOf(addDays(day, -1), p.id);
	return {
		day, no: stackNo(day), resetsAt: resetAt(day), now: Date.now(),
		// Only the families are told in advance, and not the Capstone's; then each round as it comes up.
		lineup: rounds.map((r, i) => {
			const pl = plays.find((x) => x.i === i), id = pl ? roundOf(pl).id : r.id;
			return i <= results.length ? { family: info(id).family, id } : { family: i === PER_DAY - 1 ? null : info(id).family };
		}),
		results, openRound: plays.find((x) => !x.done_at)?.i ?? null, finished: !!run?.finished_at, standing: st, cardUsed: !!run?.card,
		me: me(p, day, st?.grade ?? null), players: playersToday(day),
		yesterday: y?.grade ? { grade: y.grade, rank: y.rank!, players: y.players!, total: y.total! } : null
	};
}

// ── Playing ──
/** Three, two, one: the player has pressed Play, and the clock starts after this. */
const INTRO = 1900;
/** Slack for slow connections once the clock runs out. */
const GRACE = 4000;

const stepsOf = (pl: Play): unknown[] => (pl.steps ? (JSON.parse(pl.steps) as unknown[]) : []);
function started(r: ReturnType<typeof roundsFor>[number], pl: Play): StartedRound {
	const m = maker(r.id);
	return {
		i: pl.i, id: r.id, endsAt: pl.ends_at, now: Date.now(), seconds: info(r.id).seconds + (pl.card === 'time' ? 15 : 0), puzzle: r.pub, card: pl.card,
		hint: pl.card === 'hint' ? (m.hint?.(r.secret, r.pub) ?? 'Trust your first instinct.') : undefined,
		peeks: pl.card === 'peek' ? 3 - pl.peeks : undefined,
		retry: pl.first ? { base: (JSON.parse(pl.first) as { s: Scored }).s.base, waiting: pl.ends_at < Date.now() } : undefined,
		steps: m.step ? stepsOf(pl) : undefined
	};
}
/** `quiet`: this player can't listen, so a round that has to be heard is swapped for its quiet one. */
export function start(p: Player, i: number, day: string, quiet = false): StartedRound | { again: RoundResult } {
	if (day !== dayNow()) no('A new stack has started. Reload to play it.');
	const rounds = roundsFor(day), plays = playsOf(day, p.id);
	const had = plays.find((x) => x.i === i);
	if (had?.done_at) return { again: resultOf(roundOf(had).id, had, day, p.id) };
	if (had) return started(roundOf(had), had);
	if (i !== plays.filter((x) => x.done_at).length || i >= PER_DAY || plays.some((x) => !x.done_at)) no('Rounds are played in order.');
	const now = Date.now(), swap = quiet && !!rounds[i].quiet, r = swap ? rounds[i].quiet! : rounds[i];
	db().transaction(() => {
		db().prepare('INSERT OR IGNORE INTO bs_runs (day, player, started_at) VALUES (?, ?, ?)').run(day, p.id, now);
		db().prepare('INSERT OR IGNORE INTO bs_plays (day, player, i, started_at, ends_at, quiet) VALUES (?, ?, ?, ?, ?, ?)').run(day, p.id, i, now, now + INTRO + info(r.id).seconds * 1000, swap ? 1 : 0);
	})();
	return started(r, openPlay(p, i, day));
}
function openPlay(p: Player, i: number, day: string): Play {
	// (A round begun just before the reset can still be finished just after.)
	if (day !== dayNow() && day !== addDays(dayNow(), -1)) no('That day is over.');
	const pl = playsOf(day, p.id).find((x) => x.i === i);
	if (!pl) throw new Refused('Start the round first.');
	if (pl.done_at) throw new Refused('That round is finished.');
	return pl;
}
const crowdOf = (day: string, i: number): Crowd => {
	const total = (db().prepare('SELECT COALESCE(SUM(n), 0) n FROM bs_crowd WHERE day = ? AND i = ?').get(day, i) as { n: number }).n;
	const q = db().prepare('SELECT n FROM bs_crowd WHERE day = ? AND i = ? AND key = ?');
	return { total, count: (k) => (q.get(day, i, k) as { n: number } | undefined)?.n ?? 0 };
};

function finishRound(p: Player, pl: Play, s: Scored, left: number): RoundResult {
	const d = db(), id = roundOf(pl).id;
	const speed = s.noSpeed || s.base < 40 ? 0 : Math.round(s.base * 0.1 * left);
	const worth = (pl.i === PER_DAY - 1 ? CAPSTONE_WORTH : 1) * (pl.card === 'double' ? 2 : 1);
	d.transaction(() => {
		d.prepare('UPDATE bs_plays SET done_at = ?, base = ?, speed = ?, score = ?, left_frac = ?, lat = ?, lon = ?, detail = ?, family = ? WHERE day = ? AND player = ? AND i = ?').run(
			Date.now(), s.base, speed, Math.round((s.base + speed) * worth), left, s.pin?.[0] ?? null, s.pin?.[1] ?? null, JSON.stringify({ you: s.you, best: s.best, note: s.note, reveal: s.reveal }), info(id).family, pl.day, p.id, pl.i
		);
		if (s.crowdKey) d.prepare('INSERT INTO bs_crowd (day, i, key, n) VALUES (?, ?, ?, 1) ON CONFLICT(day, i, key) DO UPDATE SET n = n + 1').run(pl.day, pl.i, s.crowdKey.slice(0, 40));
		if (pl.card === 'pass') return;
		const full = s.base >= 100;
		const won = [s.badge, full && 'perfect', full && pl.i === PER_DAY - 1 && 'capstone', full && info(id).family === 'logic' && 'logic', s.base >= 90 && left > 0.5 && !s.noSpeed && 'quick'];
		for (const b of won) if (b && b in BADGES) badge(p.id, b, pl.day);
	})();
	return resultOf(id, playsOf(pl.day, p.id).find((x) => x.i === pl.i)!, pl.day, p.id);
}

export type Answered = { result: RoundResult; next?: RoundId; finish?: FinishInfo } | { retry: { base: number; you: string } } | { near: string[] };
/** A misspelt answer, as it was probably meant (none, one, or two it could be). Not for real words: those are just other answers, and saying so would help. */
function meant(r: DayRound, value: unknown): string[] {
	const typed = typeof value === 'string' ? value.slice(0, 60).trim() : '';
	return typed && !isWord(plain(typed)) ? (maker(r.id).near?.(r.secret, typed) ?? []) : [];
}
let widened = '';
/** Once a day: more answers for today's and tomorrow's questions, if they came without. */
export function keepWide(b: Brain | null) {
	const day = dayNow();
	if (!b?.key || widened === day) return;
	widened = day;
	const set = db().prepare('SELECT rounds FROM bs_days WHERE day IN (?, ?)').all(day, addDays(day, 1)) as { rounds: string }[];
	void widen(b, set.flatMap((x) => JSON.parse(x.rounds) as DayRound[]));
}
/**
 * Before an answer is marked: if it isn't on the round's list, have it looked at. The time that takes
 * isn't the player's (`answer` is told when theirs came in).
 */
export async function consider(b: Brain | null, p: Player, i: number, day: string, value: unknown, sure = false) {
	const pl = playsOf(day, p.id).find((x) => x.i === i && !x.done_at);
	// (Not if they'll be asked "Did you mean…?" first.)
	if (pl && (sure || !meant(roundOf(pl), value).length)) await judge(b, roundOf(pl), value);
}
export function answer(p: Player, i: number, day: string, value: unknown, keep = false, sure = false, now = Date.now()): Answered {
	const pl = openPlay(p, i, day), r = roundOf(pl);
	const left = Math.max(0, Math.min(1, (pl.ends_at - now) / (info(r.id).seconds * 1000)));
	const first = pl.first ? (JSON.parse(pl.first) as { s: Scored; left: number }) : null;
	let s: Scored, frac = left;
	if (first && keep) {
		s = first.s;
		frac = first.left;
	} else {
		// Far too late (the page was closed, say): nothing was answered.
		const late = now > pl.ends_at + GRACE;
		// "Did you mean…?", once a round. With the clock run out there's no asking: it's taken as meant.
		const better = late || sure ? [] : meant(r, value);
		if (better.length && now >= pl.ends_at - 400) value = better[0];
		else if (better.length && !pl.steps) {
			db().prepare("UPDATE bs_plays SET steps = '[]' WHERE day = ? AND player = ? AND i = ?").run(day, p.id, i);
			return { near: better };
		}
		s = maker(r.id).score(r.secret, late ? undefined : value, { left, crowd: crowdOf(day, i), pub: r.pub, steps: stepsOf(pl), ruling: rulingOf(r, value) });
		if (pl.card === 'second' && !first && s.base < 100 && !late) {
			db().prepare('UPDATE bs_plays SET first = ?, ends_at = ? WHERE day = ? AND player = ? AND i = ?').run(JSON.stringify({ s, left }), now, day, p.id, i);
			return { retry: { base: s.base, you: s.you } };
		}
		if (first && first.s.base >= s.base) {
			s = { ...first.s, note: 'Your first try was the better one.' };
			frac = first.left;
		}
	}
	const result = finishRound(p, pl, s, frac);
	return { result, next: roundsFor(day)[i + 1]?.id, finish: i === PER_DAY - 1 ? finishDay(p, day) : undefined };
}
/** A player says there's a mistake in a question of a round they've finished (`n`: which one). */
export function flag(p: Player, i: number, day: string, n: number) {
	const pl = playsOf(day, p.id).find((x) => x.i === i && x.done_at);
	if (!pl) throw new Refused('Finish the round first.');
	const r = roundOf(pl), keys = r.key.split('+');
	report(r.id, keys[n] ?? keys[0], p.id);
}
/** One guess, in a round played a guess at a time. */
export function step(p: Player, i: number, day: string, input: unknown): { step: unknown } {
	const pl = openPlay(p, i, day), r = roundOf(pl), m = maker(r.id);
	if (!m.step) throw new Refused('That round isn’t played that way.');
	if (Date.now() > pl.ends_at + 1500) throw new Refused('Time’s up.');
	const past = stepsOf(pl), got = m.step(r.secret, past, input);
	if ('error' in got) throw new Refused(got.error);
	db().prepare('UPDATE bs_plays SET steps = ? WHERE day = ? AND player = ? AND i = ?').run(JSON.stringify([...past, got.step]), day, p.id, i);
	return got;
}
/** Second Chance: go again, with a fresh clock. */
export function again(p: Player, i: number, day: string): StartedRound {
	const pl = openPlay(p, i, day);
	if (!pl.first) no('Nothing to try again.');
	const r = roundOf(pl);
	db().prepare('UPDATE bs_plays SET ends_at = ?, steps = NULL WHERE day = ? AND player = ? AND i = ?').run(Date.now() + 600 + info(r.id).seconds * 1000, day, p.id, i);
	return started(r, openPlay(p, i, day));
}

function finishDay(p: Player, day: string): FinishInfo {
	const d = db();
	const plays = playsOf(day, p.id);
	const total = plays.reduce((a, x) => a + (x.score ?? 0), 0);
	let out!: FinishInfo, top: number | null = null;
	d.transaction(() => {
		d.prepare('UPDATE bs_runs SET finished_at = ?, total = ? WHERE day = ? AND player = ?').run(Date.now(), total, day, p.id);
		joinLeague(p, day);
		const { streak, shieldUsed } = keepStreak(getPlayer(p.id)!, day);
		const xp = 60 + Math.round(total / 4) + Math.min(streak, 30) * 2;
		d.prepare('UPDATE bs_players SET xp = xp + ? WHERE id = ?').run(xp, p.id);
		const st = standing(day, total, p.id), run = runOf(day, p.id)!;
		badge(p.id, 'first', day);
		for (const [b, ok] of [
			['streak7', streak >= 7], ['streak30', streak >= 30], ['streak100', streak >= 100], ['streak365', streak >= 365],
			['fivehundred', total >= 500],
			['three', plays.filter((x) => (x.base ?? 0) >= 95 && x.card !== 'pass').length >= 3],
			['clean', st.topPct <= 10 && !run.card],
			['a5', aStreak(p.id, day, st.grade) >= 5]
		] as [string, boolean][]) if (ok) badge(p.id, b, day);
		const past = d.prepare('SELECT day, i, quiet FROM bs_plays WHERE player = ? AND done_at IS NOT NULL ORDER BY day DESC LIMIT 60').all(p.id) as { day: string; i: number; quiet: number }[];
		if (new Set(past.map((x) => info(roundOf(x).id).family)).size === 6) badge(p.id, 'allsix', day);
		// Every day of the week played: an extra card in the next pack.
		const week = weekOf(day);
		const n = (d.prepare('SELECT COUNT(*) n FROM bs_runs WHERE player = ? AND finished_at IS NOT NULL AND day >= ? AND day < ?').get(p.id, week, addDays(week, 7)) as { n: number }).n;
		if (n === 7) d.prepare('UPDATE bs_players SET bonus = 1 WHERE id = ?').run(p.id);
		const before = levelOf(p.xp).level, after = levelOf(p.xp + xp).level;
		top = (d.prepare('SELECT MAX(total) t FROM bs_runs WHERE player = ? AND finished_at IS NOT NULL AND day <> ?').get(p.id, day) as { t: number | null }).t;
		out = {
			standing: st, xp, levelUp: after > before ? after : null, skin: SKINS.find((s) => s.level > before && s.level <= after)?.name ?? null, streak, shieldUsed,
			badges: (d.prepare('SELECT badge FROM bs_badges WHERE player = ? AND day = ?').all(p.id, day) as { badge: string }[]).map((x) => x.badge).filter((b) => b !== 'epic')
		};
	})();
	toBoards(getPlayer(p.id)!, day);
	// For the feed, if there's anything to show for it.
	const best = top !== null && total > top, mile = MILES.has(out.streak);
	if (best || mile || out.levelUp || out.badges.length || total >= 500 || isA(out.standing.grade)) tell(p, 'day', day, { ...(best ? { best } : {}), ...(mile ? { streak: out.streak } : {}), ...(out.levelUp ? { level: out.levelUp, ...(out.skin ? { skin: out.skin } : {}) } : {}), ...(out.badges.length ? { badges: out.badges } : {}) });
	return out;
}

// ── Cards ──
export function useCard(p: Player, i: number, day: string, cardId: number): { round?: StartedRound; result?: RoundResult; next?: RoundId; finish?: FinishInfo } {
	const pl = openPlay(p, i, day), r = roundOf(pl);
	if (runOf(day, p.id)?.card) no('One card a day. You’ve used today’s.');
	if (pl.first || Date.now() > pl.ends_at) no('Too late for a card in this round.');
	const card = db().prepare('SELECT id, kind FROM bs_cards WHERE id = ? AND player = ? AND used_day IS NULL AND waiting = 0').get(cardId, p.id) as Card | undefined;
	if (!card) throw new Refused('You don’t have that card.');
	if (card.kind === 'shield') no('Streak Shields work by themselves.');
	if (card.kind === 'fresh') no('Use a Fresh Start from your cards on the home screen.');
	if (card.kind === 'peek' && !maker(r.id).peek) no('Crowd Peek works in rounds where other players’ answers count.');
	if (card.kind === 'hint' && !maker(r.id).hint) no('There’s no hint for this round.');
	db().transaction(() => {
		db().prepare('UPDATE bs_cards SET used_day = ? WHERE id = ?').run(day, card.id);
		db().prepare('UPDATE bs_runs SET card = ? WHERE day = ? AND player = ?').run(card.kind, day, p.id);
		db().prepare('UPDATE bs_plays SET card = ?, ends_at = ends_at + ? WHERE day = ? AND player = ? AND i = ?').run(card.kind, card.kind === 'time' ? 15000 : 0, day, p.id, i);
	})();
	const now = openPlay(p, i, day);
	if (card.kind !== 'pass') return { round: started(r, now) };
	const best = maker(r.id).score(r.secret, undefined, { left: 0, crowd: crowdOf(day, i), pub: r.pub });
	const result = finishRound(p, now, { base: 100, you: 'Free Pass', best: best.best, reveal: best.reveal, noSpeed: true }, 0);
	return { result, next: roundsFor(day)[i + 1]?.id, finish: i === PER_DAY - 1 ? finishDay(p, day) : undefined };
}
export function peek(p: Player, i: number, day: string, typed: string): { ok: boolean; text: string; left: number } {
	const pl = openPlay(p, i, day), r = roundOf(pl), m = maker(r.id);
	if (pl.card !== 'peek' || !m.peek) throw new Refused('You need a Crowd Peek card for that.');
	if (pl.peeks >= 3) throw new Refused('All three checks are used.');
	db().prepare('UPDATE bs_plays SET peeks = peeks + 1 WHERE day = ? AND player = ? AND i = ?').run(day, p.id, i);
	return { ...m.peek(r.secret, typed.slice(0, 60), crowdOf(day, i), rulingOf(r, typed)), left: 2 - pl.peeks };
}

/** The rounds in the strengths graph: 90 days' worth, or since it was last wiped. */
const graphed = (p: Player) => db().prepare('SELECT day, i, base, quiet FROM bs_plays WHERE player = ? AND done_at > ? AND day >= ?').all(p.id, p.fresh_at ?? 0, addDays(dayNow(), -90)) as { day: string; i: number; base: number; quiet: number }[];
/** Use a Fresh Start: the graph starts over. Nothing's deleted, and it isn't the day's one card. */
export function freshStart(p: Player) {
	const d = db();
	d.transaction(() => {
		const card = d.prepare("SELECT id FROM bs_cards WHERE player = ? AND kind = 'fresh' AND used_day IS NULL AND waiting = 0 ORDER BY id").get(p.id) as { id: number } | undefined;
		if (!card) throw new Refused('You don’t have that card.');
		if (!graphed(p).length) no('Your graph is blank already. Keep the card for later.');
		d.prepare('UPDATE bs_cards SET used_day = ? WHERE id = ?').run(dayNow(), card.id);
		d.prepare('UPDATE bs_players SET fresh_at = ? WHERE id = ?').run(Date.now(), p.id);
	})();
}

/**
 * Start over from nothing: level, streak, badges, history, graph, league and scoreboard places all go, and
 * today's stack with them, so it can be played again. Cards, packs already opened and friends stay.
 * `vid`: their browser, where a stack played today before signing in would otherwise take its place.
 */
export function restart(p: Player, vid: string) {
	tidy();
	const d = db(), guest = guestId(vid);
	d.transaction(() => {
		for (const t of ['bs_runs', 'bs_plays', 'bs_badges', 'bs_leagues', 'bs_events']) d.prepare(`DELETE FROM ${t} WHERE player = ?`).run(p.id);
		for (const t of ['bs_runs', 'bs_plays']) d.prepare(`DELETE FROM ${t} WHERE player = ? AND day = ?`).run(guest, dayNow());
		d.prepare("UPDATE bs_players SET xp = 0, streak = 0, best = 0, days = 0, last_day = NULL, skin = 'classic', tier = 0, fresh_at = NULL WHERE id = ?").run(p.id);
		if (p.user_id) clearScores(p.user_id, 'brainstack');
	})();
}

/** The welcome pack's place among the weekly ones. */
const WELCOME = 'welcome';
/**
 * Open this week's pack: three cards with an account, one without, and one more after a full week. Or an
 * account's one welcome pack: a Streak Shield, a rare card and any other. More than a hand holds
 * waits until they've chosen what to let go (letGo).
 */
export function openPack(p: Player, which: 'weekly' | 'welcome' = 'weekly'): { cards: (Card & { kept: boolean })[]; /** How many have to go. */ over: number } {
	const d = db(), day = dayNow(), welcome = which === 'welcome';
	if (welcome && !p.user_id) no('Log in to get your welcome pack.');
	settle(p.id);
	if (handOf(p.id, 1).length) no('Choose which cards to keep from your last pack first.');
	return d.transaction(() => {
		const opened = d.prepare('INSERT OR IGNORE INTO bs_packs (player, week, opened_at) VALUES (?, ?, ?)').run(p.id, welcome ? WELCOME : weekOf(day), Date.now());
		if (!opened.changes) no(welcome ? 'You’ve opened your welcome pack already.' : 'You’ve opened this week’s pack. The next one arrives on Monday.');
		let room = roomFor(p.id);
		// No two the same in a pack.
		const left = Object.entries(CARDS) as [CardId, (typeof CARDS)[CardId]][];
		const draw = (from: typeof left) => {
			let x = crypto.randomInt(from.reduce((a, [, c]) => a + c.odds, 0) * 1000) / 1000;
			const [kind] = from[from.findIndex(([, c]) => (x -= c.odds) < 0)];
			left.splice(left.findIndex(([k]) => k === kind), 1);
			return kind;
		};
		const kinds = welcome
			? [draw(left.filter(([k]) => k === 'shield')), draw(left.filter(([, c]) => c.rarity === 'rare' || c.rarity === 'epic')), draw(left)]
			: Array.from({ length: packSize(!!p.user_id, p.bonus) }, () => draw(left));
		const cards = kinds.map((kind) => {
			// (There's always room for the rarest.)
			const kept = kind === 'fresh' || room-- > 0;
			const id = Number(d.prepare('INSERT INTO bs_cards (player, kind, got_at, waiting) VALUES (?, ?, ?, ?)').run(p.id, kind, Date.now(), kept ? 0 : 1).lastInsertRowid);
			if (kind === 'pass') badge(p.id, 'epic', day);
			if (kind === 'pass' || kind === 'fresh') tell(p, 'pull', day, { card: kind });
			return { id, kind, kept };
		});
		d.prepare('UPDATE bs_players SET bonus = ? WHERE id = ?').run(welcome ? p.bonus : 0, p.id);
		return { cards, over: cards.filter((c) => !c.kept).length };
	})();
}
/** Room left in a hand. (A Fresh Start doesn't take any.) */
const roomFor = (p: string) => HAND_MAX - handOf(p).filter((c) => c.kind !== 'fresh').length;
/** Cards still waiting move in as soon as there's room (a card's been played since, say). */
function settle(p: string) {
	const waiting = handOf(p, 1);
	if (waiting.length) for (const c of waiting.sort((a, b) => a.id - b.id).slice(0, Math.max(0, roomFor(p)))) db().prepare('UPDATE bs_cards SET waiting = 0 WHERE id = ?').run(c.id);
}
/** A full hand and more on the way: these go, new or old, for a little XP each, and the rest are the hand. */
export function letGo(p: Player, ids: unknown): { xp: number } {
	const d = db();
	return d.transaction(() => {
		settle(p.id);
		const all = [...handOf(p.id), ...handOf(p.id, 1)].filter((c) => c.kind !== 'fresh'), over = all.length - HAND_MAX;
		if (over <= 0) return { xp: 0 };
		const go = new Set(Array.isArray(ids) ? ids.map(Number) : []);
		if (go.size !== over || ![...go].every((id) => all.some((c) => c.id === id))) no(`Pick ${over} card${over === 1 ? '' : 's'} to let go.`);
		for (const id of go) d.prepare('DELETE FROM bs_cards WHERE id = ? AND player = ?').run(id, p.id);
		d.prepare('UPDATE bs_cards SET waiting = 0 WHERE player = ?').run(p.id);
		d.prepare('UPDATE bs_players SET xp = xp + ? WHERE id = ?').run(CARD_XP * over, p.id);
		return { xp: CARD_XP * over };
	})();
}

// ── Boards, friends and the profile ──
export interface Row { /** Their public id, if they have an account: for their card (guests don't have one). */ id?: string; name: string; you: boolean; rank: number; total: number; grade?: string; card?: boolean; days?: number; move?: 'up' | 'down' | null; hidden?: boolean; streak?: number }
export function boards(p: Player) {
	tidy();
	const day = dayNow(), week = weekOf(day), d = db();
	const who = (id: string) => {
		const x = getPlayer(id);
		if (!x) return { name: nameOf({ id, user_id: null }) };
		// (No card to open for someone anonymous, or it'd say who they are.)
		const open = x.user_id && (!x.anon || x.id === p.id || areFriends(p.id, x.id));
		return { ...(open ? { id: pidOf(x) } : {}), name: seenAs(x, p) };
	};
	const ahead = d.prepare('SELECT COUNT(*) n FROM bs_runs WHERE day = ? AND finished_at IS NOT NULL AND total > ?');
	// Guests are on it too (they're in the ranks either way), by their number.
	const list = d.prepare('SELECT r.player, r.total, r.card FROM bs_runs r JOIN bs_players p ON p.id = r.player WHERE r.day = ? AND r.finished_at IS NOT NULL ORDER BY r.total DESC, r.player = ? DESC, r.finished_at LIMIT 50').all(day, p.id) as { player: string; total: number; card: string | null }[];
	const todayRows = list.map((r): Row => ({ ...who(r.player), you: r.player === p.id, rank: 1 + (ahead.get(day, r.total) as { n: number }).n, total: r.total, grade: standing(day, r.total, r.player).grade, card: !!r.card }));
	const mine = d.prepare('SELECT tier, grp FROM bs_leagues WHERE week = ? AND player = ?').get(week, p.id) as { tier: number; grp: number } | undefined;
	let league = null;
	if (mine) {
		const t = table(week, mine.tier, mine.grp), m = moves(t.length);
		const up = mine.tier < LEAGUES.length - 1 ? m.up : 0, down = mine.tier > 0 ? m.down : 0;
		league = { name: LEAGUES[mine.tier], tier: mine.tier, up, down, endsAt: startOf(addDays(week, 7)), rows: t.map((r, k): Row => ({ ...who(r.player), you: r.player === p.id, rank: k + 1, total: r.points, days: r.days, move: k < up ? 'up' : k >= t.length - down ? 'down' : null })) };
	}
	// All time: average finish (how far up the curve), for players with at least a week of days.
	const all = (d.prepare('SELECT r.player, AVG(100 - r.top_pct) pct, COUNT(*) days FROM bs_runs r JOIN bs_players p ON p.id = r.player WHERE r.top_pct IS NOT NULL GROUP BY r.player HAVING COUNT(*) >= 7 ORDER BY pct DESC LIMIT 50').all() as { player: string; pct: number; days: number }[]).map((r, k): Row => ({ ...who(r.player), you: r.player === p.id, rank: k + 1, total: Math.round(r.pct), days: r.days }));
	const done = !!runOf(day, p.id)?.finished_at;
	const friends: Row[] = !p.user_id
		? []
		: [p.id, ...(d.prepare('SELECT b FROM bs_friends WHERE a = ?').all(p.id) as { b: string }[]).map((x) => x.b)]
				.map((id): Row => {
					const run = runOf(day, id), show = !!run?.finished_at && done;
					return { ...who(id), name: nameOf(getPlayer(id)!), you: id === p.id, rank: 0, total: show ? run!.total! : 0, grade: show ? standing(day, run!.total!, id).grade : undefined, hidden: !!run?.finished_at && !done, streak: streakNow(getPlayer(id)!, day).streak };
				})
				.sort((a, b) => b.total - a.total || b.streak! - a.streak!)
				.map((r, k) => ({ ...r, rank: k + 1 }));
	// This month's best in each category, by points made in it (everyone gets the same rounds), and
	// where you are. Level scores share a rank, and you come first among your equals.
	const SUMS = `SELECT x.player, SUM(x.score) total, COUNT(*) days FROM bs_plays x JOIN bs_runs r ON r.day = x.day AND r.player = x.player JOIN bs_players p ON p.id = x.player
		WHERE x.day >= ? AND x.day < ? AND x.family = ? AND r.finished_at IS NOT NULL AND p.user_id IS NOT NULL GROUP BY x.player`;
	const month = span(day.slice(0, 7));
	const families = FAMILY_IDS.map((f) => {
		const top = d.prepare(`${SUMS} ORDER BY total DESC, x.player = ? DESC, x.player LIMIT 3`).all(...month, f, p.id) as { player: string; total: number; days: number }[];
		const mineHere = p.user_id && !top.some((r) => r.player === p.id) ? (d.prepare(`SELECT total FROM (${SUMS}) WHERE player = ?`).get(...month, f, p.id) as { total: number } | undefined) : undefined;
		const rank = mineHere ? 1 + (d.prepare(`SELECT COUNT(*) n FROM (${SUMS}) WHERE total > ?`).get(...month, f, mineHere.total) as { n: number }).n : 0;
		return { family: f, rows: top.map((r): Row => ({ ...who(r.player), you: r.player === p.id, rank: 1 + top.findIndex((x) => x.total === r.total), total: r.total })), you: mineHere ? { rank, total: mineHere.total } : null };
	});
	return { today: todayRows, players: playersToday(day), league, all, friends, families, code: p.user_id ? codeFor(p) : null, done };
}
function codeFor(p: Player): string {
	if (p.code) return p.code;
	const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
	for (;;) {
		const code = Array.from({ length: 6 }, () => ABC[crypto.randomInt(ABC.length)]).join('');
		if (db().prepare('UPDATE OR IGNORE bs_players SET code = ? WHERE id = ? AND code IS NULL').run(code, p.id).changes) return code;
		const now = getPlayer(p.id)?.code;
		if (now) return now;
	}
}
export function addFriend(p: Player, code: string): { name: string } {
	if (!p.user_id) no('Log in to add friends.');
	const f = db().prepare('SELECT * FROM bs_players WHERE code = ?').get(code.trim().toUpperCase()) as Player | undefined;
	if (!f) throw new Refused('No player has that code. Check it and try again.');
	if (f.id === p.id) no('That’s your own code. Send it to a friend.');
	// (Giving someone your code is a yes already, so there's nothing to accept.)
	befriend(p, f, f.id);
	return { name: nameOf(f) };
}
/** Average score in each family, and in each kind of round (best first). */
export function strengths(p: Player): { families: Strengths; kinds: { id: RoundId; avg: number; n: number }[] } {
	const plays = graphed(p);
	const fam = new Map<string, number[]>(), kind = new Map<RoundId, number[]>();
	for (const x of plays) {
		const id = roundOf(x).id;
		if (!(id in ROUNDS)) continue;
		fam.set(info(id).family, [...(fam.get(info(id).family) ?? []), x.base]);
		kind.set(id, [...(kind.get(id) ?? []), x.base]);
	}
	const avg = (a: number[]) => Math.round(a.reduce((s, v) => s + v, 0) / a.length);
	return {
		families: Object.fromEntries([...fam].map(([k, v]) => [k, { avg: avg(v), n: v.length }])),
		kinds: [...kind].map(([id, v]) => ({ id, avg: avg(v), n: v.length })).sort((a, b) => b.avg - a.avg)
	};
}
export function profile(p: Player) {
	tidy();
	const d = db(), day = dayNow();
	const runs = d.prepare('SELECT day, total, grade FROM bs_runs WHERE player = ? AND finished_at IS NOT NULL ORDER BY day DESC LIMIT 400').all(p.id) as { day: string; total: number; grade: string | null }[];
	return {
		...strengths(p),
		days: runs.map((r) => ({ day: r.day, total: r.total, grade: r.grade ?? standing(r.day, r.total, p.id).grade })),
		badges: d.prepare('SELECT badge, day FROM bs_badges WHERE player = ? ORDER BY day').all(p.id) as { badge: string; day: string }[],
		bestTotal: Math.max(0, ...runs.map((r) => r.total)),
		fresh: p.fresh_at ? dayOf(p.fresh_at) : null,
		day
	};
}
export function setSkin(p: Player, id: string) {
	const s = SKINS.find((x) => x.id === id);
	if (!s || s.level > levelOf(p.xp).level) no('That look isn’t unlocked yet.');
	db().prepare('UPDATE bs_players SET skin = ? WHERE id = ?').run(id, p.id);
}
/** May this player have this picture or recording? Only while (or after) playing its round today. */
export function mayPic(p: Player, id: string): boolean {
	return playsOf(dayNow(), p.id).some((x) => picsIn(roundOf(x).pub).includes(id));
}
/** The pictures and recordings a puzzle shows. */
function picsIn(puzzle: unknown): string[] {
	const pub = puzzle as { pic?: string; items?: { pic?: string; clip?: string }[]; steps?: { pics?: string[] }[] };
	return [pub.pic, ...(Array.isArray(pub.items) ? pub.items.flatMap((it) => [it?.pic, it?.clip]) : []), ...(Array.isArray(pub.steps) ? pub.steps.flatMap((s) => s?.pics ?? []) : [])].filter((x): x is string => !!x);
}

// ── Trying out any round (members, and while developing) ──
/** Why a member can't try this kind just now, if they can't: its questions are the ones they'd meet in the stack. */
export function notYet(p: Player, id: RoundId): string | null {
	if (id === 'news') return 'This Week is saved for the daily stack, so nobody sees its questions early.';
	if (id === 'onthisday' && !runOf(dayNow(), p.id)?.finished_at) return 'Finish today’s stack first: On This Day is about today’s date.';
	return null;
}
const trying = (puzzle: (id: RoundId, seed: string) => DayRound) => ({
	start(id: RoundId, seed = ''): StartedRound {
		let r: DayRound;
		try {
			r = puzzle(id, seed);
		} catch (err) {
			throw new Refused(err instanceof Error ? err.message : 'That round isn’t ready.');
		}
		const now = Date.now();
		return { i: 0, id, endsAt: now + INTRO + info(id).seconds * 1000, now, seconds: info(id).seconds, puzzle: r.pub, card: null };
	},
	hint(id: RoundId, seed: string): string {
		const r = puzzle(id, seed);
		return maker(id).hint?.(r.secret, r.pub) ?? 'Trust your first instinct.';
	},
	/** (Nothing is kept here, so the page sends its earlier guesses along.) */
	steps(id: RoundId, seed: string, guesses: unknown[]): unknown[] {
		const r = puzzle(id, seed), out: unknown[] = [];
		for (const g of guesses.slice(0, 10)) {
			const got = maker(id).step?.(r.secret, out, g) ?? { error: 'That round isn’t played that way.' };
			if ('error' in got) throw new Refused(got.error);
			out.push(got.step);
		}
		return out;
	},
	near: (id: RoundId, seed: string, value: unknown) => meant(puzzle(id, seed), value),
	consider: (b: Brain | null, id: RoundId, seed: string, value: unknown) => judge(b, puzzle(id, seed), value),
	answer(id: RoundId, seed: string, value: unknown, left: number): RoundResult {
		const r = puzzle(id, seed), m = maker(id);
		const steps = m.step ? this.steps(id, seed, Array.isArray(value) ? value : []) : undefined;
		const s = m.score(r.secret, value, { left, crowd: { total: 0, count: () => 0 }, pub: r.pub, steps, ruling: rulingOf(r, value) });
		const speed = s.noSpeed || s.base < 40 ? 0 : Math.round(s.base * 0.1 * left);
		return { i: 0, id, base: s.base, speed, score: s.base + speed, card: null, you: s.you, best: s.best, note: s.note, reveal: s.reveal, beat: Math.min(99, Math.round(100 * usually(s.base, speed))), crowd: info(id).ui === 'pin' ? { pins: [], total: 0 } : undefined };
	}
});
/** A fresh puzzle of any kind: for members, and while developing. */
export const bench = trying(sample);
/** The one puzzle of each kind that's always the same: for everyone. */
export const practice = trying((id) => practiceRound(id));
/** The pictures and recordings in them, which anybody may have. */
const practicePics = new Set(practiceIds.flatMap((id) => picsIn(practiceRound(id).pub)));
export const inPractice = (id: string) => practicePics.has(id);
