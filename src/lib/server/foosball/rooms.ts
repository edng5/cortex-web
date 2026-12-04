// Online Rod Rage (1v1 and 2v2). A signed-in player makes a room and shares its 6-digit code, or
// takes a quick match; empty seats can be filled by computer players. The match runs here, 60
// steps a second: players only send what their rods should do, and get the table back 30 times a
// second, so nobody's browser decides anything. A player who drops has a computer play their rods
// until they're back; after 45 seconds the seat is given up (a team with nobody left forfeits).
//
// Rooms live in memory (one server).
import crypto from 'node:crypto';
import type { WebSocket } from 'ws';
import { Bot } from '$lib/games/foosball/ai';
import { RODS, TICK, WIN_GOALS, type Team } from '$lib/games/foosball/constants';
import { GOAL_CHOICES, ONLINE_GUARD, seatCount, seatRods, seatTeam, unpack, type Mode, type RoomInfo, type ServerMessage } from '$lib/games/foosball/protocol';
import { createState, step, type Cmd, type Ev, type Orders, type State } from '$lib/games/foosball/sim';
import { rateLimit } from '$lib/server/ratelimit';

export interface Player {
	id: string;
	name: string;
}
interface Client {
	ws: WebSocket;
	user: Player;
	room: Room | null;
	/** Messages this second (a rate cap). */
	second: number;
	count: number;
}
interface Member {
	user: Player;
	client: Client | null;
	seat: number;
	/** Inputs not yet played, oldest first. */
	queue: { n: number; c: [number, Cmd][] }[];
	orders: Map<number, Cmd>;
	/** The last input played. */
	ack: number;
	/** Steps since an input arrived. */
	quiet: number;
	goneAt: number;
	rematch: boolean;
}
interface Room {
	code: string;
	mode: Mode;
	quick: boolean;
	arcade: boolean;
	goals: number;
	host: string;
	members: Member[];
	/** Computer players by seat: their level, or null. */
	bots: (number | null)[];
	brains: Map<number, Bot>;
	phase: 'lobby' | 'play' | 'over';
	state: State | null;
	events: Ev[];
	note?: string;
	/** When the next step is due (ms, performance clock). */
	due: number;
	emptyAt: number;
}

const rooms = new Map<string, Room>();
const AWAY_MS = 45_000;
const EMPTY_MS = 60_000;
const MAX_ROOMS = 400;

const send = (c: Client | null, m: ServerMessage) => c?.ws.readyState == 1 && c.ws.send(JSON.stringify(m));
const memberOf = (room: Room, userId: string) => room.members.find((m) => m.user.id == userId);
const at = (room: Room, seat: number) => room.members.find((m) => m.seat == seat);
const freeSeat = (room: Room) => room.bots.findIndex((bot, seat) => bot == null && !at(room, seat));
const filled = (room: Room) => room.bots.every((bot, seat) => bot != null || !!at(room, seat));

function info(room: Room, you: Member): RoomInfo {
	return {
		t: 'room',
		code: room.code,
		mode: room.mode,
		quick: room.quick,
		arcade: room.arcade,
		goals: room.goals,
		host: room.host == you.user.id,
		you: you.seat,
		seats: room.bots.map((bot, seat) => {
			const m = at(room, seat);
			if (m) return { name: m.user.name, bot: null, online: !!m.client };
			return bot == null ? null : { name: `CPU ${['Easy', 'Medium', 'Hard', 'Legend'][bot]}`, bot, online: true };
		}),
		phase: room.phase,
		rematch: room.members.filter((m) => m.rematch).map((m) => m.seat),
		note: room.note
	};
}
const announce = (room: Room) => room.members.forEach((m) => send(m.client, info(room, m)));

