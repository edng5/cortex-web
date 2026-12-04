// What Rod Rage's browser and server say to each other over the WebSocket (/ws/foosball).
import { RODS, TEAM_RODS, type Team } from './constants';
import { idleCmd, type Cmd, type Ev, type State } from './sim';

export const SOCKET_PATH = '/ws/foosball';
export type Mode = '1v1' | '2v2';
export const GOAL_CHOICES = [5, 8, 10];
/** How briskly unworked rods guard in online games (the same for both sides). */
export const ONLINE_GUARD: [number, number] = [0.5, 0.5];

export const seatCount = (mode: Mode) => (mode == '1v1' ? 2 : 4);
export const seatTeam = (mode: Mode, seat: number): Team => (mode == '1v1' ? (seat as Team) : seat < 2 ? 0 : 1);
/** The rods a seat works: everything in 1v1; in 2v2 the back pair or the front pair. */
export function seatRods(mode: Mode, seat: number): number[] {
	const rods = TEAM_RODS[seatTeam(mode, seat)];
	return mode == '1v1' ? rods : seat % 2 ? rods.slice(2) : rods.slice(0, 2);
}
export const seatName = (mode: Mode, seat: number) => `${seatTeam(mode, seat) ? 'Red' : 'Blue'}${mode == '1v1' ? '' : seat % 2 ? ' attack' : ' defence'}`;

export interface SeatInfo {
	name: string;
	/** A computer player's level, or null for a person. */
	bot: number | null;
	online: boolean;
}
export interface RoomInfo {
	t: 'room';
	code: string;
	mode: Mode;
	quick: boolean;
	arcade: boolean;
	goals: number;
	host: boolean;
	/** Your seat. */
	you: number;
	seats: (SeatInfo | null)[];
	phase: 'lobby' | 'play' | 'over';
	/** Seats that want a rematch. */
	rematch: number[];
	/** Why a finished match ended early, if it did. */
	note?: string;
}

export type ServerMessage =
	| RoomInfo
	/** The match as it is (n: the last of your inputs it includes), and what has happened. */
	| { t: 's'; n: number; s: State; ev: Ev[] }
	| { t: 'pong'; c: number }
	| { t: 'err'; m: string }
	| { t: 'out'; m?: string };

/** One rod's orders, packed: [rod, slide, offset | null, buttons, pass, aim, curl]. */
export type Packed = [number, number, number | null, number, number, number, number];
export type ClientMessage =
	| { t: 'create'; mode: Mode; arcade: boolean; goals: number }
	| { t: 'join'; code: string }
	| { t: 'quick'; mode: Mode }
	| { t: 'seat'; seat: number }
	| { t: 'bot'; seat: number; level: number | null }
	| { t: 'opts'; arcade: boolean; goals: number }
	| { t: 'start' }
	| { t: 'in'; n: number; c: Packed[] }
	| { t: 'rematch' }
	| { t: 'lobby' }
	| { t: 'leave' }
	| { t: 'ping'; c: number };

const round = (v: number) => Math.round(v * 1000) / 1000;
export const pack = (rod: number, c: Cmd): Packed => [rod, round(c.m), c.y == null ? null : round(c.y), (c.k ? 1 : 0) | (c.t ? 2 : 0) | (c.l ? 4 : 0) | (c.al ? 8 : 0), c.a, round(c.aim), c.curl];

const within = (v: unknown, limit: number) => (typeof v == 'number' && Number.isFinite(v) ? Math.max(-limit, Math.min(limit, v)) : 0);
/** Reads a packed order, keeping every value in range (it comes from someone else's browser). */
export function unpack(p: unknown): [number, Cmd] | null {
	if (!Array.isArray(p) || p.length != 7) return null;
	const [rod, m, y, bits, a, aim, curl] = p as unknown[];
	if (!Number.isInteger(rod) || (rod as number) < 0 || (rod as number) >= RODS.length) return null;
	const b = Number(bits) | 0;
	const c = idleCmd();
	c.m = within(m, 1);
	c.y = y === null ? null : within(y, 200);
	c.k = !!(b & 1);
	c.t = !!(b & 2);
	c.l = !!(b & 4);
	c.al = !!(b & 8);
	c.a = [-2, -1, 1, 2].includes(a as number) ? (a as number) : 0;
	c.aim = within(aim, 1);
	c.curl = Math.sign(within(curl, 1));
	return [rod as number, c];
}
