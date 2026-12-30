// Making each day's six puzzles: chosen at random once, then kept, so the whole world gets the same.
import crypto from 'node:crypto';
import { type Family, PER_DAY, ROUNDS, type RoundId, info } from '$lib/games/brainstack/types';
import { addDays, dayNow } from './clock';
import { type Maker, type Makers, type Puzzle, type Rng, rng } from './kit';
import { knowledge } from './rounds/knowledge';
import { logic } from './rounds/logic';
import { math } from './rounds/math';
import { words } from './rounds/words';
import { captcha } from './rounds/captcha';
import { eye } from './rounds/eye';
import { places } from './rounds/places';
import { quiz, setDay } from './rounds/quiz';
import { reason } from './rounds/reason';
import { speed } from './rounds/speed';
import { sound } from './rounds/sound';
import { newsSettled } from './news';
import { db } from './store';
import PRACTICE from './data/practice.json';

const MAKERS: Makers = { ...knowledge, ...logic, ...math, ...words, ...eye, ...places, ...quiz, ...reason, ...speed, ...sound, ...captcha };
export const maker = (id: RoundId): Maker => {
	const m = MAKERS[id];
	if (!m) throw new Error(`No maker for ${id}`);
	return m;
};
export interface DayRound extends Puzzle {
	id: RoundId;
	/** For a round that has to be heard: the quiet one played instead by anyone who can't listen. */
	quiet?: DayRound;
}

/** A round type waits this many days before it comes back. */
const COOLDOWN = 4;
const usable = (id: RoundId) => !!MAKERS[id] && !info(id).retired && (MAKERS[id]!.ready?.() ?? true);

/** The rules for a day: six rounds from at least four families, two at most from any; one the crowd
    scores; and one at most that's chess, about places, or has to be heard. */
export function fits(ids: RoundId[]): boolean {
	const all = ids.map(info), per = new Map<string, number>();
	for (const s of all) per.set(s.family, (per.get(s.family) ?? 0) + 1);
	return ids.length === PER_DAY && per.size >= 4 && Math.max(...per.values()) <= 2 && all.filter((s) => s.chess).length <= 1 && all.filter((s) => s.place).length <= 1 && all.filter((s) => s.family === 'sound').length <= 1 && all.slice(0, -1).filter((s) => s.crowd).length === 1 && !!all.at(-1)!.capstone;
}

export function lineup(seed: string, recent: RoundId[][]): RoundId[] {
	const r = rng(seed);
	const all = (Object.keys(ROUNDS) as RoundId[]).filter(usable);
	for (let wait = COOLDOWN; wait >= 0; wait--) {
		const rest = new Set(recent.slice(0, wait).flat());
		// One crowd round and one Capstone are needed every day, and there are fewer of each, so
		// those come round a day sooner.
		const restSpecial = new Set(recent.slice(0, Math.min(wait, 3)).flat());
		const regular = all.filter((id) => !info(id).capstone && !(info(id).crowd ? restSpecial : rest).has(id));
		const tops = all.filter((id) => info(id).capstone && !restSpecial.has(id));
		if (!tops.length) continue;
		const byFamily = new Map<Family, RoundId[]>();
		for (const id of regular) byFamily.set(info(id).family, [...(byFamily.get(info(id).family) ?? []), id]);
		if (byFamily.size < 4) continue;
		for (let t = 0; t < 3000; t++) {
			const top = r.pick(tops);
			// Families first, so the ones with more kinds of round don't come up more often.
			const fams = r.shuffle([...byFamily.keys()]);
			const five: RoundId[] = [];
			for (const f of [...fams.slice(0, 4), r.pick(fams)]) {
				const left = byFamily.get(f)!.filter((id) => !five.includes(id));
				if (left.length) five.push(r.pick(left));
			}
			if (five.length < PER_DAY - 1) continue;
			const secs = [...five, top].reduce((a, id) => a + info(id).seconds, 0);
			if (!fits([...five, top])) continue;
			if (secs < 250 || secs > 430) continue;
			// Order: no two of a family in a row, and something quick to start on.
			for (let k = 0; k < 40; k++) {
				const o = [...r.shuffle(five), top];
				if (info(o[0]).seconds <= 60 && o.every((id, i) => !i || info(id).family !== info(o[i - 1]).family)) return o;
			}
		}
	}
	throw new Error('No lineup fits');
}

