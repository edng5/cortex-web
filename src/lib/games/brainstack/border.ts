// Border Hop's choices: which countries are offered at each stop. Worked out from the map alone, so the
// page and the server agree on them and everyone sees the same ones.

export type Touching = [country: string, touches: string[], ...rest: unknown[]];
/** How many to pick from, and how many of those really touch (at most). */
const OFFER = 6, REAL = 3;

/** Borders to cross from `to` to everywhere it can be reached from. */
function away(by: Map<string, string[]>, to: string) {
	const far = new Map([[to, 0]]), queue = [to];
	for (const c of queue) for (const n of by.get(c) ?? []) if (!far.has(n)) {
		far.set(n, far.get(c)! + 1);
		queue.push(n);
	}
	return far;
}
/** A jumbled order that's the same every time for the same words. */
function jumbled(list: string[], salt: string) {
	const at = (s: string) => {
		let h = 2166136261;
		for (const c of salt + s) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
		return Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
	};
	return [...list].sort((a, b) => at(a) - at(b));
}

export function hopper(map: Touching[], from: string, to: string) {
	const by = new Map(map.map((c) => [c[0], c[1]])), far = away(by, to), left = (c: string) => far.get(c) ?? 999;
	const salt = (at: string) => `${from}>${to}@${at}:`;
	/** The neighbours on a shortest way there, the one that's always offered first. */
	const best = (at: string) => jumbled((by.get(at) ?? []).filter((n) => left(n) === left(at) - 1), salt(at));
	return {
		best,
		touches: (a: string, b: string) => !!by.get(a)?.includes(b),
		/** What's offered at a stop: real ways on (one of them the best), and countries close by that don't touch. */
		offer(at: string, been: string[]) {
			const next = (by.get(at) ?? []).filter((n) => !been.includes(n));
			if (!next.length) return [];
			const good = best(at).filter((n) => next.includes(n)), detour = jumbled(next.filter((n) => !good.includes(n)), salt(at));
			const real = [...good.slice(0, 1), ...detour.slice(0, 1), ...good.slice(1), ...detour.slice(1)].slice(0, REAL);
			const near = away(by, at), not = (c: string) => c !== at && !been.includes(c) && !by.get(at)!.includes(c);
			// Two borders off before three, and towards the goal before away from it: those are the tempting ones.
			const decoys = jumbled([...near.keys()].filter(not), salt(at)).sort((a, b) => near.get(a)! - near.get(b)! || Number(left(a) > left(at)) - Number(left(b) > left(at)));
			return jumbled([...real, ...decoys.slice(0, OFFER - real.length)], `${salt(at)}=`);
		}
	};
}
/** What a run of picks comes to. '' is a step back; a country that doesn't touch is a wrong pick. */
export function walk(picks: string[], from: string, to: string, touches: (a: string, b: string) => boolean) {
	let trip = [from], wrong = 0;
	for (const c of picks) {
		const at = trip[trip.length - 1];
		if (at === to) break;
		if (!c) trip = trip.length > 1 ? trip.slice(0, -1) : trip;
		else if (trip.includes(c)) trip = trip.slice(0, trip.indexOf(c) + 1);
		else if (touches(at, c)) trip = [...trip, c];
		else wrong++;
	}
	return { trip, wrong };
}
