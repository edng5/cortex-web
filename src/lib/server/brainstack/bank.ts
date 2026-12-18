// The question banks, as they grow: the lists in data/, plus what the server has written since (kept in
// the database, so nothing has to be pushed). Nothing is ever thrown away. A question comes back only
// when every newer one has had its turn, the longest ago first; the one exception is a new question
// that several players have reported, which is set aside.
import { db } from './store';

/** This many players saying a written question is wrong sets it aside. */
const REPORTS = 3;

let held = new Map<string, unknown[]>();
/** What's been added to a list. */
export function extra<T>(bank: string): T[] {
	let x = held.get(bank) as T[] | undefined;
	if (!x) {
		x = (db().prepare('SELECT item FROM bs_bank WHERE bank = ? AND off = 0 ORDER BY made_at, key').all(bank) as { item: string }[]).map((r) => JSON.parse(r.item) as T);
		held.set(bank, x);
	}
	return x;
}
/** A list, with everything that's been added to it. */
export const all = <T>(bank: string, base: readonly T[]): readonly T[] => {
	const more = extra<T>(bank);
	return more.length ? [...base, ...more] : base;
};
/** Add to a list. False if it's there already. */
export function add(bank: string, key: string, item: unknown, source?: string): boolean {
	const ok = db().prepare('INSERT OR IGNORE INTO bs_bank (bank, key, item, source, made_at) VALUES (?, ?, ?, ?, ?)').run(bank, key, JSON.stringify(item), source ?? null, Date.now()).changes > 0;
	if (ok) held.delete(bank);
	return ok;
}
/** Set a written question aside, or bring it back. */
export function setAside(key: string, off = true): boolean {
	const ok = db().prepare('UPDATE bs_bank SET off = ? WHERE key = ?').run(off ? 1 : 0, key).changes > 0;
	held = new Map();
	return ok;
}
/** A player says there's a mistake in a question. (The lists in data/ were checked by hand: reports on those are only noted.) */
export function report(type: string, key: string, player: string) {
	db().prepare('INSERT OR IGNORE INTO bs_flags (type, key, player, at) VALUES (?, ?, ?, ?)').run(type, key, player, Date.now());
	const n = (db().prepare('SELECT COUNT(*) n FROM bs_flags WHERE type = ? AND key = ?').get(type, key) as { n: number }).n;
	// (Songs are kept under a key of their own, which Chart Year doesn't use.)
	if (n >= REPORTS && !setAside(key)) setAside(`s${key}`);
}
