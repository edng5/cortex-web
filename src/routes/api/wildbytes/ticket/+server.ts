// POST /api/wildbytes/ticket { token } → { ticket, worldUrl, name }: the game trades its device token for a
// short-lived world ticket each time it connects. 401 if the device was signed out or has expired.
import { error, json } from '@sveltejs/kit';
import { rateLimit } from '$lib/server/ratelimit';
import { deviceUser } from '$lib/server/wildbytes-devices';
import { signWorldTicket, worldUrl } from '$lib/server/world-ticket';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, getClientAddress, url }) => {
	if (!rateLimit(`wbticket:${getClientAddress()}`, 60)) error(429, 'Slow down.');
	const body = (await request.json().catch(() => ({}))) as { token?: unknown };
	const who = deviceUser(typeof body.token == 'string' ? body.token : '');
	if (!who) error(401, 'This PC is signed out. Sign in again from the game.');
	return json({ ticket: signWorldTicket({ uid: who.userId, name: who.name, admin: false, guest: false }), worldUrl: worldUrl(url), name: who.name });
};
