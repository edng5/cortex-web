import { error, redirect } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { gameById } from '$lib/games/registry';
import type { PageLoad } from './$types';

// An unknown game is a 404 (the menu itself is /games).
export const load: PageLoad = ({ params, data }) => {
	if (params.game && !gameById(params.game)) error(404, 'No such game.');
	// Announced but not out yet: its link shows the menu.
	if (params.game && gameById(params.game)?.soon && !dev) redirect(307, '/games');
	return { ...data, gameTitle: params.game ? gameById(params.game)!.title : null };
};