const rounded = (_: string, v: unknown) => (typeof v == 'number' && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v);
/** The table, and what's happened since the last one, to everyone in the room. */
function flush(room: Room) {
	if (!room.state) return;
	// (The record book's tally only goes out with the final table: no need 30 times a second.)
	const table = JSON.stringify(room.state.phase == 'over' ? room.state : { ...room.state, tally: undefined }, rounded);
	const events = JSON.stringify(room.events, rounded);
	room.events = [];
	for (const m of room.members) {
		const ws = m.client?.ws;
		// (A connection that can't keep up skips a table rather than falling further behind.)
		if (ws?.readyState == 1 && ws.bufferedAmount < 200_000) ws.send(`{"t":"s","n":${m.ack},"s":${table},"ev":${events}}`);
	}
}

function newCode(): string {
	for (;;) {
		const code = String(crypto.randomInt(100000, 1000000));
		if (!rooms.has(code)) return code;
	}
}
function make(user: Player, mode: Mode, quick: boolean, arcade: boolean, goals: number): Room {
	const room: Room = {
		code: newCode(),
		mode,
		quick,
		arcade,
		goals,
		host: user.id,
		members: [],
		bots: Array<number | null>(seatCount(mode)).fill(null),
		brains: new Map(),
		phase: 'lobby',
		state: null,
		events: [],
		due: 0,
		emptyAt: 0
	};
	rooms.set(room.code, room);
	return room;
}
function seatIn(room: Room, client: Client, seat: number) {
	room.members.push({ user: client.user, client, seat, queue: [], orders: new Map(), ack: 0, quiet: 0, goneAt: 0, rematch: false });
	client.room = room;
}

function finish(room: Room, winner: Team, note: string) {
	if (room.phase != 'play' || !room.state) return;
	room.state.winner = winner;
	room.state.phase = 'over';
	room.phase = 'over';
	room.note = note;
	room.events.push({ e: 'win', team: winner });
	flush(room);
}

/** Gives up a seat for good. */
function leave(room: Room, m: Member) {
	room.members = room.members.filter((o) => o !== m);
	if (m.client) m.client.room = null;
	if (!room.members.length) {
		rooms.delete(room.code);
		return;
	}
	if (room.host == m.user.id) room.host = (room.members.find((o) => o.client) ?? room.members[0]).user.id;
	if (room.phase != 'lobby') {
		// A computer takes the seat; a team with no people left loses a match in progress.
		room.bots[m.seat] = 1;
		room.brains.set(m.seat, new Bot(seatRods(room.mode, m.seat), 1));
		const team = seatTeam(room.mode, m.seat);
		if (!room.members.some((o) => seatTeam(room.mode, o.seat) == team)) finish(room, (1 - team) as Team, `${m.user.name} left the match.`);
	}
	announce(room);
}

function depart(client: Client) {
	const room = client.room;
	const m = room && memberOf(room, client.user.id);
	if (room && m && m.client === client) leave(room, m);
	client.room = null;
}

function start(room: Room) {
	room.state = createState({ arcade: room.arcade, goals: room.goals });
	room.brains = new Map(room.bots.flatMap((level, seat): [number, Bot][] => (level == null ? [] : [[seat, new Bot(seatRods(room.mode, seat), level)]])));
	for (const m of room.members) {
		m.queue = [];
		m.orders = new Map();
		m.rematch = false;
	}
	room.phase = 'play';
	room.note = undefined;
	room.events = [];
	room.due = performance.now();
	announce(room);
	flush(room);
	run();
}

function tick(room: Room) {
	const s = room.state!;
	const orders: Orders = RODS.map(() => null);
	for (const m of room.members) {
		const rods = seatRods(room.mode, m.seat);
		if (!m.client) {
			// Away: a computer keeps their rods going.
			let stand = room.brains.get(m.seat);
			if (!stand) room.brains.set(m.seat, (stand = new Bot(rods, 1)));
			stand.orders(s, orders);
			continue;
		}
		// One input a step. A backlog (a hiccup on the way) is skipped through, keeping any passes.
		while (m.queue.length > 5) {
			const skipped = m.queue.shift()!;
			for (const [rod, c] of skipped.c) {
				const next = m.queue[0].c.find(([r]) => r == rod);
				if (c.a && next) next[1].a ||= c.a;
			}
		}
		const input = m.queue.shift();
		if (input) {
			m.ack = input.n;
			m.quiet = 0;
			m.orders = new Map(input.c);
		} else if (++m.quiet > 30) m.orders.clear(); // gone quiet (a hidden tab): their rods guard themselves
		for (const rod of rods) orders[rod] = m.orders.get(rod) ?? null;
	}
	for (const [seat, bot] of room.brains) if (room.bots[seat] != null) bot.orders(s, orders);
	step(s, orders, ONLINE_GUARD, true, room.events);
	for (const m of room.members) for (const c of m.orders.values()) c.a = 0;
	if (s.phase == 'over') {
		room.phase = 'over';
		flush(room);
		announce(room);
	} else if (s.n % 2 == 0) flush(room);
}

