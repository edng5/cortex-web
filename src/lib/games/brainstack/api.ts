// Talking to Brainstack's server, and this device's settings.
import type { Today } from './types';

export class ApiError extends Error {}
export async function get<T>(action: string): Promise<T> {
	return read<T>(fetch(`/api/brainstack/${action}`));
}
export async function post<T>(action: string, body: object = {}): Promise<T> {
	return read<T>(fetch(`/api/brainstack/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
}
async function read<T>(req: Promise<Response>): Promise<T> {
	let res: Response;
	try {
		res = await req;
	} catch {
		throw new ApiError('Can’t reach the server. Check your connection and try again.');
	}
	const data = await res.json().catch(() => null);
	if (!res.ok) throw new ApiError(data?.message ?? 'Something went wrong. Try again.');
	return data as T;
}

/** Settings kept in this browser, and synced to the account with the other games' saves. */
export const SAVE_KEY = 'brainstack-save';
export interface Settings {
	light: boolean;
	calm: boolean;
	/** Round types whose "how to play" line has been seen. */
	seen: string[];
}
export function loadSettings(): Settings {
	try {
		const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}');
		return { light: !!s.light, calm: !!s.calm, seen: Array.isArray(s.seen) ? s.seen : [] };
	} catch {
		return { light: false, calm: false, seen: [] };
	}
}
export function saveSettings(s: Settings) {
	try {
		localStorage.setItem(SAVE_KEY, JSON.stringify(s));
	} catch {
		/* no storage */
	}
}

const BLOCK: Record<string, string> = { knowledge: '🟨', logic: '🟦', speed: '🟥', words: '🟧', eye: '🟪', sound: '🟩' };
/** The result to share: the stack in blocks, with nothing given away. */
export function shareText(t: Today): string {
	const rows = [...t.results].reverse().map((r) => {
		const f = t.lineup[r.i].family ?? 'logic';
		return BLOCK[f].repeat(Math.max(1, Math.round(r.base / 20)));
	});
	const s = t.standing!;
	return [`Brainstack #${t.no}`, ...rows, `${s.grade} · ${placed(s.topPct)}${t.me.streak > 1 ? ` · 🔥${t.me.streak}` : ''}`].join('\n');
}
/** Where you finished, put the kinder way round: "Top 12%", or who you beat from halfway down. */
export const placed = (topPct: number) => (topPct <= 50 ? `Top ${Math.max(1, Math.round(topPct))}%` : `Ahead of ${Math.max(0, Math.round(100 - topPct))}%`);
export function clock(ms: number): string {
	const s = Math.max(0, Math.ceil(ms / 1000));
	const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
	if (h >= 48) return `${Math.floor(h / 24)} days`;
	return h ? `${h}h ${m}m` : m ? `${m}m ${s % 60}s` : `${s}s`;
}
export const buzz = (p: number | number[]) => {
	try {
		navigator.vibrate?.(p);
	} catch {
		/* not on this device */
	}
};
