// Friends: asking and accepting, other players' cards, the feed and its reactions. The browser only ever
// sees a player's public id (bs_players.pid), never the one their account goes by.
import crypto from 'node:crypto';
import { type Feed, type FeedItem, LEAGUES, type Person, REACTS, type Relation, levelOf } from '$lib/games/brainstack/types';
import { dayNow, stackNo, weekOf } from './clock';
import type { EventKind } from './events';
import { type Player, Refused, getPlayer, nameOf, runOf, seenAs, standing, streakNow, strengths, tidy } from './game';
import { db } from './store';

const FRIENDS = 100, ASKS_A_DAY = 25;
const no = (why: string): never => {
	throw new Refused(why);
};
/** The id other players know them by, made the first time it's needed. */
export function pidOf(p: Player): string {
	if (p.pid) return p.pid;
	const pid = crypto.randomBytes(9).toString('base64url');
	db().prepare('UPDATE bs_players SET pid = ? WHERE id = ? AND pid IS NULL').run(pid, p.id);
	return getPlayer(p.id)?.pid ?? pid;
}
function byPid(pid: string): Player {
	const x = db().prepare('SELECT * FROM bs_players WHERE pid = ? AND user_id IS NOT NULL').get(pid) as Player | undefined;
	return x ?? no('That player isn’t here any more.');
}
export const friends = (a: string, b: string) => !!db().prepare('SELECT 1 FROM bs_friends WHERE a = ? AND b = ?').get(a, b);
const asked = (from: string, to: string) => (db().prepare('SELECT state FROM bs_asks WHERE asker = ? AND asked = ?').get(from, to) as { state: 'open' | 'no' } | undefined)?.state;
const count = (p: string) => (db().prepare('SELECT COUNT(*) n FROM bs_friends WHERE a = ?').get(p) as { n: number }).n;
function between(p: Player, x: Player): Relation {
	if (p.id === x.id) return 'you';
	if (friends(p.id, x.id)) return 'friend';
	if (asked(x.id, p.id) === 'open') return 'asks';
	// (Somebody who's been turned down isn't told: it just stays asked.)
	return asked(p.id, x.id) ? 'asked' : 'none';
}
/** Both lists at once. `tellId`: whose bell should say so. */
export function befriend(a: Player, b: Player, tellId: string) {
	if (count(a.id) >= FRIENDS || count(b.id) >= FRIENDS) no(`A list holds ${FRIENDS} friends, and one of yours is full.`);
	const d = db(), add = d.prepare('INSERT OR IGNORE INTO bs_friends (a, b, at) VALUES (?, ?, ?)');
	d.transaction(() => {
		add.run(a.id, b.id, a.id === tellId ? Date.now() : null);
		add.run(b.id, a.id, b.id === tellId ? Date.now() : null);
		d.prepare('DELETE FROM bs_asks WHERE (asker = ? AND asked = ?) OR (asker = ? AND asked = ?)').run(a.id, b.id, b.id, a.id);
	})();
}

// ── Another player's card ──
export function person(p: Player, pid: string): Person {
	if (!p.user_id) no('Log in to see other players.');
	tidy();
	const x = byPid(pid), day = dayNow(), relation = between(p, x), d = db();
	// (This week's, if they've played this week; or the one they're in line for.)
	const lg = d.prepare('SELECT tier FROM bs_leagues WHERE player = ? AND week = ?').get(x.id, weekOf(day)) as { tier: number } | undefined;
	// (Someone anonymous is only a name to their friends, and to anyone they've asked to be one.)
	const veiled = !!x.anon && relation !== 'friend' && relation !== 'asks';
	const open = { id: pid, name: veiled ? seenAs(x, p) : nameOf(x), relation, level: levelOf(x.xp).level, skin: x.skin, league: LEAGUES[lg?.tier ?? x.tier], tier: lg?.tier ?? x.tier };
	if ((x.hidden || veiled) && relation !== 'friend' && relation !== 'you') return { ...open, private: true };
	// Today's score stays out of it until you've finished yours.
	const done = !!runOf(day, p.id)?.finished_at;
	const runs = d.prepare(`SELECT day, total, grade FROM bs_runs WHERE player = ? AND finished_at IS NOT NULL ${done ? '' : 'AND day < ?'} ORDER BY day DESC LIMIT 400`).all(...(done ? [x.id] : [x.id, day])) as { day: string; total: number; grade: string | null }[];
	const { families, kinds } = strengths(x);
	return {
		...open, private: false, streak: streakNow(x, day).streak, longest: x.best, days: x.days, best: Math.max(0, ...runs.map((r) => r.total)),
		families, mine: strengths(p).families, top: kinds[0]?.id ?? null,
		// (Every day they've finished, for their calendar; no scores, only grades.)
		calendar: runs.map((r) => ({ day: r.day, grade: r.grade ?? standing(r.day, r.total, x.id).grade })), today: day,
		badges: (d.prepare('SELECT badge FROM bs_badges WHERE player = ? ORDER BY day DESC').all(x.id) as { badge: string }[]).map((b) => b.badge)
	};
}

