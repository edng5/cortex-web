// Short-lived signed tickets for the game server (cortex-web's world server, src/lib/world/server): who's
// playing, checked there with the same key. Used by the /world page and by Wildbytes: Cortex Core.
import crypto from 'node:crypto';

const TICKET_MS = 10 * 60_000;

const live = () => process.env.NODE_ENV == 'production';

/** Guests are for trying things out on a test server (WORLD_ALLOW_GUESTS=1), and start afresh every time. Where people really play
 *  everybody signs in, whatever that says. */
export const guestsAllowed = () => process.env.WORLD_ALLOW_GUESTS == '1' && !live();

/** What tickets are signed with, the same here and on the game server. The stand-in's in the open, so it's never used where people
 *  really play: anybody could say they were anybody. */
export function ticketKey() {
	if (!process.env.AUTH_HMAC_KEY && live()) throw new Error('AUTH_HMAC_KEY isn’t set: nobody can be let into the game safely without it');
	return crypto.createHmac('sha256', process.env.AUTH_HMAC_KEY || 'dev-only-key').update('e-world-ticket').digest();
}

export function signWorldTicket(p: { uid: string; name: string; admin: boolean; guest: boolean }) {
	const key = ticketKey();
	const body = Buffer.from(JSON.stringify({ ...p, exp: Date.now() + TICKET_MS })).toString('base64url');
	return `${body}.${crypto.createHmac('sha256', key).update(body).digest('base64url')}`;
}

/** Where the game server listens, as the browser or the game should reach it. */
export function worldUrl(url: URL) {
	return process.env.WORLD_URL || `${url.protocol == 'https:' ? 'wss' : 'ws'}://${url.hostname}:${process.env.WORLD_PORT || 5180}`;
}
