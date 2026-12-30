// POST /api/wildbytes/pair → { code, device, expiresIn, url }: Wildbytes: Cortex Core (the Windows game) starts
// signing in. It shows the code, opens url in the browser, and polls /api/wildbytes/pair/poll with device.
import { error, json } from '@sveltejs/kit';
import { rateLimit } from '$lib/server/ratelimit';
import { startPairing } from '$lib/server/wildbytes-devices';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, getClientAddress, url }) => {
	if (!rateLimit(`wbpair:${getClientAddress()}`, 10)) error(429, 'Too many sign-in attempts. Try again in a few minutes.');
	const body = (await request.json().catch(() => ({}))) as { label?: unknown };
	const label = typeof body.label == 'string' ? body.label.replace(/[^\w .:()-]/g, '').trim() : '';
	const p = startPairing(label);
	return json({ ...p, url: `${url.origin}/wildbytes/pair?code=${encodeURIComponent(p.code)}` });
};
