// POST /api/wildbytes/pair/poll { device } → { status: 'pending' | 'expired' } or, once the player has
// connected the game on the site, { status: 'ok', token, name } (only once: the game keeps the token).
import { error, json } from '@sveltejs/kit';
import { rateLimit } from '$lib/server/ratelimit';
import { pollPairing } from '$lib/server/wildbytes-devices';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, getClientAddress }) => {
	if (!rateLimit(`wbpoll:${getClientAddress()}`, 400)) error(429, 'Slow down.');
	const body = (await request.json().catch(() => ({}))) as { device?: unknown };
	return json(pollPairing(typeof body.device == 'string' ? body.device : ''));
};
