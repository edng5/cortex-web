// What Brainstack uses to write questions by itself: asking Gemini (with the same key and model as
// Cortex), and the checks every question has to pass, since nobody reads them before they're played.
import { db } from './store';
import { BANNED_STEMS, BANNED_WORDS } from '$lib/server/profanity';

export interface Brain { key: string; model: string }
/** A question with four options, and the sentence that proves the answer. */
export interface Sourced { q: string; options: string[]; right: number; source: string }

/** Lower case, no accents or punctuation, with a space at each end (so whole words can be looked for). */
export const flat = (s: string) => ` ${s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’'`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
/** Things a light daily puzzle leaves alone, however well known. */
const GRIM = /\b(kill(s|ed|ing)?|dead|death|die[sd]?|dying|deadly|fatal\w*|murder\w*|assassin\w*|massacre\w*|genocid\w*|war|wars|wartime|warfare|battle\w*|invasion|invade[sd]?|airstrikes?|strikes? on|missiles?|bomb\w*|explosion|shooting\w*|gunm[ae]n|shot|stabb\w*|attack\w*|terror\w*|hostage\w*|kidnap\w*|abduct\w*|rape\w*|sexual\w*|abus\w*|assault\w*|arrest\w*|convict\w*|sentenced|prison\w*|jail\w*|indict\w*|trial|guilty|lawsuit|crash\w*|collision|derail\w*|capsiz\w*|earthquakes?|floods?|flooding|landslides?|wildfires?|hurricane|cyclone|typhoon|tornado|famine|outbreak|epidemic|casualt\w*|injur\w*|wounded|victims?|missing|suicide|coup|militants?|militia|troops|rebels?|insurgen\w*|cartel|drug traffick\w*|protest\w*|riots?|impeach\w*|election\w*|referendum|prime minister|president|parliament\w*|opposition|far-right|far-left|abortion|sex|semen|sperm\w*|genital\w*|gonads?|testic\w*|penis\w*|vagin\w*|hymen|menstru\w*|orgasm\w*|porn\w*|erotic\w*)\b/i;
/** Words that are only matter-of-fact where the body and its illnesses are the subject: heart attacks, flu shots. */
const CLINICAL = /\b(injur\w*|wounded|attack\w*|shot|outbreak|epidemic|invade[sd]?|missing|trial)\b/gi;
/** The first such word in a text, if any. (Titles that only sound it are fine.) */
export const grim = (s: string, medical = false): string | null => (medical ? s.replace(CLINICAL, ' ') : s).replace(/\b(star wars|god of war|gears of war|war and peace|the war of the worlds)\b/gi, ' ').match(GRIM)?.[0] ?? null;
export const rude = (s: string) => {
	const words = flat(s).trim().split(' ');
	return words.some((w) => BANNED_WORDS.includes(w) || BANNED_STEMS.some((b) => b.length >= 4 && w.includes(b)));
};
/** What's wrong with a question, or null if nothing is. */
export function problem(x: Sourced, notes: string, medical = false): string | null {
	if (typeof x?.q !== 'string' || typeof x.source !== 'string' || !Array.isArray(x.options) || x.options.some((o) => typeof o !== 'string')) return 'not a question';
	const opts = x.options.map(flat);
	if (x.options.length !== 4 || new Set(opts).size !== 4 || opts.some((o) => !o.trim())) return 'needs four different options';
	if (!Number.isInteger(x.right) || x.right < 0 || x.right > 3) return 'no right answer marked';
	if (x.q.length < 20 || x.q.length > 170 || !x.q.trim().endsWith('?')) return 'too long, too short or not a question';
	if (x.options.some((o) => o.length > 44)) return 'an option is too long';
	const src = flat(x.source), right = opts[x.right];
	if (src.trim().length < 30 || !flat(notes).includes(src.trim())) return 'its sentence isn’t in the notes';
	if (!src.includes(right)) return 'the answer isn’t in its sentence';
	if (opts.some((o, i) => i !== x.right && src.includes(o))) return 'a wrong answer is in its sentence too';
	if (flat(x.q).includes(right)) return 'the question gives the answer away';
	const all = `${x.q} ${x.options.join(' ')} ${x.source}`;
	const bad = grim(all, medical);
	if (bad) return `not for this game (${bad})`;
	if (rude(all)) return 'a rude word';
	return null;
}


