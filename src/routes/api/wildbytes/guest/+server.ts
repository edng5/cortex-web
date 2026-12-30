// POST /api/wildbytes/guest → a guest ticket, only where the game server allows guests (local testing:
// WORLD_ALLOW_GUESTS=1, the same rule as the /world page). 404 everywhere else.
import { error, json } from '@sveltejs/kit';
import crypto from 'node:crypto';
import { guestsAllowed, signWorldTicket, worldUrl } from '$lib/server/world-ticket';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ url }) => {
	if (!guestsAllowed()) error(404, 'Not found');
	const n = crypto.randomBytes(2).readUInt16BE() % 1000;
	return json({ ticket: signWorldTicket({ uid: `g:${crypto.randomBytes(6).toString('hex')}`, name: `Guest ${n}`, admin: false, guest: true }), worldUrl: worldUrl(url), name: `Guest ${n}` });
};