/** A quiet round to go in place of one that has to be heard: seen or quick-handed, and not already there. */
function standIn(r: Rng, ids: RoundId[], recent: RoundId[][]): RoundId {
	const all = (Object.keys(ROUNDS) as RoundId[]).filter((id) => usable(id) && ['eye', 'speed'].includes(info(id).family) && !info(id).capstone && !info(id).crowd && !ids.includes(id));
	const rested = all.filter((id) => !recent.flat().includes(id));
	return r.pick(rested.length ? rested : all);
}

// ── Practice: one puzzle of each kind, always the same (made by scripts/brainstack/make-practice.ts) ──
const FIXED = PRACTICE as unknown as Partial<Record<RoundId, Puzzle>>;
export function practiceRound(id: RoundId): DayRound {
	const p = FIXED[id];
	if (!p) throw new Error('That one isn’t in practice.');
	return { id, ...p };
}
export const practiceIds = Object.keys(FIXED) as RoundId[];

/** What's been played, longest ago first; and what's in practice, as if it had just been: a stack never holds a puzzle everyone can try beforehand. */
const usedKeys = (type: RoundId) => {
	const open = FIXED[type]?.key.split('+') ?? [];
	return new Set([...(db().prepare('SELECT key FROM bs_used WHERE type = ? ORDER BY day').all(type) as { key: string }[]).map((x) => x.key).filter((k) => !open.includes(k)), ...open]);
};

const held = new Map<string, DayRound[]>();
/** The day's puzzles, made the first time they're needed. */
export function roundsFor(day: string): DayRound[] {
	const had = held.get(day);
	if (had) return had;
	const row = db().prepare('SELECT rounds FROM bs_days WHERE day = ?').get(day) as { rounds: string } | undefined;
	let rounds: DayRound[] | null = row ? JSON.parse(row.rounds) : null;
	// A day still to come, that nobody has played, is made afresh after a restart: its puzzles always
	// match the code that will mark them.
	if (rounds && day > dayNow() && !db().prepare('SELECT 1 FROM bs_plays WHERE day = ? LIMIT 1').get(day)) {
		rounds = null;
		db().prepare('DELETE FROM bs_used WHERE day = ?').run(day);
	}
	if (!rounds) {
		const recent: RoundId[][] = [];
		for (let k = 1; k <= COOLDOWN; k++) {
			const r = db().prepare('SELECT rounds FROM bs_days WHERE day = ?').get(addDays(day, -k)) as { rounds: string } | undefined;
			recent.push(r ? (JSON.parse(r.rounds) as DayRound[]).map((x) => x.id) : []);
		}
		// A random seed, thrown away: nobody can work out a day's puzzles from the code.
		const seed = crypto.randomBytes(16).toString('hex');
		setDay(day);
		const ids = lineup(seed, recent);
		const make = (id: RoundId, k: string): DayRound => ({ id, ...maker(id).make(rng(`${seed}:${k}`), usedKeys(id)) });
		const all = (rounds = ids.map((id, i) => {
			const r = make(id, String(i));
			if (info(id).family === 'sound') r.quiet = make(standIn(rng(`${seed}:quiet`), ids, recent), `${i}q`);
			return r;
		}));
		db().transaction(() => {
			db().prepare('INSERT INTO bs_days (day, rounds, made_at) VALUES (?, ?, ?) ON CONFLICT(day) DO UPDATE SET rounds = excluded.rounds, made_at = excluded.made_at').run(day, JSON.stringify(all), Date.now());
			for (const r of [...all, ...all.flatMap((x) => x.quiet ?? [])]) for (const k of r.key.split('+')) db().prepare('INSERT INTO bs_used (type, key, day) VALUES (?, ?, ?) ON CONFLICT(type, key) DO UPDATE SET day = excluded.day').run(r.id, k, day);
		})();
	}
	if (held.size > 6) held.clear();
	held.set(day, rounds);
	return rounds;
}

let warmed = '';
/** Have tomorrow's ready before the reset. */
export function warm() {
	const t = addDays(dayNow(), 1);
	if (warmed === t) return;
	warmed = t;
	setTimeout(async () => {
		// If new questions are being written for This Week, wait for them.
		await newsSettled();
		try {
			roundsFor(t);
		} catch (err) {
			console.error('[brainstack] tomorrow', err);
		}
	}, 3000).unref();
}

/** One puzzle of any kind, for trying rounds out while developing (nothing is kept). */
export function sample(id: RoundId, seed: string): DayRound {
	setDay(dayNow());
	return { id, ...maker(id).make(rng(`bench:${id}:${seed}`), new Set()) };
}