// ── Asking, answering, and leaving ──
export function ask(p: Player, pid: string): { relation: Relation } {
	if (!p.user_id) no('Log in to add friends.');
	const x = byPid(pid), now = between(p, x), d = db();
	if (now === 'you') no('That’s you.');
	// They asked first: that settles it.
	if (now === 'asks') befriend(p, x, x.id);
	else if (now === 'none') {
		if (count(p.id) >= FRIENDS) no(`Your list is full, at ${FRIENDS} friends.`);
		if ((d.prepare('SELECT COUNT(*) n FROM bs_asks WHERE asker = ? AND at > ?').get(p.id, Date.now() - 86_400_000) as { n: number }).n >= ASKS_A_DAY) no('That’s a lot of requests for one day. Try again tomorrow.');
		d.prepare("INSERT OR IGNORE INTO bs_asks (asker, asked, at, state) VALUES (?, ?, ?, 'open')").run(p.id, x.id, Date.now());
	}
	return { relation: between(p, x) };
}
export function reply(p: Player, pid: string, yes: boolean): { relation: Relation } {
	const x = byPid(pid);
	if (asked(x.id, p.id) !== 'open') no('That request isn’t there any more.');
	if (yes) befriend(p, x, x.id);
	else db().prepare("UPDATE bs_asks SET state = 'no' WHERE asker = ? AND asked = ?").run(x.id, p.id);
	return { relation: between(p, x) };
}
/** Off each other's lists; or, if it's only been asked, the request taken back. */
export function unfriend(p: Player, pid: string): { relation: Relation } {
	const x = byPid(pid), d = db();
	d.prepare('DELETE FROM bs_friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)').run(p.id, x.id, x.id, p.id);
	d.prepare("DELETE FROM bs_asks WHERE asker = ? AND asked = ? AND state = 'open'").run(p.id, x.id);
	return { relation: between(p, x) };
}
export const setAnon = (p: Player, on: boolean) => void db().prepare('UPDATE bs_players SET anon = ? WHERE id = ?').run(Number(on), p.id);
export const setPrivate = (p: Player, on: boolean) => void db().prepare('UPDATE bs_players SET hidden = ? WHERE id = ?').run(Number(on), p.id);