let loop: ReturnType<typeof setInterval> | undefined;
function run() {
	loop ??= setInterval(() => {
		const now = performance.now();
		let busy = false;
		for (const room of rooms.values()) {
			if (room.phase != 'play') continue;
			busy = true;
			for (let n = 0; n < 8 && room.phase == 'play' && now >= room.due; n++) {
				try {
					tick(room);
				} catch (err) {
					console.error('[rodrage] a match failed', err);
					rooms.delete(room.code);
					room.members.forEach((m) => send(m.client, { t: 'out', m: 'Something went wrong with that match.' }));
					break;
				}
				room.due += TICK * 1000;
			}
			if (now - room.due > 250) room.due = now;
		}
		if (!busy) {
			clearInterval(loop);
			loop = undefined;
		}
	}, 6);
	loop.unref?.();
}

let broom: ReturnType<typeof setInterval> | undefined;
function sweep() {
	broom ??= setInterval(() => {
		const now = Date.now();
		for (const room of rooms.values()) {
			for (const m of [...room.members]) if (!m.client && now - m.goneAt > AWAY_MS) leave(room, m);
			if (room.members.some((m) => m.client)) room.emptyAt = 0;
			else if (!room.emptyAt) room.emptyAt = now;
			else if (now - room.emptyAt > EMPTY_MS) rooms.delete(room.code);
		}
	}, 2000);
	broom.unref?.();
}

