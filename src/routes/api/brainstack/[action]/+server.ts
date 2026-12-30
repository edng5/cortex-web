// Brainstack's API: GET today, boards, profile, feed, person?id=…, pic?id=…, clip?id=…; POST start, answer, again, step, card, fresh, restart, peek,
// pack, letgo, practice, skin, friend (and, for members and while developing, bench). BRAINSTACK_OPEN=0 closes it, if it ever has to be.
import fs from 'node:fs';
import path from 'node:path';
import { error, json } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';
import { ROUNDS, type RoundId, info } from '$lib/games/brainstack/types';
import { rateLimit } from '$lib/server/ratelimit';
import { Refused, addFriend, again, answer, bench, boards, consider, flag, freshStart, inPractice, keepWide, letGo, mayPic, notYet, openPack, peek, playerFor, practice, profile, restart, setSkin, start, step, today, useCard } from '$lib/server/brainstack/game';
import { geminiModel } from '$lib/server/gemini';
import { keepNews } from '$lib/server/brainstack/news';
import { keepBanks } from '$lib/server/brainstack/write';
import { captchaIds } from '$lib/server/brainstack/rounds/captcha';
import { ask, feed, person, react, reply, seen, setAnon, setPrivate, unfriend } from '$lib/server/brainstack/social';
import { picIds } from '$lib/server/brainstack/rounds/places';
import { logoIds } from '$lib/server/brainstack/rounds/quiz';
import { clipIds } from '$lib/server/brainstack/rounds/sound';
import type { RequestHandler } from './$types';

/** Gemini, if there's a key for it. */
const brain = () => (env.GEMINI_API_KEY ? { key: env.GEMINI_API_KEY, model: geminiModel() } : null);
const open = () => dev || env.BRAINSTACK_OPEN !== '0';
const tell = (err: unknown): never => {
	if (err instanceof Refused) error(400, err.message);
	throw err;
};

export const GET: RequestHandler = ({ params, locals, url, setHeaders }) => {
	if (!open()) error(404, 'Brainstack is closed just now. Try again later.');
	const p = playerFor(locals.user, locals.visitorId, false);
	if (params.action === 'pic' || params.action === 'clip') {
		const id = url.searchParams.get('id') ?? '', sound = params.action === 'clip';
		if (!(sound ? clipIds.has(id) : picIds.has(id) || logoIds.has(id) || captchaIds.has(id)) || !(dev || locals.user?.isMember || inPractice(id) || mayPic(p, id))) error(404, 'Nothing by that name.');
		const file = path.resolve(process.cwd(), 'data/brainstack', sound ? `sounds/${id}.mp3` : `pics/${id}.jpg`);
		return new Response(new Uint8Array(fs.readFileSync(file)), { headers: { 'content-type': sound ? 'audio/mpeg' : 'image/jpeg', 'cache-control': 'private, max-age=3600' } });
	}
	setHeaders({ 'cache-control': 'no-store' });
	if (params.action === 'today') {
		// The questions look after themselves: This Week's every few days, the other banks as they run
		// low (BRAINSTACK_NEWS=0 and BRAINSTACK_WRITE=0 stop new ones being written).
		// (While developing they're off unless asked for: it's the same allowance as the live site's.)
		const on = (v?: string) => (dev ? v === '1' : v !== '0');
		if (on(env.BRAINSTACK_NEWS)) keepNews(brain());
		if (on(env.BRAINSTACK_WRITE)) {
			keepBanks(brain());
			keepWide(brain());
		}
		const t = today(p);
		// (Members are the addresses listed in MEMBER_EMAILS.)
		t.me.vip = !!locals.user?.isMember;
		return json(t);
	}
	if (params.action === 'boards') return json(boards(p));
	if (params.action === 'profile') return json(profile(p));
	if (params.action === 'feed') return json(feed(p, Number(url.searchParams.get('before')) || undefined));
	if (params.action === 'person') {
		try {
			return json(person(p, url.searchParams.get('id') ?? ''));
		} catch (err) {
			tell(err);
		}
	}
	error(404, 'Not found.');
};

