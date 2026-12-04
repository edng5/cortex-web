// GET /api/foosball → { loggedIn }. Online Rod Rage asks this before opening its WebSocket: it says
// whether the player may, and (being an ordinary request) makes sure a freshly started server is
// listening for the socket (see $lib/server/foosball/socket.ts).
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ locals, setHeaders }) => {
	setHeaders({ 'cache-control': 'no-store' });
	return json({ loggedIn: !!locals.user });
};
