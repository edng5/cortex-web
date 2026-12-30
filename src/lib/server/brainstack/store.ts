// Brainstack's tables, in the site's database (data/app.db). Players are accounts ('u:…') or, for
// visitors, this browser's anonymous id ('g:…', hashed), so a guest's streak is kept too.
import type Database from 'better-sqlite3';
import { getDb } from '$lib/server/db';

let ready = false;
export function db(): Database.Database {
	const d = getDb();
	if (ready) return d;
	d.exec(`
		CREATE TABLE IF NOT EXISTS bs_days (
			day       TEXT PRIMARY KEY,         -- YYYY-MM-DD (UTC)
			rounds    TEXT NOT NULL,            -- JSON: the day's six puzzles, answers included
			closed    INTEGER NOT NULL DEFAULT 0, -- 1 once final ranks are worked out
			made_at   INTEGER NOT NULL
		);
		CREATE TABLE IF NOT EXISTS bs_used (
			type      TEXT NOT NULL,
			key       TEXT NOT NULL,
			day       TEXT NOT NULL,
			PRIMARY KEY (type, key)
		);
		CREATE TABLE IF NOT EXISTS bs_players (
			id        TEXT PRIMARY KEY,
			user_id   TEXT UNIQUE REFERENCES users(id) ON DELETE CASCADE,
			xp        INTEGER NOT NULL DEFAULT 0,
			streak    INTEGER NOT NULL DEFAULT 0,
			best      INTEGER NOT NULL DEFAULT 0,
			last_day  TEXT,                     -- last day finished
			days      INTEGER NOT NULL DEFAULT 0,
			skin      TEXT NOT NULL DEFAULT 'classic',
			bonus     INTEGER NOT NULL DEFAULT 0, -- extra cards owed in the next pack
			tier      INTEGER NOT NULL DEFAULT 0,
			code      TEXT UNIQUE,              -- friend code
			created_at INTEGER NOT NULL
		);
		CREATE TABLE IF NOT EXISTS bs_runs (
			day       TEXT NOT NULL,
			player    TEXT NOT NULL REFERENCES bs_players(id) ON DELETE CASCADE ON UPDATE CASCADE,
			started_at INTEGER NOT NULL,
			finished_at INTEGER,
			total     INTEGER,
			card      TEXT,                     -- the day's power-up, if one was used
			top_pct   REAL,                     -- final, once the day is closed
			grade     TEXT,
			rank      INTEGER,
			players   INTEGER,
			PRIMARY KEY (day, player)
		);
		CREATE INDEX IF NOT EXISTS bs_runs_board ON bs_runs(day, total DESC);
		CREATE INDEX IF NOT EXISTS bs_runs_player ON bs_runs(player, day);
		CREATE TABLE IF NOT EXISTS bs_plays (
			day       TEXT NOT NULL,
			player    TEXT NOT NULL REFERENCES bs_players(id) ON DELETE CASCADE ON UPDATE CASCADE,
			i         INTEGER NOT NULL,
			started_at INTEGER NOT NULL,
			ends_at   INTEGER NOT NULL,
			done_at   INTEGER,
			card      TEXT,
			first     TEXT,                     -- Second Chance: the first try, as scored
			peeks     INTEGER NOT NULL DEFAULT 0,
			base      INTEGER,
			speed     INTEGER,
			score     INTEGER,
			left_frac REAL,
			lat       REAL,
			lon       REAL,
			detail    TEXT,                     -- JSON: what's shown in the reveal
			PRIMARY KEY (day, player, i)
		);
		CREATE INDEX IF NOT EXISTS bs_plays_round ON bs_plays(day, i, base);
		CREATE TABLE IF NOT EXISTS bs_crowd (
			day       TEXT NOT NULL,
			i         INTEGER NOT NULL,
			key       TEXT NOT NULL,
			n         INTEGER NOT NULL,
			PRIMARY KEY (day, i, key)
		);
		CREATE TABLE IF NOT EXISTS bs_cards (
			id        INTEGER PRIMARY KEY AUTOINCREMENT,
			player    TEXT NOT NULL REFERENCES bs_players(id) ON DELETE CASCADE ON UPDATE CASCADE,
			kind      TEXT NOT NULL,
			got_at    INTEGER NOT NULL,
			used_day  TEXT
		);
		CREATE INDEX IF NOT EXISTS bs_cards_player ON bs_cards(player, used_day);
		CREATE TABLE IF NOT EXISTS bs_packs (
			player    TEXT NOT NULL REFERENCES bs_players(id) ON DELETE CASCADE ON UPDATE CASCADE,
			week      TEXT NOT NULL,            -- the Monday
			opened_at INTEGER NOT NULL,
			PRIMARY KEY (player, week)
		);
		CREATE TABLE IF NOT EXISTS bs_badges (
			player    TEXT NOT NULL REFERENCES bs_players(id) ON DELETE CASCADE ON UPDATE CASCADE,
			badge     TEXT NOT NULL,
			day       TEXT NOT NULL,
			PRIMARY KEY (player, badge)
		);
		CREATE TABLE IF NOT EXISTS bs_leagues (
			week      TEXT NOT NULL,
			player    TEXT NOT NULL REFERENCES bs_players(id) ON DELETE CASCADE ON UPDATE CASCADE,
			tier      INTEGER NOT NULL,
			grp       INTEGER NOT NULL,
			moved     INTEGER,                  -- 1 up, -1 down, 0 stayed (set when the week ends)
			PRIMARY KEY (week, player)
		);
		CREATE INDEX IF NOT EXISTS bs_leagues_group ON bs_leagues(week, tier, grp);
		CREATE TABLE IF NOT EXISTS bs_news (
			day       TEXT PRIMARY KEY,         -- when they were written
			items     TEXT NOT NULL,            -- JSON: This Week's questions (see news.ts)
			made_at   INTEGER NOT NULL
		);
		CREATE TABLE IF NOT EXISTS bs_bank (
			bank      TEXT NOT NULL,            -- which list it adds to (see bank.ts)
			key       TEXT NOT NULL,            -- as in bs_used
			item      TEXT NOT NULL,            -- JSON, in the shape of that list
			source    TEXT,                     -- the sentence it came from, if it came from one
			made_at   INTEGER NOT NULL,
			off       INTEGER NOT NULL DEFAULT 0, -- 1: set aside (players said it's wrong)
			PRIMARY KEY (bank, key)
		);
		CREATE TABLE IF NOT EXISTS bs_ai (
			day       TEXT PRIMARY KEY,         -- as Google counts them (see brain.ts)
			n         INTEGER NOT NULL          -- requests made to Gemini
		);
		CREATE TABLE IF NOT EXISTS bs_rulings (
			q         TEXT NOT NULL,            -- the question (see judge.ts)
			said      TEXT NOT NULL,            -- an answer that isn't on our list, in plain letters
			verdict   TEXT NOT NULL,            -- right, close or no
			same      TEXT,                     -- the one of ours it's another way of saying
			at        INTEGER NOT NULL,
			PRIMARY KEY (q, said)
		);
		CREATE TABLE IF NOT EXISTS bs_flags (
			type      TEXT NOT NULL,            -- the round
			key       TEXT NOT NULL,            -- the question
			player    TEXT NOT NULL,
			at        INTEGER NOT NULL,
			PRIMARY KEY (type, key, player)
		);
		CREATE TABLE IF NOT EXISTS bs_asks (
			asker     TEXT NOT NULL REFERENCES bs_players(id) ON DELETE CASCADE ON UPDATE CASCADE,
			asked     TEXT NOT NULL REFERENCES bs_players(id) ON DELETE CASCADE ON UPDATE CASCADE,
			at        INTEGER NOT NULL,
			state     TEXT NOT NULL DEFAULT 'open', -- 'no' once turned down, so it can't be sent again
			PRIMARY KEY (asker, asked)
		);
		CREATE INDEX IF NOT EXISTS bs_asks_to ON bs_asks(asked, state);
		CREATE TABLE IF NOT EXISTS bs_events (
			id        INTEGER PRIMARY KEY AUTOINCREMENT,
			player    TEXT NOT NULL REFERENCES bs_players(id) ON DELETE CASCADE ON UPDATE CASCADE,
			kind      TEXT NOT NULL,            -- see events.ts
			day       TEXT NOT NULL,
			data      TEXT NOT NULL,            -- JSON
			at        INTEGER NOT NULL
		);
		CREATE INDEX IF NOT EXISTS bs_events_player ON bs_events(player, id);
		CREATE TABLE IF NOT EXISTS bs_reacts (
			event     INTEGER NOT NULL REFERENCES bs_events(id) ON DELETE CASCADE,
			player    TEXT NOT NULL REFERENCES bs_players(id) ON DELETE CASCADE ON UPDATE CASCADE,
			emoji     TEXT NOT NULL,
			at        INTEGER NOT NULL,
			PRIMARY KEY (event, player)
		);
		CREATE TABLE IF NOT EXISTS bs_friends (
			a         TEXT NOT NULL REFERENCES bs_players(id) ON DELETE CASCADE ON UPDATE CASCADE,
			b         TEXT NOT NULL REFERENCES bs_players(id) ON DELETE CASCADE ON UPDATE CASCADE,
			PRIMARY KEY (a, b)
		);
	`);
	// Columns added after the table was first made.
	const cols = (d.prepare('PRAGMA table_info(bs_plays)').all() as { name: string }[]).map((c) => c.name);
	if (!cols.includes('steps')) d.exec('ALTER TABLE bs_plays ADD COLUMN steps TEXT'); // JSON: guesses so far
	if (!cols.includes('quiet')) d.exec('ALTER TABLE bs_plays ADD COLUMN quiet INTEGER NOT NULL DEFAULT 0'); // 1: the quiet round, for someone who can't listen
	if (!cols.includes('family')) d.exec('ALTER TABLE bs_plays ADD COLUMN family TEXT'); // the round's category, for the category leaders
	const who = (d.prepare('PRAGMA table_info(bs_players)').all() as { name: string }[]).map((c) => c.name);
	if (!who.includes('fresh_at')) d.exec('ALTER TABLE bs_players ADD COLUMN fresh_at INTEGER'); // when a Fresh Start last wiped the strengths graph
	if (!who.includes('pid')) {
		d.exec('ALTER TABLE bs_players ADD COLUMN pid TEXT'); // the id other players see
		d.exec('ALTER TABLE bs_players ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0'); // 1: only friends see their stats
		d.exec('ALTER TABLE bs_players ADD COLUMN seen_at INTEGER'); // when they last looked at the feed
		d.exec('ALTER TABLE bs_friends ADD COLUMN at INTEGER'); // when, on the list of whoever should be told
		// The feed starts with what's been done already, badges and all.
		for (const r of d.prepare("SELECT player, day, finished_at FROM bs_runs WHERE finished_at IS NOT NULL AND player LIKE 'u:%' ORDER BY finished_at").all() as { player: string; day: string; finished_at: number }[]) {
			const badges = (d.prepare('SELECT badge FROM bs_badges WHERE player = ? AND day = ?').all(r.player, r.day) as { badge: string }[]).map((x) => x.badge);
			if (badges.length) d.prepare("INSERT INTO bs_events (player, kind, day, data, at) VALUES (?, 'day', ?, ?, ?)").run(r.player, r.day, JSON.stringify({ badges }), r.finished_at);
		}
	}
	if (!who.includes('anon')) d.exec('ALTER TABLE bs_players ADD COLUMN anon INTEGER NOT NULL DEFAULT 0'); // 1: other players see "Anonymous"
	const held = (d.prepare('PRAGMA table_info(bs_cards)').all() as { name: string }[]).map((c) => c.name);
	if (!held.includes('waiting')) d.exec('ALTER TABLE bs_cards ADD COLUMN waiting INTEGER NOT NULL DEFAULT 0'); // 1: from a pack, with no room in the hand: they choose what to let go
	d.exec('CREATE UNIQUE INDEX IF NOT EXISTS bs_players_pid ON bs_players(pid)');
	ready = true;
	return d;
}