// ── Our share ──
// The free plan allows 500 requests a day for everything on the site, Cortex's own answers included, so
// Brainstack keeps to a part of it: BRAINSTACK_AI_DAILY, or this many. Writing questions stops earlier
// than marking answers does. (Google's day starts at midnight in California.)
const DAILY = 160, WRITING = 0.6;
const theirDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
let outUntil = 0;
/** How many requests have been made today, and how many may be. */
export const spent = () => ({ n: (db().prepare('SELECT n FROM bs_ai WHERE day = ?').get(theirDay()) as { n: number } | undefined)?.n ?? 0, of: Number(process.env.BRAINSTACK_AI_DAILY) || DAILY });
function spend(share: 'writing' | 'marking') {
	if (Date.now() < outUntil) throw new Error('Gemini’s daily limit is used up');
	const { n, of } = spent();
	if (n >= of * (share === 'writing' ? WRITING : 1)) throw new Error('Brainstack’s share of Gemini is used up for today');
	db().prepare('INSERT INTO bs_ai (day, n) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET n = n + 1').run(theirDay());
}
/** The whole day's allowance is gone: there's no use asking again before it's back. */
async function used(res: Response): Promise<boolean> {
	if (res.status !== 429) return false;
	const t = await res.clone().text().catch(() => '');
	if (!/PerDay/.test(t)) return false;
	outUntil = Date.now() + Math.min(12 * 3600, Number(t.match(/"retryDelay":\s*"(\d+)/)?.[1]) || 3600) * 1000;
	return true;
}

/** Ask for an answer in a set shape. (Through Gemini, like Cortex, with the same key and model.) */
export async function ask<T>(b: Brain, system: string, text: string, item: object, { waits = [10, 30, 60, 120, 240], ms = 150_000, share = 'writing' }: { /** Seconds before each new try, when it's busy. */ waits?: number[]; ms?: number; share?: 'writing' | 'marking' } = {}): Promise<T[]> {
	const send = () => (spend(share), fetch(`https://generativelanguage.googleapis.com/v1beta/models/${b.model}:generateContent`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', 'x-goog-api-key': b.key },
		body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text }] }], generationConfig: { maxOutputTokens: 8192, responseMimeType: 'application/json', responseSchema: { type: 'ARRAY', items: item } } }),
		signal: AbortSignal.timeout(ms)
	}).catch(() => null));
	let res = await send();
	// Too busy: worth waiting for, since nobody is.
	for (const secs of waits) {
		if (res && ((res.status !== 429 && res.status < 500) || (await used(res)))) break;
		await new Promise((ok) => setTimeout(ok, secs * 1000));
		res = await send();
	}
	if (res && (await used(res))) throw new Error('Gemini’s daily limit is used up');
	if (!res?.ok) throw new Error(`Gemini ${res ? `answered ${res.status}` : 'took too long'}`);
	const out = ((await res.json()).candidates?.[0]?.content?.parts ?? []).filter((p: { thought?: boolean }) => !p.thought).map((p: { text?: string }) => p.text ?? '').join('');
	const got = JSON.parse(out);
	return Array.isArray(got) ? got : [];
}

/** Ask Wikipedia for something. When it's busy it says so, sometimes with a 200, and it's worth waiting for. */
export async function wiki(q: Record<string, string>): Promise<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
	for (let i = 0; i < 6; i++) {
		const r = await fetch('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ format: 'json', formatversion: '2', action: 'query', redirects: '1', ...q }), { headers: { 'user-agent': 'daily-puzzle-data/1.0' }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
		const d = r?.ok ? await r.json().catch(() => null) : null;
		if (d && !d.error) return d;
		await new Promise((ok) => setTimeout(ok, 5000 * (i + 1)));
	}
	throw new Error('Wikipedia isn’t answering');
}