function handle(client: Client, text: string) {
	const second = Math.floor(Date.now() / 1000);
	if (client.second != second) {
		client.second = second;
		client.count = 0;
	}
	if (++client.count > 240) return client.ws.close(1008, 'Too many messages.');
	let msg: Record<string, unknown>;
	try {
		msg = JSON.parse(text);
	} catch {
		return;
	}
	if (!msg || typeof msg != 'object') return;
	const id = client.user.id;
	const room = client.room;
	const me = room ? memberOf(room, id) : undefined;
	const host = !!room && room.host == id;
	const fail = (m: string) => send(client, { t: 'err', m });
	const mode: Mode = msg.mode == '2v2' ? '2v2' : '1v1';
	switch (msg.t) {
		case 'ping':
			return send(client, { t: 'pong', c: Number(msg.c) || 0 });
		case 'create': {
			if (!rateLimit(`foos-room:${id}`, 30, 10 * 60_000)) return fail('Too many rooms, slow down.');
			if (rooms.size >= MAX_ROOMS) return fail('The tables are all taken. Try again shortly.');
			depart(client);
			const made = make(client.user, mode, false, msg.arcade !== false, GOAL_CHOICES.includes(Number(msg.goals)) ? Number(msg.goals) : WIN_GOALS);
			seatIn(made, client, 0);
			return announce(made);
		}
		case 'join': {
			// Codes are 6 digits: cap how many a player can try.
			if (!rateLimit(`foos-join:${id}`, 30, 10 * 60_000)) return fail('Too many tries, wait a few minutes.');
			const found = rooms.get(String(msg.code));
			if (!found) return fail('No room with that code. Check it and try again.');
			if (memberOf(found, id)) return announce(found);
			if (found.phase != 'lobby') return fail('That match has already started.');
			const seat = freeSeat(found);
			if (seat < 0) return fail('That room is full.');
			depart(client);
			seatIn(found, client, seat);
			return announce(found);
		}
		case 'quick': {
			if (!rateLimit(`foos-room:${id}`, 30, 10 * 60_000)) return fail('Too many tries, slow down.');
			depart(client);
			let found = [...rooms.values()].find((r) => r.quick && r.mode == mode && r.phase == 'lobby' && freeSeat(r) >= 0 && r.members.some((m) => m.client) && !memberOf(r, id));
			if (!found) {
				if (rooms.size >= MAX_ROOMS) return fail('The tables are all taken. Try again shortly.');
				found = make(client.user, mode, true, true, WIN_GOALS);
			}
			seatIn(found, client, freeSeat(found));
			// A quick match starts as soon as the table is full.
			return filled(found) ? start(found) : announce(found);
		}
		case 'seat': {
			const seat = Number(msg.seat);
			if (!room || !me || room.phase != 'lobby' || !Number.isInteger(seat) || seat < 0 || seat >= room.bots.length) return;
			if (at(room, seat) || room.bots[seat] != null) return;
			me.seat = seat;
			return announce(room);
		}
		case 'bot': {
			const seat = Number(msg.seat);
			if (!room || !host || room.phase != 'lobby' || !Number.isInteger(seat) || seat < 0 || seat >= room.bots.length || at(room, seat)) return;
			const level = Number(msg.level);
			room.bots[seat] = msg.level === null || !Number.isInteger(level) || level < 0 || level > 3 ? null : level;
			return room.quick && filled(room) ? start(room) : announce(room);
		}
		case 'opts':
			if (!room || !host || room.phase != 'lobby') return;
			room.arcade = msg.arcade !== false;
			if (GOAL_CHOICES.includes(Number(msg.goals))) room.goals = Number(msg.goals);
			return announce(room);
		case 'start':
			if (!room || !host || room.phase != 'lobby') return;
			if (!filled(room)) return fail('Every seat needs a player (or a computer) first.');
			return start(room);
		case 'in': {
			if (!room || !me || room.phase != 'play' || !Number.isInteger(msg.n) || !Array.isArray(msg.c) || msg.c.length > 4) return;
			const rods = seatRods(room.mode, me.seat);
			const c = msg.c.flatMap((p) => {
				const order = unpack(p);
				return order && rods.includes(order[0]) ? [order] : [];
			});
			me.queue.push({ n: msg.n as number, c });
			if (me.queue.length > 40) me.queue.shift();
			return;
		}
		case 'rematch':
			if (!room || !me || room.phase != 'over') return;
			me.rematch = true;
			return room.members.every((m) => !m.client || m.rematch) ? start(room) : announce(room);
		case 'lobby':
			if (!room || !host || room.phase != 'over') return;
			room.phase = 'lobby';
			room.state = null;
			room.note = undefined;
			room.members.forEach((m) => (m.rematch = false));
			return announce(room);
		case 'leave':
			depart(client);
			return send(client, { t: 'out' });
	}
}

/** A signed-in player's socket. If they still hold a seat somewhere, they're back in it. */
export function connect(ws: WebSocket, user: Player) {
	const client: Client = { ws, user, room: null, second: 0, count: 0 };
	sweep();
	for (const room of rooms.values()) {
		const m = memberOf(room, user.id);
		if (!m) continue;
		if (m.client) {
			send(m.client, { t: 'out', m: 'Rod Rage was opened somewhere else.' });
			m.client.room = null;
		}
		m.client = client;
		m.user = user;
		m.goneAt = 0;
		m.ack = 0;
		m.queue = [];
		m.orders = new Map();
		client.room = room;
		if (m.seat >= 0 && room.bots[m.seat] == null) room.brains.delete(m.seat);
		announce(room);
		// (A finished match: send its final table too.)
		if (room.phase == 'over') flush(room);
		break;
	}
	ws.on('message', (data) => handle(client, data.toString()));
	ws.on('close', () => {
		const room = client.room;
		const m = room && memberOf(room, user.id);
		if (!room || !m || m.client !== client) return;
		m.client = null;
		m.goneAt = Date.now();
		announce(room);
	});
	ws.on('error', () => ws.terminate());
}
