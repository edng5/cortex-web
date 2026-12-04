// Rod Rage's record book: the matches you've finished, and career totals made from them. It's kept
// with the game's save (so it follows your account). The newest matches are listed one by one; the
// totals go on counting after old ones drop off the list.
import { TICK, type Team } from './constants';
import { emptyTally, type State, type Tally } from './sim';

export type Kind = 'solo' | '1v1' | '2v2';

/** One side of a match. */
export interface Side extends Tally {
	shots: number;
	passes: number;
	traps: number;
	/** Skill points. */
	pts: number;
}

export interface MatchRecord {
	id: string;
	/** When it ended (ms). */
	at: number;
	kind: Kind;
	/** Single player: the computer's level. */
	level: number;
	arcade: boolean;
	/** Who you played, and (2 v 2) who with. */
	vs: string;
	mate?: string;
	/** 2 v 2: the rods that were yours. */
	pair?: 'defence' | 'attack';
	won: boolean;
	/** Ended because someone left. */
	forfeit: boolean;
	/** Yours, theirs (golden corners count double). */
	score: [number, number];
	secs: number;
	/** Your side, theirs. */
	sides: [Side, Side];
}

export interface Career {
	played: number;
	won: number;
	/** Goals for and against, as scored on the board. */
	scored: number;
	conceded: number;
	/** Wins in a row (below zero: losses in a row), and the longest winning run. */
	run: number;
	bestRun: number;
	/** The widest winning margin, as [yours, theirs]. */
	biggest: [number, number] | null;
	secs: number;
	/** Time the ball was in play for either side (for possession over all matches). */
	contested: number;
	/** Your side added up (`chain` and `top` are your records). */
	sum: Side;
	/** [won, lost] by opponent: 'cpu0' … 'cpu3', '1v1', '2v2'. */
	by: Record<string, [number, number]>;
}

export interface Book {
	career: Career;
	/** Newest first. */
	matches: MatchRecord[];
}

/** How many matches the history lists (the career totals count every one). */
export const KEPT = 10;

const emptySide = (): Side => ({ ...emptyTally(), shots: 0, passes: 0, traps: 0, pts: 0 });
export const emptyBook = (): Book => ({
	career: { played: 0, won: 0, scored: 0, conceded: 0, run: 0, bestRun: 0, biggest: null, secs: 0, contested: 0, sum: emptySide(), by: {} },
	matches: []
});

/** A finished match, seen from `team`'s side. */
export function matchRecord(s: State, team: Team, about: Pick<MatchRecord, 'id' | 'at' | 'kind' | 'level' | 'arcade' | 'vs' | 'mate' | 'pair' | 'forfeit'>): MatchRecord {
	const side = (t: number): Side => {
		const tally = s.tally?.[t] ?? emptyTally();
		return { ...tally, rods: [...tally.rods], skills: { ...tally.skills }, top: Math.round(tally.top), hold: Math.round(tally.hold * 10) / 10, ...s.stats[t], pts: s.pts[t] };
	};
	return { ...about, won: s.winner == team, score: [s.score[team], s.score[1 - team]], secs: Math.round(s.n * TICK), sides: [side(team), side(1 - team)] };
}

/** Writes a match into the book. False if it's already there (a finished room seen again). */
export function addMatch(book: Book, m: MatchRecord): boolean {
	if (book.matches.some((o) => o.id == m.id)) return false;
	book.matches = [m, ...book.matches].slice(0, KEPT);
	const c = book.career;
	const mine = m.sides[0];
	c.played++;
	if (m.won) c.won++;
	c.scored += m.score[0];
	c.conceded += m.score[1];
	c.run = m.won ? Math.max(0, c.run) + 1 : Math.min(0, c.run) - 1;
	c.bestRun = Math.max(c.bestRun, c.run);
	// A walk-over doesn't count as a big win.
	if (m.won && !m.forfeit && (!c.biggest || m.score[0] - m.score[1] > c.biggest[0] - c.biggest[1])) c.biggest = [m.score[0], m.score[1]];
	c.secs += m.secs;
	c.contested += mine.hold + m.sides[1].hold;
	const sum = c.sum;
	for (const k of ['shots', 'passes', 'traps', 'pts', 'own', 'gold', 'saves', 'blocks', 'perfect', 'items', 'hold'] as const) sum[k] += mine[k];
	sum.chain = Math.max(sum.chain, mine.chain);
	sum.top = Math.max(sum.top, mine.top);
	mine.rods.forEach((n, i) => (sum.rods[i] += n));
	for (const [name, n] of Object.entries(mine.skills)) sum.skills[name] = (sum.skills[name] ?? 0) + n;
	const key = m.kind == 'solo' ? `cpu${m.level}` : m.kind;
	const [w, l] = c.by[key] ?? [0, 0];
	c.by[key] = m.won ? [w + 1, l] : [w, l + 1];
	return true;
}

/** Goals struck by a side's own rods (own goals handed to it, and doubles, aside). */
export const struckIn = (s: Side) => s.rods.reduce((a, b) => a + b, 0);
const percent = (part: number, whole: number) => (whole > 0 ? Math.round((100 * part) / whole) : 0);
export const accuracy = (s: Side) => Math.min(100, percent(struckIn(s), s.shots));
export const possession = (hold: number, whole: number) => percent(hold, whole);
/** A shot's speed in the pub's terms (the hardest the table allows is about 59 km/h). */
export const kmh = (speed: number) => Math.round(speed * 0.028);
export function clock(secs: number): string {
	const h = Math.floor(secs / 3600);
	const m = Math.floor(secs / 60) % 60;
	return h ? `${h} h ${m} min` : `${m}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;
}
