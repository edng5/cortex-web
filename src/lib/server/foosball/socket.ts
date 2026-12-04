// The WebSocket behind online Rod Rage (/ws/foosball). Only this site's own pages may open it, and
// only for a signed-in player (the login cookie is checked before the socket is accepted).
//
// It shares the site's web server and port: in production the first request hands us the server to
// listen on (attachSockets, from hooks.server.ts); in development Vite passes the upgrades here
// (vite.config.ts).
import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import { SOCKET_PATH } from '$lib/games/foosball/protocol';
import { SESSION_COOKIE, validateSession } from '$lib/server/auth';
import { roomPlayer } from '$lib/server/room-player';
import { connect, type Player } from './rooms';

const sockets = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false });

/** Drops connections that have silently gone away. */
const alive = new WeakSet<WebSocket>();
let pulse: ReturnType<typeof setInterval> | undefined;
function keepAlive(ws: WebSocket) {
	alive.add(ws);
	ws.on('pong', () => alive.add(ws));
	pulse ??= setInterval(() => {
		for (const other of sockets.clients) {
			if (!alive.has(other)) {
				other.terminate();
				continue;
			}
			alive.delete(other);
			other.ping();
		}
	}, 15_000);
	pulse.unref?.();
}

/** A browser names the page opening a socket: it has to be one of ours. */
function ownPage(req: IncomingMessage): boolean {
	const hostOf = (url: string | undefined) => {
		try {
			return url ? new URL(url).host : null;
		} catch {
			return null;
		}
	};
	const from = hostOf(req.headers.origin);
	return !!from && (from == req.headers.host || from == hostOf(process.env.ORIGIN));
}

function cookie(header: string | undefined, name: string): string | undefined {
	for (const part of (header ?? '').split(';')) {
		const eq = part.indexOf('=');
		if (eq > 0 && part.slice(0, eq).trim() == name) {
			try {
				return decodeURIComponent(part.slice(eq + 1).trim());
			} catch {
				return undefined;
			}
		}
	}
}

export function handleUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer) {
	socket.on('error', () => socket.destroy());
	const refuse = (status: string) => {
		socket.write(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
		socket.destroy();
	};
	if (!ownPage(req)) return refuse('403 Forbidden');
	let player: Player | null = null;
	try {
		const session = validateSession(cookie(req.headers.cookie, SESSION_COOKIE));
		if (session) player = roomPlayer(session.user);
	} catch (err) {
		console.error('[rodrage] session check failed', err);
	}
	if (!player) return refuse('401 Unauthorized');
	const who = player;
	sockets.handleUpgrade(req, socket, head, (ws) => {
		keepAlive(ws);
		connect(ws, who);
	});
}

const attached = new WeakSet<Server>();
/** adapter-node passes each request along: its web server is where upgrades arrive. */
export function attachSockets(platform: unknown) {
	const server = (platform as { req?: { socket?: { server?: Server } } } | undefined)?.req?.socket?.server;
	if (!server || attached.has(server)) return;
	attached.add(server);
	server.on('upgrade', (req, socket, head) => {
		if (req.url?.split('?')[0] == SOCKET_PATH) handleUpgrade(req, socket, head);
		else if (server.listenerCount('upgrade') == 1) socket.destroy();
	});
}
