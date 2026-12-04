<!--
  Rod Rage: arcade foosball. Single player against the computer (four levels, first to 8), or online
  1v1 / 2v2 for signed-in players. The table is drawn on a canvas (render.ts) behind these menus;
  the match itself is sim.ts, run here (single player) or on the server (online, match.ts).
-->
<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import type { GameUiProps } from '$lib/games/registry';
	import { loadSave, touchScreen, writeSave } from '$lib/games/common';
	import { gameAudio } from '$lib/games/audio.svelte';
	import { session } from '$lib/session.svelte';
	import { LEVELS } from './ai';
	import { FH, FW, ITEMS, ITEM_KINDS, RODS, ROLE_NAME, TEAM_COLOR, TEAM_NAME, TEAM_RODS, WIN_GOALS, type Team } from './constants';
	import type { Options, Pilot } from './controls';
	import { LocalMatch, OnlineMatch, type Match, type OnlineStatus } from './match';
	import MatchStats from './MatchStats.svelte';
	import { GOAL_CHOICES, seatName, seatTeam, type ClientMessage, type Mode, type RoomInfo } from './protocol';
	import { CH, CW, OX, OY, Painter } from './render';
	import type { Ev, State } from './sim';
	import Stats from './Stats.svelte';
	import { KEPT, addMatch, clock, emptyBook, matchRecord, type Book, type MatchRecord } from './stats';

	let { active, onquit, loggedIn }: GameUiProps = $props();

	// ── Saved settings and record ──
	const KEY = 'foosball-save';
	interface Save {
		/** Left unset until chosen: on for phones, off on a computer (where Q and E choose). */
		follow?: boolean;
		autoLift: boolean;
		/** Phones: how far zoomed in (an index into ZOOMS). */
		zoom?: number;
		arcade: boolean;
		difficulty: number;
		wins: number[];
		best: number[];
		games: number;
		/** Match history and career totals. */
		book: Book;
		savedAt: number;
	}
	let save = $state<Save>(loadSave<Save>(KEY, { autoLift: true, arcade: true, difficulty: 1, wins: [0, 0, 0, 0], best: [0, 0, 0, 0], games: 0, book: emptyBook(), savedAt: 0 }));
	// (A history saved when more matches were listed.)
	save.book.matches = save.book.matches.slice(0, KEPT);
	function keep() {
		save.savedAt = Date.now();
		writeSave(KEY, $state.snapshot(save));
	}
	const follows = () => save.follow ?? touch;
	const options = (): Options => ({ follow: follows(), autoLift: save.autoLift });

	// ── What's on screen ──
	type View = 'menu' | 'solo' | 'online' | 'lobby' | 'match' | 'stats';
	let view = $state<View>('menu');
	/** A panel over the view; 'menu' is the in-match menu (single player: paused). */
	let panel = $state<null | 'menu' | 'help' | 'settings'>(null);
	let touch = $state(false);

	const painter = new Painter();
	const newDemo = () => new LocalMatch({ level: 2, arcade: true });
	/** The computer playing itself, behind the menus. */
	let demo = newDemo();
	let local: LocalMatch | null = null;
	let online: OnlineMatch | null = null;
	let level = $state(0);
	/** The match on screen is online. */
	let isOnline = $state(false);

	interface Ending {
		winner: number;
		score: [number, number];
		mine: Team;
		total: number;
		best: boolean;
		rec: MatchRecord;
	}
	let ended = $state<Ending | null>(null);
	/** The final whistle has gone: whether you won, for the music. */
	let verdict = $state<null | 'win' | 'lose'>(null);
	let overFor = 0;
	/** Who sat where while the online match was on (a seat left early is taken over by a computer). */
	let seated: string[] = [];

	// ── Online ──
	let room = $state.raw<RoomInfo | null>(null);
	let status = $state<OnlineStatus>('connecting');
	let netError = $state('');
	let ping = $state(0);
	let joinCode = $state('');
	let copied = $state(false);
	let errorTimer: ReturnType<typeof setTimeout> | undefined;

	function connect(): OnlineMatch {
		if (online) return online;
		// (It reports in while it's still being made: that first report is ignored.)
		let made: OnlineMatch | undefined = undefined;
		made = new OnlineMatch(options, (error) => changed(made, error));
		online = made;
		status = made.status;
		return made;
	}
	function disconnect() {
		online?.close();
		online = null;
		room = null;
		netError = '';
	}
	/** The room, the connection or an error changed. */
	function changed(from: OnlineMatch | undefined, error?: string) {
		if (!from || from !== online) return;
		status = from.status;
		if (error) {
			netError = error;
			clearTimeout(errorTimer);
			errorTimer = setTimeout(() => (netError = ''), 6000);
		}
		const before = room;
		const next = from.room;
		room = next;
		if (next?.phase == 'play') seated = next.seats.map((seat) => seat?.name ?? '');
		else if (next?.phase == 'lobby' || next?.code != before?.code) seated = [];
		if (next?.phase == 'lobby') {
			if (view != 'lobby') {
				view = 'lobby';
				ended = null;
				if (panel == 'menu') panel = null;
			}
		} else if (next) {
			local = null;
			if (view != 'match' || !isOnline || (before?.phase != 'play' && next.phase == 'play')) begin(true, next.phase == 'play');
		} else if (view == 'lobby' || (view == 'match' && isOnline)) {
			view = 'online';
			isOnline = false;
			ended = null;
			panel = null;
		}
	}
	function send(m: ClientMessage) {
		netError = '';
		connect().send(m);
	}
	function openOnline() {
		view = 'online';
		netError = '';
		if (loggedIn) connect();
	}
	function join(e: SubmitEvent) {
		e.preventDefault();
		if (/^\d{6}$/.test(joinCode)) send({ t: 'join', code: joinCode });
		else netError = 'Room codes are 6 digits.';
	}
	async function copyCode() {
		try {
			await navigator.clipboard.writeText(room?.code ?? '');
			copied = true;
			setTimeout(() => (copied = false), 1600);
		} catch {
			/* no clipboard: the code is on screen */
		}
	}
	function leaveRoom() {
		panel = null;
		if (online && status == 'open') online.send({ t: 'leave' });
		else {
			disconnect();
			view = 'menu';
			isOnline = false;
		}
	}
	// Logging in (or out) while on the multiplayer screens.
	$effect(() => {
		const signed = loggedIn;
		untrack(() => {
			if (view != 'online' && view != 'lobby' && !(view == 'match' && isOnline)) return;
			if (!signed) {
				disconnect();
				view = 'online';
				isOnline = false;
			} else {
				if (status == 'denied') disconnect();
				connect();
			}
		});
	});

	const lobbyFull = $derived(!!room && room.seats.every((s) => !!s));
	const waitingOn = $derived(room ? room.seats.filter((s) => s && s.bot == null && s.online).length : 0);

	// ── Starting and ending ──
	function begin(net: boolean, fresh = true) {
		isOnline = net;
		view = 'match';
		panel = null;
		ended = null;
		verdict = null;
		overFor = 0;
		painter.clear();
		(document.activeElement as HTMLElement | null)?.blur?.();
		if (fresh) gameAudio.play('foosball', 'start');
	}
	function startSolo(l: number) {
		disconnect();
		level = l;
		save.difficulty = l;
		keep();
		local = new LocalMatch({ level: l, arcade: save.arcade, goals: WIN_GOALS, options: options() });
		begin(false);
	}
	function toMenu() {
		local = null;
		disconnect();
		isOnline = false;
		panel = null;
		ended = null;
		verdict = null;
		view = 'menu';
		painter.clear();
	}

	const BASE = [1000, 2000, 3500, 5000];
	/** A finished single player match: your wins and best scores, and the leaderboard score for a win. */
	function reward(s: State): { total: number; best: boolean } {
		const won = s.winner == 0;
		const total = won ? BASE[level] + 200 * Math.max(0, s.goals - s.score[1]) + s.pts[0] : 0;
		let best = false;
		save.games++;
		if (won) {
			save.wins[level]++;
			if (total > save.best[level]) {
				save.best[level] = total;
				best = true;
			}
		}
		if (won && loggedIn) void submit(level + 1, total);
		return { total, best };
	}
	async function submit(board: number, score: number) {
		try {
			await fetch('/api/games/foosball/scores?period=all', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ board, score }) });
		} catch {
			/* offline: the score still counts in this browser */
		}
	}
	/** The finished match as the record book wants it. */
	function writeUp(s: State, team: Team): MatchRecord {
		const at = Date.now();
		const r = isOnline ? room : null;
		if (!r) return matchRecord(s, team, { id: `cpu-${at}`, at, kind: 'solo', level, arcade: s.arcade, vs: `CPU ${LEVELS[level]}`, forfeit: false });
		const people = (t: number, but = -1) => r.seats.flatMap((seat, i) => (seat && seatTeam(r.mode, i) == t && i != but ? [seated[i] || seat.name] : [])).join(' & ');
		return matchRecord(s, team, {
			// (The same finished room seen again, after reconnecting, is the same match.)
			id: `net-${r.code}-${s.n}-${s.score.join('-')}`,
			at,
			kind: r.mode,
			level: -1,
			arcade: s.arcade,
			vs: people(1 - team) || TEAM_NAME[1 - team],
			mate: r.mode == '2v2' ? people(team, r.you) : undefined,
			pair: r.mode == '2v2' ? (r.you % 2 ? 'attack' : 'defence') : undefined,
			forfeit: !!r.note
		});
	}
	/** The match is over: the music at the whistle, a moment for the last goal, then the result. */
	function watchEnd(s: State, team: Team, dt: number) {
		const over = isOnline ? room?.phase == 'over' : s.phase == 'over';
		if (!over) {
			overFor = 0;
			if (ended) ended = null;
			if (verdict) verdict = null;
			return;
		}
		if (s.winner >= 0) verdict ??= s.winner == team ? 'win' : 'lose';
		overFor += dt;
		if (ended || overFor < 1.4) return;
		panel = null;
		const r = isOnline ? { total: 0, best: false } : reward(s);
		const rec = writeUp(s, team);
		if (s.winner >= 0) addMatch(save.book, rec);
		keep();
		ended = { winner: s.winner, score: [s.score[0], s.score[1]], mine: team, rec, ...r };
	}

	// ── Sound ──
	const heard = new Map<string, number>();
	function play(name: string) {
		const t = performance.now();
		if (t - (heard.get(name) ?? 0) < 60) return;
		heard.set(name, t);
		gameAudio.play('foosball', name);
	}
	function sound(e: Ev, team: Team) {
		if (e.e == 'kick') play(e.sup ? 'super' : e.fire ? 'fire' : e.p > 0.55 ? 'power' : 'kick');
		else if (e.e == 'tap') e.v > 150 && play('tap');
		else if (e.e == 'wall') e.v > 170 && play('wall');
		else if (e.e == 'trap') play(e.perfect ? 'perfect' : 'trap');
		else if (e.e == 'goal') play(e.team == team ? 'goal' : 'concede');
		else if (e.e == 'skill') e.team == team && play('skill');
		else if (e.e == 'win') play('full'); // (The winning or losing tune follows.)
		else play(e.e);
	}
	$effect(() => {
		if (active) gameAudio.music(view != 'match' ? 'foosball-menu' : verdict ? `foosball-${verdict}` : 'foosball-play');
		else gameAudio.stopIf('foosball');
	});

	// ── The loop ──
	let canvas = $state<HTMLCanvasElement>();
	let time = 0;
	let last = 0;
	let pinged = 0;
	const current = (): Match | null => (view == 'match' ? (isOnline ? online : local) : null);
	const pilot = () => current()?.pilot ?? null;
	const accepting = () => active && view == 'match' && !panel && !ended;

	function names(): [string, string] {
		if (view != 'match') return [TEAM_NAME[0], TEAM_NAME[1]];
		if (!isOnline) return [session.playerName || 'You', `CPU · ${LEVELS[level]}`];
		const r = room;
		if (!r) return [TEAM_NAME[0], TEAM_NAME[1]];
		const side = (t: Team) => {
			const n = r.seats.flatMap((s, i) => (s && seatTeam(r.mode, i) == t ? [s.name] : [])).join(' & ') || TEAM_NAME[t];
			return n.length > 28 ? `${n.slice(0, 27)}…` : n;
		};
		return [side(0), side(1)];
	}
	// ── Phones held sideways ──
	/** The room the game has. */
	let boxW = $state(0);
	let boxH = $state(0);
	/** A phone: in a match the table fills the screen, with a small score card in each top corner. */
	const compact = $derived(touch && boxH > 0 && boxH <= 520);
	/** A match on a phone: the top corners are the score cards', and the buttons sit under them. */
	const cornered = $derived(view == 'match' && compact);
	/** The table with its rails, in canvas units, and how far down the screen the score cards reach. */
	const SHOWN = { left: 10, right: 950, top: OY - 14, bottom: OY + FH + 26 };
	const CARDS = 36;
	/** The camera: canvas units at the screen's top left, screen pixels to a unit, and whether it was zoomed. */
	let cam = { x: 0, y: 0, k: 1, zoomed: false };
	const within = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
	const ZOOMS = [
		{ name: 'Whole table', how: 'all of it in view', by: 1 },
		{ name: 'Close', how: 'follows the ball', by: 1.25 },
		{ name: 'Closer', how: 'biggest', by: 1.5 }
	];
	const zoomAt = () => Math.max(0, Math.min(ZOOMS.length - 1, Math.trunc(Number(save.zoom) || 0)));
	function setZoom(n: number) {
		save.zoom = n;
		keep();
	}
	/** Whole, the table sits as large as it can between the thumbs. Zoomed, the camera follows the ball. */
	function lookAt(s: State, p: Pilot | null, side: Team, dt: number) {
		const wide = SHOWN.right - SHOWN.left;
		const tall = SHOWN.bottom - SHOWN.top;
		// Room is left at each end for the controls, as far as the screen can spare it. (The score
		// cards just lie over the far corners.)
		const whole = Math.min((boxH - 4) / tall, Math.max((boxW - 146) / wide, (boxW / wide) * 0.9));
		const close = ZOOMS[zoomAt()].by;
		if (close == 1) {
			const left = Math.max(0, (boxW - wide * whole) / 2 - 7);
			const top = 2 + Math.max(0, boxH - 4 - tall * whole) / 2;
			cam = { x: SHOWN.left - left / whole, y: SHOWN.top - top / whole, k: whole, zoomed: false };
			return;
		}
		const k = whole * close;
		const x = RODS[p?.active[0] ?? 3].x;
		const ball = s.balls.length ? s.balls.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)) : null;
		const bx = OX + (!ball ? FW / 2 : side == 1 ? FW - ball.x : ball.x);
		const by = OY + (!ball ? FH / 2 : side == 1 ? FH - ball.y : ball.y);
		// (It can go far enough past an end or the near wall to bring them out from under the controls.)
		const tx = within(bx - boxW / 2 / k, SHOWN.left - 66 / k, SHOWN.right + (80 - boxW) / k);
		const ty = within(by - (boxH + CARDS) / 2 / k, SHOWN.top - CARDS / k, SHOWN.bottom + (44 - boxH) / k);
		// (A new zoom level jumps straight there, even while paused.)
		const ease = cam.zoomed && cam.k == k ? 1 - Math.exp(-dt * 4.5) : 1;
		cam = { x: cam.x + (tx - cam.x) * ease, y: cam.y + (ty - cam.y) * ease, k, zoomed: true };
	}
	/** The phone's score cards: your side first. */
	interface Score {
		goals: number;
		/** The ball is about to be served (when the target score is shown). */
		serving: boolean;
		arcade: boolean;
		/** Seconds the golden corners have left (0: none). */
		gold: number;
		sides: { name: string; color: string; light: string; score: number; pts: number; hype: number; fx: string }[];
	}
	let bar = $state.raw<Score | null>(null);
	let barKey = '';
	/** The rod you're working (phones name it over the rod buttons). */
	let working = $state(-1);
	/** It holds the ball, with a row behind to give it to: ◀ is a back pass. */
	let backPass = $state(false);
	const TIMED = ['fire', 'turbo', 'magnet', 'giant', 'shield', 'ice', 'wide'] as const;
	function tellScore(s: State, mine: Team, who: [string, string]) {
		const next: Score = {
			goals: s.goals,
			serving: s.phase == 'serve',
			arcade: s.arcade,
			gold: s.gold ? Math.ceil(s.gold.t) : 0,
			sides: [mine, (1 - mine) as Team].map((t) => ({
				name: who[t],
				color: TEAM_COLOR[t],
				light: t == 0 ? '#8fccff' : '#ff9a90',
				score: s.score[t],
				pts: s.pts[t],
				hype: Math.round(s.hype[t]),
				fx: TIMED.filter((k) => s.fx[t][k] > 0)
					.slice(0, 3)
					.map((k) => `${ITEMS[k].icon}${Math.ceil(s.fx[t][k])}`)
					.join(' ')
			}))
		};
		const key = JSON.stringify(next);
		if (key != barKey) {
			barKey = key;
			bar = next;
		}
	}

	/** The controls are written on the table as a match starts. */
	const hintSteps = () => (touch ? 6 : 20) * 60;
	const hint = () =>
		touch
			? 'Left thumb: slide · KICK: hold, let go · TRAP: catch\nPASS: tap or swipe · ◀ with the ball: pass back'
			: 'Q / E: pick a rod · Mouse: slide · Left click: hold, let go to shoot · Right click: stop\nWith the ball: A / D pass back / ahead · W / S pass up / down the rod · Enter: menu';

	function frame(ctx: CanvasRenderingContext2D, now: number) {
		const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
		last = now;
		const inMatch = view == 'match';
		// Hidden: nothing moves (an online match goes on, so its table is still kept up with).
		if (!active && !(inMatch && isOnline)) return;
		time += dt;
		let match: Match = demo;
		let events: Ev[] = [];
		let moving = true;
		if (inMatch && isOnline && online) {
			match = online;
			events = online.update(dt);
			if (now - pinged > 600) {
				pinged = now;
				ping = Math.round(online.ping);
			}
		} else if (inMatch && local) {
			match = local;
			moving = active && !panel;
			if (moving) events = local.update(dt);
		} else {
			if (demo.state.phase == 'over') {
				demo = newDemo();
				painter.clear();
			}
			events = demo.update(dt);
			online?.update(dt);
			if (online && now - pinged > 600) {
				pinged = now;
				ping = Math.round(online.ping);
			}
		}
		const s = match.state;
		if (!s) return;
		const who = names();
		const p = inMatch ? match.pilot : null;
		for (const e of events) {
			painter.event(e, s, who);
			if (inMatch) sound(e, match.view);
		}
		if (inMatch) watchEnd(s, match.view, moving ? dt : 0);
		const phone = inMatch && compact;
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		const el = ctx.canvas;
		const w = Math.round((phone ? boxW : CW) * dpr);
		const h = Math.round((phone ? boxH : CH) * dpr);
		if (el.width != w || el.height != h) {
			el.width = w;
			el.height = h;
		}
		if (phone) {
			lookAt(s, p, match.view, moving ? dt : 0);
			tellScore(s, match.view, who);
			ctx.setTransform(dpr * cam.k, 0, 0, dpr * cam.k, -cam.x * cam.k * dpr, -cam.y * cam.k * dpr);
		} else ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		const rod = p && !ended ? p.active[0] : -1;
		if (rod != working) working = rod;
		const back = rod >= 0 && s.balls.some((b) => b.hold?.rod == rod) && TEAM_RODS[match.view].indexOf(rod) > 0;
		if (back != backPass) backPass = back;
		painter.paint(
			ctx,
			{
				s,
				view: inMatch ? match.view : 0,
				time,
				mine: p?.rods ?? [],
				active: p && !ended ? p.active : [],
				names: who,
				ease: match.ease,
				hud: inMatch && !phone,
				hint: inMatch && s.n < hintSteps() ? hint() : undefined,
				hintSize: phone ? 11 / cam.k : touch ? 16 : undefined,
				inset: inMatch && touch && !phone ? corners() : undefined,
				zoom: touch ? 1.15 : undefined,
				screen: phone ? { cx: cam.x + boxW / 2 / cam.k, top: cam.y + 20 / cam.k, bottom: cam.y + boxH / cam.k } : undefined
			},
			moving ? dt : 0
		);
		if (slider && p) slider.style.setProperty('--at', ((p.knob(sliding) + 1) / 2).toFixed(3));
	}

	// ── Keyboard ──
	const typing = (e: KeyboardEvent) => {
		const el = e.target as HTMLElement | null;
		return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
	};
	function release() {
		current()?.pilot?.release();
	}
	function toggleMenu() {
		if (view != 'match' || ended) return;
		release();
		panel = panel ? null : 'menu';
		(document.activeElement as HTMLElement | null)?.blur?.();
	}
	function onKeyDown(e: KeyboardEvent) {
		if (!active || view != 'match' || ended || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.code == 'Enter' || e.code == 'KeyP') {
			e.preventDefault();
			if (!e.repeat) toggleMenu();
		} else if (accepting() && pilot()?.key(e.code, true, e.repeat)) e.preventDefault();
	}
	function onKeyUp(e: KeyboardEvent) {
		if (typing(e)) return;
		if (pilot()?.key(e.code, false) && accepting()) e.preventDefault();
	}
	/** Away from the game: let go of everything, and (single player) pause. */
	function stepAway() {
		release();
		if (view == 'match' && !isOnline && !ended) panel ??= 'menu';
	}
	$effect(() => {
		if (!active) untrack(stepAway);
	});

	// ── Mouse ──
	/** The canvas keeps its shape inside whatever room there is: how big it's drawn, and where. */
	function fit() {
		const r = canvas!.getBoundingClientRect();
		if (view == 'match' && compact) return { k: cam.k, x: r.left - cam.x * cam.k, y: r.top - cam.y * cam.k };
		const k = Math.min(r.width / CW, r.height / CH) || 1;
		return { k, x: r.left + (r.width - CW * k) / 2, y: r.top + (r.height - CH * k) / 2 };
	}
	/** Touch screens: how far the score bar's ends must move in to clear ☰ and the pop-up's ✕. */
	function corners(): [number, number] {
		const f = fit();
		return [Math.max(0, 48 - f.x) / f.k, Math.max(0, 106 - (window.innerWidth - f.x - CW * f.k)) / f.k];
	}
	function onPointer(e: PointerEvent) {
		if (e.pointerType == 'touch' || !accepting()) return;
		const p = pilot();
		if (!p) return;
		const f = fit();
		p.mouseMove(((e.clientY - f.y) / f.k - OY) / FH);
		p.mouseButtons(e.buttons);
	}
	function onPointerDown(e: PointerEvent) {
		if (e.pointerType == 'touch') return;
		try {
			canvas?.setPointerCapture(e.pointerId);
		} catch {
			/* pointer already gone */
		}
		onPointer(e);
	}
	const onPointerGone = (e: PointerEvent) => e.pointerType != 'touch' && pilot()?.mouseButtons(0);
	let wheeled = 0;
	function onWheel(e: WheelEvent) {
		if (!accepting() || !e.deltaY) return;
		e.preventDefault();
		if (e.timeStamp - wheeled < 130) return;
		wheeled = e.timeStamp;
		pilot()?.wheel(Math.sign(e.deltaY));
	}

	// ── Touch ──
	/** The slider's knob, and whether a thumb is on it. */
	let slider: HTMLElement | null = null;
	let sliding = false;
	/**
	 * Drag up and down anywhere on the left to slide (and, winding up with a trapped ball, to aim).
	 * The slider comes to the thumb with its knob underneath, then moves one for one with it.
	 */
	function dragZone(el: HTMLElement) {
		const bar = el.querySelector<HTMLElement>('.slider')!;
		const knob = bar.querySelector<HTMLElement>('i')!;
		let id: number | null = null;
		let y = 0;
		slider = bar;
		const travel = () => bar.clientHeight - knob.offsetHeight || 1;
		const within = (v: number, hi: number) => Math.max(4, Math.min(hi - 4, v));
		const down = (e: PointerEvent) => {
			e.preventDefault();
			id = e.pointerId;
			y = e.clientY;
			sliding = true;
			el.classList.add('on');
			const zone = el.getBoundingClientRect();
			const at = ((pilot()?.knob(false) ?? 0) + 1) / 2;
			bar.style.left = `${within(e.clientX - zone.left - bar.offsetWidth / 2, zone.width - bar.offsetWidth)}px`;
			bar.style.top = `${within(e.clientY - zone.top - knob.offsetHeight / 2 - at * travel(), zone.height - bar.offsetHeight)}px`;
			try {
				el.setPointerCapture(id);
			} catch {
				/* pointer already gone */
			}
		};
		const move = (e: PointerEvent) => {
			if (e.pointerId != id || !accepting()) return;
			pilot()?.drag(((e.clientY - y) * 2) / travel());
			y = e.clientY;
		};
		const rest = () => {
			id = null;
			sliding = false;
			el.classList.remove('on');
			// Back to its home spot.
			bar.style.left = bar.style.top = '';
		};
		const up = (e: PointerEvent) => e.pointerId == id && rest();
		el.addEventListener('pointerdown', down);
		el.addEventListener('pointermove', move);
		el.addEventListener('pointerup', up);
		el.addEventListener('pointercancel', up);
		return {
			destroy() {
				rest();
				slider = null;
				el.removeEventListener('pointerdown', down);
				el.removeEventListener('pointermove', move);
				el.removeEventListener('pointerup', up);
				el.removeEventListener('pointercancel', up);
			}
		};
	}
	/** A touch button: `on(true)` while it's held. */
	function press(el: HTMLElement, on: (down: boolean) => void) {
		let id: number | null = null;
		const down = (e: PointerEvent) => {
			e.preventDefault();
			if (id !== null) return;
			id = e.pointerId;
			try {
				el.setPointerCapture(id);
			} catch {
				/* pointer already gone */
			}
			el.classList.add('on');
			on(true);
		};
		const up = (e: PointerEvent) => {
			if (e.pointerId != id) return;
			id = null;
			el.classList.remove('on');
			on(false);
		};
		el.addEventListener('pointerdown', down);
		el.addEventListener('pointerup', up);
		el.addEventListener('pointercancel', up);
		return {
			destroy() {
				if (id !== null) on(false);
				el.removeEventListener('pointerdown', down);
				el.removeEventListener('pointerup', up);
				el.removeEventListener('pointercancel', up);
			}
		};
	}
	const kick = (down: boolean) => {
		const p = pilot();
		if (p) p.touchKick = down;
	};
	const trap = (down: boolean) => {
		const p = pilot();
		if (p) p.touchTrap = down;
	};
	const rodTo = (dir: number) => (down: boolean) => down && pilot()?.touchShift(dir);
	/** The pass button: a tap passes forward; a swipe up or down passes along the rod. */
	function swipePass(el: HTMLElement) {
		let id: number | null = null;
		let y = 0;
		let swiped = false;
		const down = (e: PointerEvent) => {
			e.preventDefault();
			if (id !== null) return;
			id = e.pointerId;
			y = e.clientY;
			swiped = false;
			try {
				el.setPointerCapture(id);
			} catch {
				/* pointer already gone */
			}
			el.classList.add('on');
		};
		const move = (e: PointerEvent) => {
			if (e.pointerId != id || swiped || Math.abs(e.clientY - y) < 20) return;
			swiped = true;
			pilot()?.touchPass(Math.sign(e.clientY - y));
		};
		const up = (e: PointerEvent) => {
			if (e.pointerId != id) return;
			id = null;
			el.classList.remove('on');
			if (!swiped && e.type == 'pointerup') pilot()?.touchPass(0);
		};
		el.addEventListener('pointerdown', down);
		el.addEventListener('pointermove', move);
		el.addEventListener('pointerup', up);
		el.addEventListener('pointercancel', up);
		return {
			destroy() {
				el.removeEventListener('pointerdown', down);
				el.removeEventListener('pointermove', move);
				el.removeEventListener('pointerup', up);
				el.removeEventListener('pointercancel', up);
			}
		};
	}

	function applyOptions() {
		const p = pilot();
		if (p) {
			p.options = options();
			p.release();
		}
		keep();
	}

	onMount(() => {
		touch = touchScreen();
		save.difficulty = Math.max(0, Math.min(3, save.difficulty | 0));
		const el = canvas!;
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		el.width = CW * dpr;
		el.height = CH * dpr;
		const ctx = el.getContext('2d')!;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		last = performance.now();
		let raf = requestAnimationFrame(function next(now) {
			raf = requestAnimationFrame(next);
			frame(ctx, now);
		});
		const hidden = () => document.hidden && stepAway();
		el.addEventListener('wheel', onWheel, { passive: false });
		document.addEventListener('visibilitychange', hidden);
		return () => {
			cancelAnimationFrame(raf);
			el.removeEventListener('wheel', onWheel);
			document.removeEventListener('visibilitychange', hidden);
			clearTimeout(errorTimer);
			online?.close();
			online = null;
		};
	});

	const SKILLS: [string, number, string][] = [
		['Bank shot', 300, 'score off one wall'],
		['Double bank', 600, 'off two walls'],
		['From the back', 400, 'goalie or defence scores'],
		['Rocket', 250, 'a very hard goal'],
		['Curler', 400, 'a goal that bends'],
		['Tiki-taka', 500, '3+ passes, then score'],
		['One-timer', 350, 'strike a pass first time'],
		['Off the post', 300, 'in off the woodwork'],
		['Perfect trap', 100, 'stop a fast ball at the last moment']
	];
