// Signing in Wildbytes: Cortex Core (the Windows game) by pairing it with the website, like a TV app.
//
//   1. The game asks for a pairing: it gets a short code to show the player, and a device secret it keeps.
//   2. The player opens /wildbytes/pair on the site, signs in as usual, checks the code and connects.
//   3. The game, polling with its device secret, then receives a device token (once) and keeps it.
//   4. Each time it plays, the game trades the device token for a short-lived world ticket, the same
//      kind the /world page gives the browser.
//
// Security model (as for website sessions, see auth.ts):
// - The site stores only hashes: sha256 of device secrets and device tokens, and an HMAC of each code.
// - Codes are 8 characters from 32 (about 10^12), expire after 10 minutes, are single use, and can
//   only be used by someone signed in to the site. Connecting is rate-limited per account.
// - Device tokens last 180 days from their last use. The player can see and sign out their devices
//   on the pairing page; deleting the account deletes them.
// - Tickets from a device never carry admin powers.
import crypto from 'node:crypto';
import { getDb } from './db';
import { blindIndex, decrypt, hashToken, randomToken } from './crypto';
import { getPlayerName } from './player-name';

const PAIR_MS = 10 * 60_000;
const DEVICE_MS = 180 * 86_400_000;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I

let ready = false;
function db() {
	const d = getDb();
	if (!ready) {
		d.exec(`
			CREATE TABLE IF NOT EXISTS wb_pairings (
				device_hash TEXT PRIMARY KEY,      -- sha256 of the game's device secret
				code_hash   TEXT NOT NULL UNIQUE,  -- HMAC of the code shown to the player
				user_id     TEXT REFERENCES users(id) ON DELETE CASCADE,  -- set once the player connects it
				label       TEXT NOT NULL,
				created_at  INTEGER NOT NULL,
				expires_at  INTEGER NOT NULL
			);
			CREATE TABLE IF NOT EXISTS wb_devices (
				id          TEXT PRIMARY KEY,      -- a public id, for listing and signing out
				token_hash  TEXT NOT NULL UNIQUE,  -- sha256 of the device token
				user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
				label       TEXT NOT NULL,
				created_at  INTEGER NOT NULL,
				last_used   INTEGER NOT NULL,
				expires_at  INTEGER NOT NULL
			);
			CREATE INDEX IF NOT EXISTS wb_devices_user ON wb_devices(user_id);
		`);
		ready = true;
	}
	const now = Date.now();
	d.prepare('DELETE FROM wb_pairings WHERE expires_at < ?').run(now);
	d.prepare('DELETE FROM wb_devices WHERE expires_at < ?').run(now);
	return d;
}

const codeHash = (code: string) => blindIndex('wildbytes-pair', code);
/** Upper case, letters and digits only (players may type it with a dash, spaces or in lower case). */
export const normaliseCode = (raw: string) => String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
export const showCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

function newCode() {
	const b = crypto.randomBytes(8);
	return Array.from(b, (x) => ALPHABET[x & 31]).join('');
}

/** Step 1 (the game): a code to show and a device secret to poll with. */
export function startPairing(label: string) {
	const d = db();
	const device = randomToken();
	const now = Date.now();
	let code = newCode();
	for (let k = 0; k < 5 && d.prepare('SELECT 1 FROM wb_pairings WHERE code_hash = ?').get(codeHash(code)); k++) code = newCode();
	d.prepare('INSERT INTO wb_pairings (device_hash, code_hash, user_id, label, created_at, expires_at) VALUES (?, ?, NULL, ?, ?, ?)').run(
		hashToken(device),
		codeHash(code),
		label.slice(0, 60) || 'Wildbytes on Windows',
		now,
		now + PAIR_MS
	);
	return { code: showCode(code), device, expiresIn: PAIR_MS / 1000 };
}

/** Step 2 (the player, signed in on the site): connect the game showing this code to their account. */
export function approvePairing(userId: string, rawCode: string): 'ok' | 'unknown' | 'used' {
	const code = normaliseCode(rawCode);
	if (code.length != 8) return 'unknown';
	const d = db();
	const row = d.prepare('SELECT device_hash, user_id FROM wb_pairings WHERE code_hash = ?').get(codeHash(code)) as { device_hash: string; user_id: string | null } | undefined;
	if (!row) return 'unknown';
	if (row.user_id) return 'used';
	d.prepare('UPDATE wb_pairings SET user_id = ? WHERE device_hash = ? AND user_id IS NULL').run(userId, row.device_hash);
	return 'ok';
}

/** Step 3 (the game, polling): 'pending' until the player connects it; then the device token, once. */
export function pollPairing(device: string): { status: 'pending' | 'expired' } | { status: 'ok'; token: string; name: string } {
	if (!device || device.length > 100) return { status: 'expired' };
	const d = db();
	const dh = hashToken(device);
	const row = d.prepare('SELECT user_id, label FROM wb_pairings WHERE device_hash = ?').get(dh) as { user_id: string | null; label: string } | undefined;
	if (!row) return { status: 'expired' };
	if (!row.user_id) return { status: 'pending' };
	const token = randomToken();
	const now = Date.now();
	d.transaction(() => {
		d.prepare('DELETE FROM wb_pairings WHERE device_hash = ?').run(dh);
		d.prepare('INSERT INTO wb_devices (id, token_hash, user_id, label, created_at, last_used, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
			crypto.randomBytes(9).toString('base64url'),
			hashToken(token),
			row.user_id,
			row.label,
			now,
			now,
			now + DEVICE_MS
		);
	})();
	return { status: 'ok', token, name: playerName(row.user_id) };
}

function playerName(userId: string) {
	const nick = getPlayerName(userId);
	if (nick) return nick;
	const u = getDb().prepare('SELECT name_enc FROM users WHERE id = ?').get(userId) as { name_enc: string | null } | undefined;
	return (u?.name_enc ? decrypt(u.name_enc) : null)?.split(' ')[0]?.slice(0, 16) || 'Courier';
}

/** Step 4 (the game, each time it plays): who this device token belongs to, or null. Use renews it. */
export function deviceUser(token: string): { userId: string; name: string } | null {
	if (!token || token.length > 100) return null;
	const d = db();
	const th = hashToken(token);
	const row = d.prepare('SELECT user_id FROM wb_devices WHERE token_hash = ?').get(th) as { user_id: string } | undefined;
	if (!row) return null;
	const now = Date.now();
	d.prepare('UPDATE wb_devices SET last_used = ?, expires_at = ? WHERE token_hash = ?').run(now, now + DEVICE_MS, th);
	return { userId: row.user_id, name: playerName(row.user_id) };
}

export function listDevices(userId: string) {
	return (db().prepare('SELECT id, label, created_at, last_used FROM wb_devices WHERE user_id = ? ORDER BY last_used DESC').all(userId) as {
		id: string;
		label: string;
		created_at: number;
		last_used: number;
	}[]).map((r) => ({ id: r.id, label: r.label, created: r.created_at, lastUsed: r.last_used }));
}

/** Sign a device out (only the owner's own devices). */
export function revokeDevice(userId: string, id: string) {
	return db().prepare('DELETE FROM wb_devices WHERE id = ? AND user_id = ?').run(String(id), userId).changes > 0;
}
