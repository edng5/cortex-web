// What's worth telling friends about: kept as it happens, shown in the feed (social.ts).
import { db } from './store';

/**
 * `day`: a stack finished with something to show for it. `podium`: among the day's first three, once
 * it's over. `league`: moved up a league. `pull`: a very rare card. `badge`: one that came after the day.
 */
export type EventKind = 'day' | 'podium' | 'league' | 'pull' | 'badge';
export interface DayNews { best?: boolean; streak?: number; level?: number; skin?: string; badges?: string[] }
/** (Only players with an account have friends, so only theirs are kept.) */
export function tell(player: { id: string; user_id: string | null } | string, kind: EventKind, day: string, data: object) {
	if (typeof player !== 'string' && !player.user_id) return;
	const id = typeof player === 'string' ? player : player.id;
	if (!id.startsWith('u:')) return;
	db().prepare('INSERT INTO bs_events (player, kind, day, data, at) VALUES (?, ?, ?, ?, ?)').run(id, kind, day, JSON.stringify(data), Date.now());
}
/** Streaks worth a mention. */
export const MILES = new Set([3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 250, 300, 365, 500, 730, 1000]);
