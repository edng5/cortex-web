// Rod Rage matches as the browser runs them. A local match (single player, or the computer against
// itself behind the menus) is simply run here. An online match is run on the server; here it is
// predicted: your own inputs take effect at once, and every snapshot from the server is caught up
// with the inputs it hadn't seen yet, with the ball's small corrections eased out.
import { Bot } from './ai';
import { RODS, TEAM_RODS, TICK, type Team } from './constants';
import { Pilot, type Options } from './controls';
import { ONLINE_GUARD, SOCKET_PATH, pack, seatRods, seatTeam, type ClientMessage, type RoomInfo, type ServerMessage } from './protocol';
import { createState, step, type Cmd, type Ev, type Orders, type State } from './sim';

/** What both kinds of match give the screen. */
export interface Match {
	state: State | null;
	pilot: Pilot | null;
	view: Team;
	ease?: { balls: Map<number, [number, number]>; rods: number[] };
	/** Moves it along by `dt` seconds; returns what happened. */
	update(dt: number): Ev[];
}

/** How briskly your idle rods guard by themselves, by the computer's level. */
const HELP = [0.72, 0.62, 0.54, 0.48];

export class LocalMatch implements Match {
	state: State;
	pilot: Pilot | null;
	view: Team = 0;
	private bots: Bot[];
	private guard: [number, number];
	private acc = 0;

	/** With `options`, you play Blue against the computer; without, the computer plays both. */
	constructor(o: { level: number; arcade: boolean; goals?: number; options?: Options }) {
		this.state = createState({ arcade: o.arcade, goals: o.goals });
		this.pilot = o.options ? new Pilot(TEAM_RODS[0], 0, o.options) : null;
		this.bots = [new Bot(TEAM_RODS[1], o.level)];
		if (!this.pilot) this.bots.push(new Bot(TEAM_RODS[0], o.level));
		this.guard = [this.pilot ? HELP[o.level] : 0.5, 0.45];
	}

	update(dt: number): Ev[] {
		const out: Ev[] = [];
		this.acc = Math.min(0.25, this.acc + dt);
		while (this.acc >= TICK) {
			this.acc -= TICK;
			const orders: Orders = RODS.map(() => null);
			for (const bot of this.bots) bot.orders(this.state, orders);
			this.pilot?.orders(this.state, orders);
			step(this.state, orders, this.guard, true, out);
		}
		return out;
	}
}

export type OnlineStatus = 'connecting' | 'open' | 'lost' | 'denied';

export class OnlineMatch implements Match {
	state: State | null = null;
	pilot: Pilot | null = null;
	view: Team = 0;
	ease = { balls: new Map<number, [number, number]>(), rods: RODS.map(() => 0) };
	room: RoomInfo | null = null;
	status: OnlineStatus = 'connecting';
	/** Round trip, ms. */
	ping = 0;
	private ws: WebSocket | null = null;
	private closed = false;
	private seq = 0;
	private history: { n: number; mine: [number, Cmd][] }[] = [];
	private news: Ev[] = [];
	private acc = 0;
	private tries = 0;
	private beat: ReturnType<typeof setInterval> | undefined;
	private retry: ReturnType<typeof setTimeout> | undefined;
	private waiting: ClientMessage[] = [];

	constructor(
		private options: () => Options,
		/** The room, status or an error changed. */
		private changed: (error?: string) => void
	) {
		void this.connect();
	}

	private async connect() {
		if (this.closed) return;
		this.status = 'connecting';
		this.changed();
		try {
			// (This also makes sure a freshly started server is ready for the socket.)
			const res = await fetch('/api/foosball', { cache: 'no-store' });
			const who = (await res.json()) as { loggedIn: boolean };
			if (!who.loggedIn) {
				this.status = 'denied';
				return this.changed('Log in to play online.');
			}
		} catch {
			return this.lost();
		}
		if (this.closed) return;
		const ws = new WebSocket(`${location.protocol == 'https:' ? 'wss' : 'ws'}://${location.host}${SOCKET_PATH}`);
		this.ws = ws;
		ws.onopen = () => {
			this.status = 'open';
			this.tries = 0;
			for (const m of this.waiting.splice(0)) this.send(m);
			clearInterval(this.beat);
			this.beat = setInterval(() => this.send({ t: 'ping', c: performance.now() }), 2000);
			this.changed();
		};
		ws.onmessage = (e) => {
			let m: ServerMessage;
			try {
				m = JSON.parse(e.data);
			} catch {
				return;
			}
			this.receive(m);
		};
		ws.onclose = () => {
			if (this.ws !== ws) return;
			this.ws = null;
			this.lost();
		};
	}

	/** The connection dropped: try again (the server keeps your seat for a while). */
	private lost() {
		clearInterval(this.beat);
		if (this.closed) return;
		this.status = 'lost';
		this.changed();
		clearTimeout(this.retry);
		if (this.tries++ < 20) this.retry = setTimeout(() => void this.connect(), Math.min(5000, 400 * this.tries));
	}