// ── The feed ──
interface Row { id: number; player: string; kind: EventKind; day: string; data: string; at: number }
const PAGE = 25;
/** How many things the bell has to say. */
export function unseen(p: Player): number {
	if (!p.user_id) return 0;
	const since = p.seen_at ?? 0, n = (sql: string, ...a: unknown[]) => (db().prepare(sql).get(...a) as { n: number }).n;
	return (
		n("SELECT COUNT(*) n FROM bs_asks WHERE asked = ? AND state = 'open'", p.id) +
		n('SELECT COUNT(*) n FROM bs_friends WHERE a = ? AND at > ?', p.id, since) +
		n('SELECT COUNT(*) n FROM bs_reacts r JOIN bs_events e ON e.id = r.event WHERE e.player = ? AND r.at > ?', p.id, since)
	);
}
/** Friend requests, what's new since last time, and what you and your friends have been up to. */
export function feed(p: Player, before = Infinity): Feed {
	if (!p.user_id) return { asks: [], fresh: [], items: [], more: false };
	tidy();
	const d = db(), day = dayNow(), done = !!runOf(day, p.id)?.finished_at, since = p.seen_at ?? 0, first = !Number.isFinite(before);
	const people = new Map<string, { id: string; name: string }>();
	const who = (id: string) => {
		let x = people.get(id);
		if (!x) {
			const row = getPlayer(id)!;
			people.set(id, (x = { id: pidOf(row), name: seenAs(row, p) }));
		}
		return x;
	};
	const rows = d.prepare('SELECT * FROM bs_events WHERE id < ? AND (player = ? OR player IN (SELECT b FROM bs_friends WHERE a = ?)) ORDER BY id DESC LIMIT ?').all(first ? Number.MAX_SAFE_INTEGER : before, p.id, p.id, PAGE + 1) as Row[];
	const items = rows.slice(0, PAGE).map((e): FeedItem => {
		const run = e.kind === 'day' ? runOf(e.day, e.player) : undefined, shut = e.day === day && e.player !== p.id && !done;
		const reacts = d.prepare('SELECT player, emoji FROM bs_reacts WHERE event = ? ORDER BY at').all(e.id) as { player: string; emoji: string }[];
		return {
			id: e.id, at: e.at, no: stackNo(e.day), today: e.day === day, kind: e.kind, who: who(e.player), you: e.player === p.id, data: JSON.parse(e.data),
			// (Today's score waits until you've finished yours, as on the friends' board.)
			...(run?.finished_at ? (shut ? { shut: true } : { total: run.total!, grade: run.grade ?? standing(e.day, run.total!, e.player).grade }) : {}),
			reacts: REACTS.flatMap((emoji) => {
				const by = reacts.filter((r) => r.emoji === emoji);
				return by.length ? [{ emoji, n: by.length, mine: by.some((r) => r.player === p.id), names: by.slice(0, 12).map((r) => (r.player === p.id ? 'You' : who(r.player).name)) }] : [];
			})
		};
	});
	if (!first) return { asks: [], fresh: [], items, more: rows.length > PAGE };
	const asks = (d.prepare("SELECT asker, at FROM bs_asks WHERE asked = ? AND state = 'open' ORDER BY at DESC LIMIT 60").all(p.id) as { asker: string; at: number }[]).map((a) => ({ who: { ...who(a.asker), name: nameOf(getPlayer(a.asker)!) }, level: levelOf(getPlayer(a.asker)!.xp).level, at: a.at }));
	const made = (d.prepare('SELECT b, at FROM bs_friends WHERE a = ? AND at > ? ORDER BY at DESC LIMIT 20').all(p.id, since) as { b: string; at: number }[]).map((f) => ({ kind: 'friend' as const, who: who(f.b), at: f.at }));
	const liked = (d.prepare('SELECT r.player, r.emoji, r.at, e.id, e.kind FROM bs_reacts r JOIN bs_events e ON e.id = r.event WHERE e.player = ? AND r.at > ? ORDER BY r.at DESC LIMIT 20').all(p.id, since) as { player: string; emoji: string; at: number; id: number; kind: EventKind }[]).map((r) => ({ kind: 'react' as const, who: who(r.player), emoji: r.emoji, at: r.at, to: r.kind, event: r.id }));
	return { asks, fresh: [...made, ...liked].sort((a, b) => b.at - a.at), items, more: rows.length > PAGE };
}
export const seen = (p: Player) => void db().prepare('UPDATE bs_players SET seen_at = ? WHERE id = ?').run(Date.now(), p.id);
/** One reaction each, to a friend's news: another one takes its place, and the same one takes it back. */
export function react(p: Player, event: number, emoji: string): { on: boolean } {
	if (!(REACTS as readonly string[]).includes(emoji)) no('That’s not one of the reactions.');
	const d = db(), e = d.prepare('SELECT player FROM bs_events WHERE id = ?').get(event) as { player: string } | undefined;
	if (!e || !friends(p.id, e.player)) no('You can react to your friends’ news.');
	const had = (d.prepare('SELECT emoji FROM bs_reacts WHERE event = ? AND player = ?').get(event, p.id) as { emoji: string } | undefined)?.emoji;
	if (had === emoji) d.prepare('DELETE FROM bs_reacts WHERE event = ? AND player = ?').run(event, p.id);
	// (Changing your mind doesn't ring their bell again.)
	else if (had) d.prepare('UPDATE bs_reacts SET emoji = ? WHERE event = ? AND player = ?').run(emoji, event, p.id);
	else d.prepare('INSERT INTO bs_reacts (event, player, emoji, at) VALUES (?, ?, ?, ?)').run(event, p.id, emoji, Date.now());
	return { on: had !== emoji };
}