</script>

<svelte:window onkeydown={onKeyDown} onkeyup={onKeyUp} onblur={release} />

<!-- (data-own-corners tells the pop-up to move its own buttons out of the top corners.) -->
<div class="rr" class:cornered data-own-corners={cornered ? '' : undefined} bind:clientWidth={boxW} bind:clientHeight={boxH}>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<canvas
		bind:this={canvas}
		aria-label="Rod Rage foosball table"
		onpointermove={onPointer}
		onpointerdown={onPointerDown}
		onpointerup={onPointer}
		onpointercancel={onPointerGone}
		onlostpointercapture={onPointerGone}
		onmousedown={(e) => e.preventDefault()}
		onmouseup={(e) => e.button > 2 && e.preventDefault()}
		oncontextmenu={(e) => e.preventDefault()}
	></canvas>

	{#if view == 'match'}
		<button class="corner" class:touch onclick={toggleMenu} aria-label="Match menu" hidden={!!ended}>☰</button>
		{#if compact}
			<!-- A quick way round the zoom levels (also under Controls & settings). -->
			<button class="corner touch zoom" class:on={zoomAt() > 0} onclick={() => setZoom((zoomAt() + 1) % ZOOMS.length)} aria-label="Zoom: {ZOOMS[zoomAt()].name}. Tap to change" hidden={!!ended}>🔍{#if zoomAt()}<small>{zoomAt()}</small>{/if}</button>
			{#if bar}
				<!-- A small card for each side in its own top corner; the middle stays clear. -->
				<div class="hud">
					{#each bar.sides as side, n (n)}
						<div class="hudcard" class:right={n == 1} style="--team: {side.color}; --light: {side.light}">
							<div class="who">
								<b>{side.name}</b>
								{#if bar.arcade}
									<span>
										<i class:full={side.hype >= 100}><em style="width: {side.hype}%"></em></i>
										<small>{side.fx || `${side.pts} pts`}</small>
									</span>
								{/if}
							</div>
							{#key side.score}<strong class:scored={side.score > 0}>{side.score}</strong>{/key}
						</div>
					{/each}
					{#if bar.gold}
						<span class="hudpill gold">★ gold corners {bar.gold}</span>
					{:else if bar.serving}
						<span class="hudpill">first to {bar.goals}</span>
					{/if}
				</div>
			{/if}
		{/if}
		{#if isOnline}
			<span class="net" class:compact class:bad={status != 'open'}>{status == 'open' ? `${ping} ms` : 'offline'}</span>
		{/if}
		{#if isOnline && status != 'open'}
			<p class="toast">Connection lost. Reconnecting… your seat is held for 45 seconds.</p>
		{:else if netError}
			<p class="toast" role="alert">{netError}</p>
		{/if}
		{#if touch && !panel && !ended}
			<div class="drag" class:compact use:dragZone>
				<div class="slider" aria-hidden="true"><span>▲</span><span>▼</span><i></i></div>
			</div>
			<!-- See-through buttons over the table: rods under the left thumb, the ball under the right. -->
			<div class="pads" class:compact aria-hidden="true">
				{#if compact && working >= 0}<span class="rodname">{ROLE_NAME[RODS[working].role]}</span>{/if}
				<div class="pad rod back" class:pass-back={backPass} use:press={rodTo(-1)}><b>◀</b><small>{backPass ? 'pass' : 'rod'}</small></div>
				<div class="pad rod ahead" use:press={rodTo(1)}><b>▶</b><small>rod</small></div>
				<div class="pad pass" use:swipePass><b>pass</b><small>▲ swipe ▼</small></div>
				<div class="pad trap" use:press={trap}><b>trap</b></div>
				<div class="pad kick" use:press={kick}><b>kick</b></div>
			</div>
		{/if}
	{/if}

	{#if panel == 'help'}
		<div class="overlay">
			<div class="card wide">
				<h2>How to play</h2>
				<p>First team to the target score wins. Each side works four rods: <b>1 goalie</b>, <b>2 defenders</b>, <b>5 midfielders</b> and <b>3 attackers</b>. Your goal is on the left.</p>
				{#if touch}
				<h3>Left thumb: rods</h3>
				<p>Put your thumb anywhere on the left and the slider comes to it: drag up and down to slide, and the knob shows where your rod is. <b>◀ ▶</b> picks a rod; by itself the one that matters also follows the ball (you can turn that off in settings). <b>🔍</b> at the top, or Zoom under Controls &amp; settings, brings the table closer and follows the ball.</p>
				<h3>Right thumb: ball</h3>
				<p>Hold <b>KICK</b> and let go to shoot. Hold <b>TRAP</b> as the ball arrives to control it. Tap <b>PASS</b> to pass forward, or swipe it up or down to pass along the rod. With the ball, <b>◀</b> passes it back a row.</p>
				{:else}
				<h3>Mouse and keyboard (one rod at a time)</h3>
				<dl>
					<dt><kbd>Q</kbd><kbd>E</kbd></dt><dd>switch to the rod behind / ahead (also <kbd>1</kbd>–<kbd>4</kbd> or the mouse wheel)</dd>
					<dt>Move the mouse</dt><dd>slide that rod up and down (<kbd>↑</kbd><kbd>↓</kbd> work too)</dd>
					<dt>Left click</dt><dd>hold to charge, let go to shoot</dd>
					<dt>Right click</dt><dd>stop the ball and control it</dd>
					<dt><kbd>A</kbd><kbd>D</kbd></dt><dd>pass back / ahead to your next rod</dd>
					<dt><kbd>W</kbd><kbd>S</kbd></dt><dd>pass up / down to the next player on the same rod (the wheel does too)</dd>
					<dt><kbd>F</kbd></dt><dd>lift the rod so the ball goes under</dd>
					<dt><kbd>Enter</kbd></dt><dd>menu / pause</dd>
				</dl>
				<p>Control moves with your passes. In 2 v 2 each player has two rods. Rods you aren't working guard by themselves.</p>
				<h3>Phones and tablets</h3>
				<p>Hold the screen sideways: drag on the left to slide, with KICK, TRAP and PASS under your right thumb. 🔍 zooms in (also under Controls &amp; settings).</p>
				{/if}
				<h3>Technique</h3>
				<ul>
					<li><b>Control:</b> hold trap as the ball arrives and it sticks to your player. You have 6 seconds.</li>
					<li><b>Aim:</b> with a trapped ball, keep charging and {touch ? 'drag' : 'move the mouse'} up or down to angle the shot. Still moving as you let go curls it.</li>
					<li><b>Defend:</b> a shot being wound up shows its angle as a dotted line (theirs in their colour), so get a figure across. They can see yours too.</li>
					<li><b>Angles and spin:</b> strike a moving ball while sliding to send it off at an angle with spin on it.</li>
					<li><b>Walls:</b> shots and passes bank off the walls and corner ramps, and spin changes the bounce.</li>
				</ul>
				<h3>Skill shots (arcade)</h3>
				<ul class="grid">
					{#each SKILLS as [name, pts, how] (name)}<li><b>{name}</b> +{pts}<small>{how}</small></li>{/each}
				</ul>
				<p>Skill fills your <b>hype</b> bar: when it's full, your next hard shot is a <b>super shot</b>. When corners glow gold, a goal in that half counts twice.</p>
				<h3>Power-ups (roll the ball through a crate)</h3>
				<ul class="grid">
					{#each ITEM_KINDS as k (k)}<li><b>{ITEMS[k].icon} {ITEMS[k].name}</b><small>{ITEMS[k].desc}</small></li>{/each}
				</ul>
				<div class="btns"><button class="btn" onclick={() => (panel = view == 'match' ? 'menu' : null)}>Back</button></div>
			</div>
		</div>
	{:else if panel == 'settings'}
		<div class="overlay">
			<div class="card">
				<h2>Controls &amp; settings</h2>
				{#if !touch}
					<p class="state"><kbd>Q</kbd><kbd>E</kbd> choose a rod · move the mouse to slide it · left click shoots · right click stops the ball · <kbd>A</kbd><kbd>D</kbd> pass back / ahead · <kbd>W</kbd><kbd>S</kbd> pass up / down the rod</p>
				{/if}
				<label><input type="checkbox" checked={follows()} onchange={(e) => ((save.follow = e.currentTarget.checked), applyOptions())} /> Switch to the rod nearest the ball by itself</label>
				<label><input type="checkbox" bind:checked={save.autoLift} onchange={applyOptions} /> Lift rods by themselves to let your own shots through</label>
				{#if compact}
					<h3>Zoom</h3>
					<div class="choices three">
						{#each ZOOMS as z, n (z.name)}
							<button class="choice" class:on={zoomAt() == n} aria-pressed={zoomAt() == n} onclick={() => setZoom(n)}><b>{z.name}</b><small>{z.how}</small></button>
						{/each}
					</div>
				{/if}
				<div class="btns">
					<button class="btn alt" onclick={() => (panel = 'help')}>All the controls</button>
					<button class="btn" onclick={() => (panel = view == 'match' ? 'menu' : null)}>Back</button>
				</div>
			</div>
		</div>
	{:else if view == 'menu'}
		<div class="overlay clear">
			<h1 class="logo"><img src="/games/logos/foosball.svg" alt="Rod Rage: arcade foosball" width="1050" height="276" /></h1>
			<div class="menu">
				<button class="btn big" onclick={() => (view = 'solo')}>Single player</button>
				<button class="btn big" onclick={openOnline}>Multiplayer</button>
				<button class="btn alt" onclick={() => (view = 'stats')}>Your stats</button>
				<button class="btn alt" onclick={() => (panel = 'help')}>How to play</button>
				<button class="btn alt" onclick={() => (panel = 'settings')}>Controls &amp; settings</button>
				<button class="btn plain" onclick={onquit}>Quit</button>
			</div>
		</div>
	{:else if view == 'stats'}
		<div class="overlay">
			<div class="card wide fill">
				<h2>Your stats</h2>
				<Stats book={save.book} {loggedIn} />
				<div class="btns"><button class="btn plain" onclick={() => (view = 'menu')}>Back</button></div>
			</div>
		</div>
	{:else if view == 'solo'}
		<div class="overlay">
			<div class="card">
				<h2>Single player · first to {WIN_GOALS}</h2>
				<div class="choices four">
					{#each LEVELS as name, i (name)}
						<button class="choice" class:on={save.difficulty == i} aria-pressed={save.difficulty == i} onclick={() => ((save.difficulty = i), keep())}>
							<b>{name}</b><small>{save.wins[i] ? `${save.wins[i]} won · best ${save.best[i]}` : 'not beaten yet'}</small>
						</button>
					{/each}
				</div>
				<label><input type="checkbox" bind:checked={save.arcade} onchange={keep} /> Arcade extras: power-ups, skill shots, super shots</label>
				<div class="btns">
					<button class="btn big" onclick={() => startSolo(save.difficulty)}>Play</button>
					<button class="btn plain" onclick={() => (view = 'menu')}>Back</button>
				</div>
			</div>
		</div>
	{:else if view == 'online'}
		<div class="overlay">
			<div class="card">
				<h2>Multiplayer</h2>
				{#if !loggedIn || status == 'denied'}
					<p>Log in to play online against other people.</p>
					<div class="btns">
						<button class="btn big" onclick={() => (session.loginOpen = true)}>Log in</button>
						<button class="btn plain" onclick={toMenu}>Back</button>
					</div>
				{:else}
					<p class="state" class:bad={status != 'open'}>{status == 'open' ? `Connected${ping ? ` · ${ping} ms` : ''}` : status == 'lost' ? 'Can’t reach the server. Retrying…' : 'Connecting…'}</p>
					<div class="line"><span>Quick match</span><button class="btn" onclick={() => send({ t: 'quick', mode: '1v1' })}>1 v 1</button><button class="btn" onclick={() => send({ t: 'quick', mode: '2v2' })}>2 v 2</button></div>
					<div class="line">
						<span>New room</span>
						{#each ['1v1', '2v2'] as Mode[] as mode (mode)}
							<button class="btn alt" onclick={() => send({ t: 'create', mode, arcade: save.arcade, goals: WIN_GOALS })}>{mode.replace('v', ' v ')}</button>
						{/each}
					</div>
					<form class="line" onsubmit={join}>
						<span>Join a room</span>
						<input bind:value={joinCode} inputmode="numeric" maxlength="6" placeholder="6-digit code" aria-label="Room code" autocomplete="off" />
						<button class="btn alt" type="submit">Join</button>
					</form>
					{#if netError}<p class="err" role="alert">{netError}</p>{/if}
					<div class="btns"><button class="btn plain" onclick={toMenu}>Back</button></div>
				{/if}
			</div>
		</div>
	{:else if view == 'lobby' && room}
		<div class="overlay">
			<div class="card wide">
				<div class="code">
					<span>Room code</span><b>{room.code}</b>
					<button class="btn alt small" onclick={copyCode}>{copied ? 'Copied' : 'Copy'}</button>
				</div>
				<p class="state">{room.mode.replace('v', ' v ')} · first to {room.goals} · arcade {room.arcade ? 'on' : 'off'}{room.quick ? ' · quick match: starts when the table is full' : ''}</p>
				<div class="teams">
					{#each [0, 1] as team (team)}
						<div class="team" class:red={team == 1}>
							<h3>{TEAM_NAME[team]}</h3>
							{#each room.seats as seat, i (i)}
								{#if seatTeam(room.mode, i) == team}
									<div class="seat" class:you={room.you == i}>
										<small>{seatName(room.mode, i)}</small>
										<b>{seat ? seat.name : 'Open seat'}{room.you == i ? ' (you)' : ''}{seat && !seat.online ? ' · away' : ''}</b>
										<span class="acts">
											{#if !seat}<button class="btn small alt" onclick={() => send({ t: 'seat', seat: i })}>Sit here</button>{/if}
											{#if room.host && (!seat || seat.bot != null)}
												<select aria-label="Computer player for {seatName(room.mode, i)}" value={seat?.bot ?? -1} onchange={(e) => send({ t: 'bot', seat: i, level: Number(e.currentTarget.value) < 0 ? null : Number(e.currentTarget.value) })}>
													<option value={-1}>no CPU</option>
													{#each LEVELS as name, l (name)}<option value={l}>CPU {name}</option>{/each}
												</select>
											{/if}
										</span>
									</div>
								{/if}
							{/each}
						</div>
					{/each}
				</div>
				{#if room.host && !room.quick}
					<div class="line">
						<label><input type="checkbox" checked={room.arcade} onchange={(e) => send({ t: 'opts', arcade: e.currentTarget.checked, goals: room!.goals })} /> Arcade extras</label>
						<label>First to <select value={room.goals} onchange={(e) => send({ t: 'opts', arcade: room!.arcade, goals: Number(e.currentTarget.value) })}>{#each GOAL_CHOICES as g (g)}<option value={g}>{g}</option>{/each}</select></label>
					</div>
				{/if}
				{#if netError}<p class="err" role="alert">{netError}</p>{/if}
				<div class="btns">
					{#if room.host}
						<button class="btn big" disabled={!lobbyFull} onclick={() => send({ t: 'start' })}>{lobbyFull ? 'Start match' : 'Waiting for players'}</button>
					{:else}
						<p class="state">Waiting for the host to start…</p>
					{/if}
					<button class="btn alt" onclick={() => (panel = 'settings')}>Controls</button>
					<button class="btn plain" onclick={leaveRoom}>Leave room</button>
				</div>
			</div>
		</div>
	{:else if view == 'match' && ended}
		<div class="overlay">
			<div class="card fill">
				<h2 class="result" class:won={ended.winner == ended.mine}>{ended.winner == ended.mine ? (isOnline && room?.mode == '2v2' ? 'Your team wins!' : 'You win!') : `${isOnline ? TEAM_NAME[ended.winner] ?? 'Nobody' : 'CPU'} wins`}</h2>
				<p class="score"><span class="blue">{ended.score[0]}</span> – <span class="red">{ended.score[1]}</span></p>
				{#if isOnline && room?.note}<p class="state">{room.note}</p>{/if}
				{#if ended.total}<p class="total">Score {ended.total}{ended.best ? ' · new best!' : ''}</p>{/if}
				<div class="sheet">
					<p class="state">Match time {clock(ended.rec.secs)}</p>
					<MatchStats rec={ended.rec} you={isOnline && room?.mode == '2v2' ? 'Your team' : 'You'} />
					{#if ended.total && !loggedIn}<p class="state">Log in to put your scores on the leaderboard.</p>{/if}
				</div>
				{#if !isOnline}
					<div class="btns">
						<button class="btn big" onclick={() => startSolo(level)}>Rematch</button>
						<button class="btn alt" onclick={() => (toMenu(), (view = 'solo'))}>Change level</button>
						<button class="btn plain" onclick={toMenu}>Main menu</button>
					</div>
				{:else if room}
					<div class="btns">
						<button class="btn big" disabled={room.rematch.includes(room.you)} onclick={() => send({ t: 'rematch' })}>
							{room.rematch.includes(room.you) ? `Waiting (${room.rematch.length}/${waitingOn})` : room.rematch.length ? 'Accept rematch' : 'Rematch'}
						</button>
						{#if room.host}<button class="btn alt" onclick={() => send({ t: 'lobby' })}>Back to room</button>{/if}
						<button class="btn plain" onclick={leaveRoom}>Leave</button>
					</div>
				{/if}
			</div>
		</div>
	{:else if view == 'match' && panel == 'menu'}
		<div class="overlay">
			<div class="card narrow">
				<h2>{isOnline ? 'Menu' : 'Paused'}</h2>
				{#if isOnline}<p class="state">The match carries on while this is open.</p>{/if}
				<div class="stack">
					<button class="btn big" onclick={() => (panel = null)}>Resume</button>
					<button class="btn alt" onclick={() => (panel = 'help')}>How to play</button>
					<button class="btn alt" onclick={() => (panel = 'settings')}>Controls &amp; settings</button>
					{#if !isOnline}
						<button class="btn alt" onclick={() => startSolo(level)}>Restart</button>
						<button class="btn plain" onclick={toMenu}>Main menu</button>
					{:else}
						<button class="btn plain" onclick={leaveRoom}>Leave match</button>
					{/if}
				</div>
			</div>
		</div>
	{/if}
</div>

<style>
	.rr {
		position: absolute;
		inset: 0;
		overflow: hidden;
		container-type: size;
		background: #0e2a1a;
		color: #eaffea;
		font-family: system-ui, sans-serif;
	}
	canvas {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
		touch-action: none;
		outline: none;
	}
	.overlay {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: safe center;
		gap: 14px;
		padding: 14px;
		overflow: auto;
		background: rgba(4, 18, 10, 0.66);
	}
	.overlay.clear {
		background: radial-gradient(ellipse at center, rgba(4, 18, 10, 0.72), rgba(4, 18, 10, 0.38));
	}
	h1,
	h2,
	h3,
	.btn,
	.code b,
	.score,
	.total {
		font-family: 'Arial Black', 'Arial Bold', Gadget, Arial, sans-serif;
	}
	.logo {
		flex: none;
		width: min(600px, 96cqw);
		margin: 0;
		line-height: 0;
	}
	.logo img {
		width: 100%;
		height: auto;
		filter: drop-shadow(0 8px 12px rgba(0, 0, 0, 0.45));
	}
	.menu {
		display: flex;
		flex-direction: column;
		gap: 10px;
		width: min(300px, 100%);
	}
	.card {
		flex: none;
		display: flex;
		flex-direction: column;
		gap: 10px;
		width: min(560px, 100%);
		max-height: 100%;
		overflow: auto;
		padding: 18px 20px;
		border-radius: 14px;
		border: 3px solid #0b2a14;
		background: #123d24;
		box-shadow: 0 8px 0 #0b2a14, 0 24px 50px -12px rgba(0, 0, 0, 0.8);
	}
	.card.wide {
		width: min(680px, 100%);
	}
	.card.narrow {
		width: min(320px, 100%);
	}
	/* Long cards: the middle scrolls, the buttons stay in view. */
	.card.fill {
		overflow: hidden;
	}
	.card.fill > :global(*) {
		flex-shrink: 0;
	}
	.card.fill > .sheet,
	.card.fill > :global(.book) {
		flex-shrink: 1;
		min-height: 0;
	}
	.sheet {
		display: flex;
		flex-direction: column;
		gap: 6px;
		overflow: auto;
	}
	.sheet > :global(*) {
		flex-shrink: 0;
	}
	h2 {
		margin: 0;
		font-size: 22px;
		text-align: center;
		color: #ffe14a;
		text-transform: uppercase;
	}
	h3 {
		margin: 6px 0 0;
		font-size: 13px;
		text-transform: uppercase;
		color: #9ff08a;
	}
	p {
		margin: 0;
		font-size: 14px;
		line-height: 1.45;
	}
	.btn {
		padding: 10px 16px;
		border: 0;
		border-radius: 10px;
		background: #2f9e44;
		box-shadow: 0 4px 0 #17602a;
		color: #fff;
		font-size: 13px;
		text-transform: uppercase;
		cursor: pointer;
	}
	.btn:hover:not(:disabled) {
		background: #4cc55e;
		color: #ffe14a;
	}
	.btn:active:not(:disabled) {
		transform: translateY(3px);
		box-shadow: 0 1px 0 #17602a;
	}
	.btn:disabled {
		opacity: 0.55;
		cursor: default;
	}
	.btn.big {
		font-size: 16px;
		padding: 13px 22px;
	}
	.btn.small {
		padding: 6px 10px;
		font-size: 11px;
	}
	.btn.alt {
		background: #8b5a2b;
		box-shadow: 0 4px 0 #4a2e16;
	}
	.btn.alt:hover:not(:disabled) {
		background: #a86f38;
	}
	.btn.plain {
		background: #0c2a19;
		box-shadow: 0 4px 0 #05150b;
	}
	.btn.plain:hover:not(:disabled) {
		background: #1c4a2d;
	}
	.btns {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 10px;
		margin-top: 4px;
		padding-bottom: 4px;
	}
	.stack {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding-bottom: 4px;
	}
	.choices {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}
	.choices.four {
		grid-template-columns: repeat(4, minmax(0, 1fr));
	}
	.choices.three {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}
	.choice {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 10px;
		border-radius: 10px;
		border: 3px solid #0b2a14;
		background: #0c2a19;
		color: inherit;
		font: inherit;
		cursor: pointer;
	}
	.choice:hover {
		border-color: #4cc55e;
	}
	.choice.on {
		border-color: #ffe14a;
		background: #1d5a33;
	}
	.choice small,
	.grid small {
		color: #bfe8c4;
		font-size: 11.5px;
	}
	label {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 13.5px;
		cursor: pointer;
	}
	input[type='checkbox'] {
		width: 16px;
		height: 16px;
		accent-color: #4cc55e;
	}
	input:not([type]),
	select {
		padding: 8px 10px;
		border-radius: 8px;
		border: 2px solid #0b2a14;
		background: #eaffea;
		color: #0b2a14;
		font: 700 14px system-ui, sans-serif;
	}
	input:not([type]) {
		width: 130px;
		letter-spacing: 0.12em;
	}
	select {
		padding: 4px 6px;
		font-size: 12px;
	}
	.line {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 10px;
		margin: 0;
	}
	.line > span {
		min-width: 100px;
		font-weight: 800;
		font-size: 13px;
		text-transform: uppercase;
		color: #9ff08a;
	}
	.state {
		text-align: center;
		color: #bfe8c4;
		font-size: 13px;
	}
	.state.bad {
		color: #ffd2a8;
	}
	.err {
		text-align: center;
		color: #ffb4a8;
		font-weight: 700;
	}
	.code {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 12px;
	}
	.code span {
		font-size: 12px;
		text-transform: uppercase;
		color: #bfe8c4;
	}
	.code b {
		font-size: 30px;
		letter-spacing: 0.14em;
		color: #ffe14a;
		user-select: text;
	}
	.teams {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
	}
	.team {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 8px;
		border-radius: 10px;
		background: #0c2a19;
		border-top: 5px solid #3b82f6;
	}
	.team.red {
		border-top-color: #ef4444;
	}
	.team h3 {
		margin: 0;
		color: #fff;
	}
	.seat {
		display: flex;
		flex-direction: column;
		gap: 3px;
		padding: 8px;
		border-radius: 8px;
		border: 2px solid transparent;
		background: #123d24;
		font-size: 13px;
	}
	.seat.you {
		border-color: #ffe14a;
	}
	.seat small {
		color: #9ff08a;
		text-transform: uppercase;
		font-size: 10px;
	}
	.seat b {
		overflow-wrap: anywhere;
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		align-items: center;
	}
	.acts:empty {
		display: none;
	}
	.result {
		color: #ff9a90;
		font-size: 28px;
	}
	.result.won {
		color: #ffe14a;
	}
	.score {
		text-align: center;
		font-size: 44px;
		line-height: 1;
	}
	.score .blue {
		color: #8fccff;
	}
	.score .red {
		color: #ff9a90;
	}
	.total {
		text-align: center;
		font-size: 18px;
		color: #9ff08a;
	}
	dl {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 5px 14px;
		margin: 0;
		font-size: 13px;
	}
	dt {
		font-weight: 700;
	}
	dd {
		margin: 0;
		color: #d4f5d4;
	}
	kbd {
		display: inline-block;
		min-width: 18px;
		margin-right: 3px;
		padding: 0 5px;
		border-radius: 5px;
		border: 1px solid #6aa578;
		background: #0c2a19;
		font: inherit;
		font-size: 12px;
		text-align: center;
	}
	ul {
		margin: 0;
		padding-left: 18px;
		font-size: 13px;
		line-height: 1.5;
	}
	ul.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
		gap: 6px;
		padding: 0;
		list-style: none;
	}
	.grid li {
		display: flex;
		flex-direction: column;
		padding: 6px 8px;
		border-radius: 8px;
		background: #0c2a19;
		line-height: 1.35;
	}
	.corner {
		position: absolute;
		right: 8px;
		bottom: 8px;
		width: 34px;
		height: 34px;
		border-radius: 9px;
		border: 2px solid #0b2a14;
		background: rgba(18, 61, 36, 0.9);
		color: #fff;
		font-size: 17px;
		cursor: pointer;
	}
	.corner.touch {
		right: auto;
		bottom: auto;
		left: 8px;
		top: 6px;
		z-index: 2;
	}
	.corner[hidden] {
		display: none;
	}
	.corner.touch.zoom {
		left: 48px;
		font-size: 15px;
	}
	.zoom small {
		position: absolute;
		right: 2px;
		bottom: 0;
		font: 900 10px system-ui, sans-serif;
		color: #ffe14a;
	}
	.corner.zoom.on {
		border-color: #ffe14a;
		background: #2f7a45;
	}
	/* Phones: a small score card in each top corner, lying over the table. */
	.hud {
		position: absolute;
		inset: 0 0 auto;
		pointer-events: none;
		--edge-l: max(4px, env(safe-area-inset-left));
		--edge-r: max(4px, env(safe-area-inset-right));
	}
	.hudcard {
		position: absolute;
		top: 3px;
		left: var(--edge-l);
		display: flex;
		align-items: center;
		gap: 6px;
		box-sizing: border-box;
		width: clamp(122px, 20cqw, 156px);
		height: 33px;
		padding: 2px 2px 2px 8px;
		border-radius: 11px;
		border: 1px solid color-mix(in srgb, var(--light) 50%, transparent);
		background: linear-gradient(100deg, color-mix(in srgb, var(--team) 62%, rgba(5, 20, 12, 0.9)), rgba(5, 20, 12, 0.8) 72%);
		box-shadow:
			0 3px 9px rgba(0, 0, 0, 0.45),
			inset 0 1px 0 rgba(255, 255, 255, 0.18);
		color: #fff;
	}
	.hudcard.right {
		left: auto;
		right: var(--edge-r);
		flex-direction: row-reverse;
		padding: 2px 8px 2px 2px;
		text-align: right;
		background: linear-gradient(260deg, color-mix(in srgb, var(--team) 62%, rgba(5, 20, 12, 0.9)), rgba(5, 20, 12, 0.8) 72%);
	}
	.who {
		flex: 1;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 2px;
		min-width: 0;
	}
	.who b {
		overflow: hidden;
		font: 800 11.5px/13px system-ui, sans-serif;
		white-space: nowrap;
		text-overflow: ellipsis;
		text-shadow: 0 1px 2px rgba(0, 0, 0, 0.7);
	}
	.who span {
		display: flex;
		align-items: center;
		gap: 4px;
	}
	.right .who span {
		flex-direction: row-reverse;
	}
	/* The hype bar. */
	.who i {
		flex: 1 1 0;
		display: flex;
		min-width: 16px;
		height: 5px;
		border-radius: 3px;
		background: rgba(0, 0, 0, 0.55);
		overflow: hidden;
	}
	.right .who i {
		justify-content: flex-end;
	}
	.who em {
		height: 100%;
		border-radius: 3px;
		background: linear-gradient(90deg, #8b5cf6, #e879f9);
		transition: width 0.25s;
	}
	.who i.full em {
		background: linear-gradient(90deg, #f59e0b, #fde047);
		animation: hype 0.45s ease-in-out infinite alternate;
	}
	.who small {
		flex: none;
		font: 700 9px/10px system-ui, sans-serif;
		white-space: nowrap;
		color: #dcf3e1;
	}
	.hudcard strong {
		flex: none;
		display: grid;
		place-items: center;
		min-width: 28px;
		height: 27px;
		padding: 0 2px;
		border-radius: 8px;
		background: linear-gradient(180deg, color-mix(in srgb, var(--team) 62%, #fff), var(--team) 48%, color-mix(in srgb, var(--team) 62%, #000));
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.55),
			0 2px 4px rgba(0, 0, 0, 0.45);
		font: 900 18px/1 'Arial Black', 'Arial Bold', Gadget, Arial, sans-serif;
		text-shadow: 0 2px 0 rgba(0, 0, 0, 0.35);
	}
	/* A goal: the new number jumps in. */
	.hudcard strong.scored {
		animation: scored 0.6s ease-out;
	}
	@keyframes scored {
		0% {
			transform: scale(1.9);
			filter: brightness(1.9);
		}
		60% {
			transform: scale(0.92);
		}
	}
	@keyframes hype {
		to {
			filter: brightness(1.45);
		}
	}
	/* Top middle, only now and then: the target before a serve, or the golden corners' clock. */
	.hudpill {
		position: absolute;
		top: 4px;
		left: 50%;
		transform: translateX(-50%);
		padding: 2px 9px;
		border-radius: 999px;
		border: 1px solid rgba(255, 255, 255, 0.2);
		background: rgba(5, 20, 12, 0.75);
		font: 800 9px/11px system-ui, sans-serif;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		white-space: nowrap;
		color: #dcf3e1;
	}
	.hudpill.gold {
		border-color: #fff3a0;
		background: linear-gradient(#fde047, #f59e0b);
		color: #3a2400;
	}
	/* ☰ and 🔍 tuck in under your card (the pop-up's own buttons under the other: see GamePopup),
	   and the panels keep clear of both pairs. */
	.cornered .corner.touch {
		top: 39px;
		left: max(4px, env(safe-area-inset-left));
	}
	.cornered .corner.touch.zoom {
		left: calc(max(4px, env(safe-area-inset-left)) + 38px);
	}
	.cornered .overlay {
		padding-inline: 80px;
	}
	.net {
		position: absolute;
		left: 8px;
		bottom: 4px;
		font-size: 10px;
		color: #8fd6a0;
		pointer-events: none;
	}
	.net.bad {
		color: #ffb4a8;
	}
	.net.compact {
		left: 50%;
		bottom: 1px;
		transform: translateX(-50%);
	}
	.toast {
		position: absolute;
		left: 50%;
		bottom: 34px;
		transform: translateX(-50%);
		width: max-content;
		max-width: 90%;
		padding: 6px 12px;
		border-radius: 8px;
		background: #4a2e16;
		font-weight: 700;
		font-size: 12px;
		text-align: center;
		pointer-events: none;
	}
	.drag {
		position: absolute;
		left: 0;
		top: 52px;
		bottom: 0;
		width: 42%;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		-webkit-tap-highlight-color: transparent;
	}
	/* The slider: a see-through track with a big knob. At rest it sits above the rod buttons. */
	.slider {
		--knob: 58px;
		--long: min(216px, 100% - 78px);
		position: absolute;
		left: max(10px, env(safe-area-inset-left));
		top: calc((100% - 70px - var(--long)) / 2);
		width: 62px;
		height: var(--long);
		box-sizing: border-box;
		border-radius: 31px;
		border: 2px solid rgba(255, 255, 255, 0.5);
		background: linear-gradient(rgba(6, 30, 16, 0.42), rgba(20, 90, 45, 0.3), rgba(6, 30, 16, 0.42));
		box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
		pointer-events: none;
		transition:
			left 0.18s ease-out,
			top 0.18s ease-out,
			border-color 0.1s;
	}
	/* The half-way mark. */
	.slider::before {
		content: '';
		position: absolute;
		left: 12px;
		right: 12px;
		top: calc(50% - 1px);
		height: 2px;
		background: rgba(255, 255, 255, 0.35);
	}
	.slider span {
		position: absolute;
		left: 0;
		right: 0;
		top: 7px;
		font: 800 12px system-ui, sans-serif;
		text-align: center;
		color: rgba(255, 255, 255, 0.8);
	}
	.slider span + span {
		top: auto;
		bottom: 7px;
	}
	.slider i {
		position: absolute;
		left: 0;
		top: calc(var(--at, 0.5) * (100% - var(--knob)));
		width: var(--knob);
		height: var(--knob);
		box-sizing: border-box;
		border-radius: 50%;
		border: 3px solid #fff;
		/* Three grip lines. */
		background:
			linear-gradient(#5a4300, #5a4300) 50% 36% / 22px 3px no-repeat,
			linear-gradient(#5a4300, #5a4300) 50% 50% / 22px 3px no-repeat,
			linear-gradient(#5a4300, #5a4300) 50% 64% / 22px 3px no-repeat,
			rgba(255, 214, 40, 0.82);
		box-shadow: 0 3px 8px rgba(0, 0, 0, 0.45);
	}
	.drag:global(.on) .slider {
		border-color: #fff;
		transition: none;
	}
	.drag:global(.on) .slider i {
		background-color: rgba(255, 228, 80, 1);
		box-shadow: 0 0 0 6px rgba(255, 225, 74, 0.35);
	}
	.pads {
		position: absolute;
		inset: 0;
		pointer-events: none;
		user-select: none;
		-webkit-user-select: none;
		--l: max(10px, env(safe-area-inset-left));
		--r: max(12px, env(safe-area-inset-right));
		--b: max(10px, env(safe-area-inset-bottom));
	}
	.pad {
		position: absolute;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		border-radius: 50%;
		border: 2px solid rgba(255, 255, 255, 0.6);
		background: rgba(var(--c), 0.38);
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
		color: #fff;
		font-family: system-ui, sans-serif;
		line-height: 1.15;
		text-transform: uppercase;
		text-shadow: 0 1px 3px rgba(0, 0, 0, 0.85);
		pointer-events: auto;
		touch-action: none;
		-webkit-tap-highlight-color: transparent;
	}
	.pad b {
		font-size: 13px;
		font-weight: 800;
	}
	.pad small {
		font-size: 8px;
		font-weight: 700;
		opacity: 0.85;
	}
	.pad.rod {
		--c: 20, 90, 45;
		bottom: var(--b);
		width: 52px;
		height: 52px;
	}
	.pad.rod.back {
		left: var(--l);
	}
	.pad.rod.ahead {
		left: calc(var(--l) + 62px);
	}
	.pad.kick {
		--c: 225, 52, 36;
		right: var(--r);
		bottom: var(--b);
		width: 90px;
		height: 90px;
	}
	.pad.kick b {
		font-size: 17px;
	}
	.pad.trap {
		--c: 37, 99, 235;
		right: calc(var(--r) + 100px);
		bottom: var(--b);
		width: 70px;
		height: 70px;
	}
	.pad.pass {
		--c: 170, 105, 40;
		/* Low enough to leave the far goalie in view. */
		right: calc(var(--r) + 70px);
		bottom: calc(var(--b) + 78px);
		width: 58px;
		height: 58px;
	}
	/* With the ball, ◀ passes it back: dressed like PASS. */
	.pad.rod.pass-back {
		--c: 170, 105, 40;
		background: rgba(var(--c), 0.75);
		border-color: #ffe14a;
	}
	.pad:global(.on) {
		background: rgba(var(--c), 0.85);
		border-color: #fff;
		transform: scale(0.94);
	}
	/* Phones: slimmer controls, kept to the ends of the screen so the table stays clear. */
	/* (Below ☰ and 🔍.) */
	.drag.compact {
		top: 74px;
	}
	.drag.compact .slider {
		--knob: 48px;
		--long: min(196px, 100% - 96px);
		left: max(6px, env(safe-area-inset-left));
		top: calc((100% - 82px - var(--long)) / 2);
		width: 50px;
		border-radius: 25px;
	}
	.pads.compact {
		--l: max(6px, env(safe-area-inset-left));
		--r: max(6px, env(safe-area-inset-right));
		--b: max(8px, env(safe-area-inset-bottom));
	}
	.compact .pad.rod {
		width: 42px;
		height: 52px;
		border-radius: 14px;
	}
	.compact .pad.rod.ahead {
		left: calc(var(--l) + 46px);
	}
	.compact .pad.kick {
		width: 78px;
		height: 78px;
	}
	.compact .pad.trap {
		right: calc(var(--r) + 8px);
		bottom: calc(var(--b) + 81px);
		width: 62px;
		height: 62px;
	}
	/* Beside KICK, along the bottom (over the table's corner, see-through like the rest). */
	.compact .pad.pass {
		right: calc(var(--r) + 86px);
		bottom: calc(var(--b) + 4px);
		width: 66px;
		height: 66px;
	}
	.rodname {
		position: absolute;
		left: var(--l);
		bottom: calc(var(--b) + 57px);
		width: 88px;
		font: 900 12px 'Arial Black', 'Arial Bold', Gadget, Arial, sans-serif;
		text-align: center;
		text-transform: uppercase;
		color: #ffe14a;
		text-shadow: 0 1px 3px #000, 0 0 2px #000;
	}
	@container (max-width: 560px) {
		.choices.four {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	/* Phones held sideways: everything closer together. */
	@container (max-height: 470px) {
		.overlay {
			gap: 8px;
			padding: 8px;
		}
		.logo {
			width: min(400px, 72cqw);
		}
		.menu {
			display: grid;
			grid-template-columns: 1fr 1fr;
			width: min(440px, 100%);
		}
		.card {
			gap: 7px;
			padding: 10px 14px;
		}
		h2 {
			font-size: 17px;
		}
		.btn,
		.btn.big {
			padding: 8px 14px;
			font-size: 12px;
		}
		.score {
			font-size: 30px;
		}
		.result {
			font-size: 20px;
		}
		.narrow .stack {
			display: grid;
			grid-template-columns: 1fr 1fr;
		}
		.narrow {
			width: min(400px, 100%);
		}
	}
</style>
