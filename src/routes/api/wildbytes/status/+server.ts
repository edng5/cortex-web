// GET /api/wildbytes/status → { up, online, max, full, behind }: how many are on the Wildbytes: Cortex Core server, for the
// game's title screen (Play is off when it's full or down). Asks the world server (same host) for its /status.
import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	const url = env.WORLD_STATUS_URL || `http://127.0.0.1:${env.WORLD_PORT || 5180}/status`;
	try {
		const r = await fetch(url, { signal: AbortSignal.timeout(1500) });
		if (!r.ok) return json({ up: false });
		const s = (await r.json()) as { online: number; max: number; full: boolean; behind?: 1 };
		return json({ up: true, online: s.online, max: s.max, full: s.full, ...(s.behind && { behind: 1 }) }, { headers: { 'Cache-Control': 'no-store' } });
	} catch {
		return json({ up: false });
	}
};