	send(m: ClientMessage) {
		if (this.ws?.readyState == WebSocket.OPEN) this.ws.send(JSON.stringify(m));
		else if (m.t != 'in' && m.t != 'ping') this.waiting.push(m);
	}

	private receive(m: ServerMessage) {
		if (m.t == 'pong') {
			const now = performance.now() - m.c;
			this.ping = this.ping ? this.ping * 0.7 + now * 0.3 : now;
		} else if (m.t == 'err') this.changed(m.m);
		else if (m.t == 'out') {
			this.reset();
			this.room = null;
			this.changed(m.m);
		} else if (m.t == 'room') {
			const before = this.room;
			this.room = m;
			if (m.phase == 'lobby') this.reset();
			else if (!this.pilot || before?.you != m.you || before.code != m.code || (before.phase != 'play' && m.phase == 'play')) {
				this.reset();
				this.view = seatTeam(m.mode, m.you);
				this.pilot = new Pilot(seatRods(m.mode, m.you), this.view, this.options());
			}
			this.changed();
		} else if (m.t == 's') this.snapshot(m);
	}

	private reset() {
		this.state = null;
		this.pilot = null;
		this.history = [];
		this.news = [];
		this.ease.balls.clear();
		this.ease.rods.fill(0);
		this.acc = 0;
	}

	private orders(mine: [number, Cmd][]): Orders {
		const orders: Orders = RODS.map(() => 'coast' as const);
		// Your own rods: what you told them, or guarding as the server will.
		for (const i of this.pilot!.rods) orders[i] = null;
		for (const [i, c] of mine) orders[i] = c;
		return orders;
	}

	private snapshot(m: Extract<ServerMessage, { t: 's' }>) {
		if (!this.pilot) return;
		const old = this.state;
		const next = m.s;
		this.history = this.history.filter((h) => h.n > m.n).slice(-36);
		for (const h of this.history) step(next, this.orders(h.mine), ONLINE_GUARD, false, []);
		if (old) {
			const seen = new Map<number, [number, number]>();
			for (const b of next.balls) {
				const was = old.balls.find((o) => o.id == b.id);
				if (!was) continue;
				const e = this.ease.balls.get(b.id) ?? [0, 0];
				const x = e[0] + was.x - b.x;
				const y = e[1] + was.y - b.y;
				if (Math.hypot(x, y) < 130) seen.set(b.id, [x, y]);
			}
			this.ease.balls = seen;
			for (let i = 0; i < RODS.length; i++) {
				const d = this.ease.rods[i] + old.rods[i].off - next.rods[i].off;
				this.ease.rods[i] = Math.abs(d) < 80 ? d : 0;
			}
		}
		this.state = next;
		// Your own kicks and traps are heard as you make them (below); everything else from here.
		const mine = this.pilot.rods;
		for (const e of m.ev) if (!((e.e == 'kick' || e.e == 'trap' || e.e == 'pass') && mine.includes(e.rod))) this.news.push(e);
		// (Nobody watching for a while, as in a hidden tab: only the latest are worth showing.)
		if (this.news.length > 40) this.news.splice(0, this.news.length - 40);
	}

	update(dt: number): Ev[] {
		const out = this.news.splice(0);
		const keep = Math.exp(-dt * 13);
		for (const e of this.ease.balls.values()) {
			e[0] *= keep;
			e[1] *= keep;
		}
		for (let i = 0; i < RODS.length; i++) this.ease.rods[i] *= keep;
		if (!this.state || !this.pilot || this.room?.phase != 'play') return out;
		this.acc = Math.min(0.2, this.acc + dt);
		while (this.acc >= TICK) {
			this.acc -= TICK;
			const orders: Orders = RODS.map(() => null);
			this.pilot.orders(this.state, orders);
			const mine = this.pilot.rods.flatMap((i): [number, Cmd][] => {
				const c = orders[i];
				return c && c !== 'coast' ? [[i, c]] : [];
			});
			const n = ++this.seq;
			this.send({ t: 'in', n, c: mine.map(([i, c]) => pack(i, c)) });
			this.history.push({ n, mine });
			if (this.history.length > 60) this.history.shift();
			const guessed: Ev[] = [];
			step(this.state, this.orders(mine), ONLINE_GUARD, false, guessed);
			for (const e of guessed) if ((e.e == 'kick' || e.e == 'trap' || e.e == 'pass') && this.pilot.rods.includes(e.rod)) out.push(e);
		}
		return out;
	}

	/** Leaves the room and hangs up. */
	close() {
		this.send({ t: 'leave' });
		this.closed = true;
		clearInterval(this.beat);
		clearTimeout(this.retry);
		this.ws?.close();
		this.ws = null;
	}
}