export const POST: RequestHandler = async ({ params, locals, request }) => {
	if (!open()) error(404, 'Brainstack is closed just now. Try again later.');
	// (Practice leaves nothing behind, a new guest included.)
	const p = playerFor(locals.user, locals.visitorId, params.action !== 'practice');
	// Plenty for playing; only stops floods.
	if (!rateLimit(`brainstack:${p.id}`, 240, 5 * 60_000)) error(429, 'Too fast. Wait a moment.');
	const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
	const i = Number(b.i), day = String(b.day ?? '');
	const round = ['start', 'answer', 'again', 'step', 'card', 'peek', 'flag'].includes(params.action);
	if (round && (!Number.isInteger(i) || i < 0 || i > 5)) error(400, 'Which round?');
	try {
		switch (params.action) {
			case 'start':
				return json(start(p, i, day, b.quiet === true));
			case 'answer': {
				// Looking at an answer that isn't on our list can take a moment, which isn't the player's.
				const now = Date.now();
				await consider(brain(), p, i, day, b.value, b.sure === true);
				return json(answer(p, i, day, b.value, b.keep === true, b.sure === true, now));
			}
			case 'again':
				return json(again(p, i, day));
			case 'step':
				return json(step(p, i, day, b.value));
			case 'card':
				return json(useCard(p, i, day, Number(b.card)));
			case 'peek':
				await consider(brain(), p, i, day, b.text, true);
				return json(peek(p, i, day, String(b.text ?? '')));
			case 'pack':
				return json(openPack(p, b.which === 'welcome' ? 'welcome' : 'weekly'));
			case 'letgo':
				return json(letGo(p, b.cards));
			case 'fresh':
				freshStart(p);
				return json({ ok: true });
			case 'restart':
				// Members only, whatever the page shows.
				if (!locals.user?.isMember) error(403, 'Starting over is for members.');
				restart(p, locals.visitorId);
				return json({ ok: true });
			case 'skin':
				setSkin(p, String(b.id ?? ''));
				return json({ ok: true });
			case 'flag':
				flag(p, i, day, Number(b.n) || 0);
				return json({ ok: true });
			case 'ask':
				return json(ask(p, String(b.id ?? '')));
			case 'reply':
				return json(reply(p, String(b.id ?? ''), b.yes === true));
			case 'unfriend':
				return json(unfriend(p, String(b.id ?? '')));
			case 'react':
				return json(react(p, Number(b.event) || 0, String(b.emoji ?? '')));
			case 'seen':
				seen(p);
				return json({ ok: true });
			case 'private':
				setPrivate(p, b.on === true);
				return json({ ok: true });
			case 'anon':
				setAnon(p, b.on === true);
				return json({ ok: true });
			case 'friend':
				return json(addFriend(p, String(b.code ?? '')));
			case 'practice': {
				// Anyone, as often as they like: always the same puzzle, and nothing counts. (Nobody's asked
				// about answers that aren't on the list, so practice can't use up the day's allowance.)
				const id = String(b.id) as RoundId;
				if (!Object.hasOwn(ROUNDS, id) || info(id).retired) error(400, 'Which round?');
				if (b.hint) return json({ hint: practice.hint(id, '') });
				if (Array.isArray(b.steps)) return json({ step: practice.steps(id, '', b.steps).at(-1) });
				if (b.left === undefined) return json(practice.start(id));
				const near = b.sure !== true ? practice.near(id, '', b.value) : [];
				return json(near.length ? { near } : { result: practice.answer(id, '', b.value, Math.max(0, Math.min(1, Number(b.left) || 0))) });
			}
			case 'bench': {
				// Members may try any kind of round; everyone else gets the same answer as for a page that isn't there.
				if (!dev && !locals.user?.isMember) break;
				const id = String(b.id) as RoundId;
				if (!(id in ROUNDS) || info(id).retired) error(400, 'Which round?');
				const wait = dev ? null : notYet(p, id);
				if (wait) error(400, wait);
				const seed = String(b.seed ?? '1').slice(0, 20);
				if (b.hint) return json({ hint: bench.hint(id, seed) });
				if (Array.isArray(b.steps)) return json({ step: bench.steps(id, seed, b.steps).at(-1) });
				const near = b.left !== undefined && b.sure !== true ? bench.near(id, seed, b.value) : [];
				if (near.length) return json({ near });
				if (b.left !== undefined) await bench.consider(brain(), id, seed, b.value);
				return json(b.left === undefined ? bench.start(id, seed) : { result: bench.answer(id, seed, b.value, Number(b.left) || 0) });
			}
		}
	} catch (err) {
		tell(err);
	}
	error(404, 'Not found.');
};
