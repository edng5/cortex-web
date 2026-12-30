// /wildbytes/pair: connect Wildbytes: Cortex Core (the Windows game) to your account. The game shows a code
// and opens this page; you sign in, check the code matches and connect. Also lists the PCs signed in,
// each with a sign-out button. (How it works: $lib/server/wildbytes-devices.ts.)
import { fail } from '@sveltejs/kit';
import { googleConfigured } from '$lib/server/google';
import { keysConfigured } from '$lib/server/crypto';
import { getPlayerName } from '$lib/server/player-name';
import { rateLimit } from '$lib/server/ratelimit';
import { approvePairing, listDevices, normaliseCode, revokeDevice, showCode } from '$lib/server/wildbytes-devices';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const u = locals.user;
	const code = normaliseCode(url.searchParams.get('code') ?? '');
	return {
		user: u ? { email: u.email, name: u.name, isMember: u.isMember, nickname: getPlayerName(u.id) } : null,
		auth: { ready: keysConfigured(), google: googleConfigured() },
		code: code.length == 8 ? showCode(code) : '',
		devices: u ? listDevices(u.id) : []
	};
};

export const actions: Actions = {
	connect: async ({ locals, request }) => {
		const u = locals.user;
		if (!u) return fail(401, { error: 'Sign in first.' });
		if (!rateLimit(`wbconnect:${u.id}`, 10)) return fail(429, { error: 'Too many tries. Wait a few minutes and try again.' });
		const code = String((await request.formData()).get('code') ?? '');
		const r = approvePairing(u.id, code);
		if (r == 'ok') return { connected: true };
		return fail(400, { error: r == 'used' ? 'That code has already been used.' : "That code isn't right, or it has expired. Check the code in the game, or start again there." });
	},
	signout: async ({ locals, request }) => {
		const u = locals.user;
		if (!u) return fail(401, { error: 'Sign in first.' });
		revokeDevice(u.id, String((await request.formData()).get('id') ?? ''));
		return { signedOut: true };
	}
};
