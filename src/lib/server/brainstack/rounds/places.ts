// Places: pins, directions, outlines and borders. Pictures come from data/brainstack/pics, through
// the API, under names that say nothing about where they were taken.
import COUNTRIES from '../data/countries.json';
import PICS from '../data/pics.json';
import { type Touching, hopper, walk } from '$lib/games/brainstack/border';
import { CITIES, COMPASS, COUNTRY_NAMES, HOPS, OUTLINES } from '../data/places';
import { type Answer, type Ask, type Makers, answers, askAll, bearing, cap, clamp, fresh, hash, km, lastTwo, list, match, num, outOfFour, plain, scoreSeries, shipped, unused } from '../kit';

interface Country { name: string; n: string[]; area: number; c: [number, number]; w: number; h: number; o: string }
const LAND = COUNTRIES as unknown as Country[];
const byName = new Map(LAND.map((c) => [c.name, c]));
const written = (n: string) => (COUNTRY_NAMES[n] ?? n).split('/')[0];
/** Every country, to match typed names against. */
const NAMED: { key: string; a: Answer }[] = LAND.map((c) => ({ key: c.name, a: answers((COUNTRY_NAMES[c.name] ?? c.name).replace(/,/g, ''))[0] })).map((x) => ({ ...x, a: { ...x.a, name: written(x.key) } }));
const find = (typed: string) => {
	const i = match(typed, NAMED.map((x) => x.a));
	return i < 0 ? null : NAMED[i].key;
};

interface Pic { id: string; kind: 'snapshot' | 'above'; name: string; lat: number; lon: number; by: string; lic: string; page: string }
const pics = (k: Pic['kind']) => (PICS as Pic[]).filter((p) => p.kind === k);
export const picIds = new Set((PICS as Pic[]).map((p) => p.id));

/** Full marks within 60 km, most of them in the right region, and about half in the right part of the world. */
const pinScore = (d: number) => (d <= 60 ? 100 : clamp(Math.round(100 * Math.exp(-(d - 60) / 2800))));
const point = (v: unknown): [number, number] | null => {
	const [la, lo] = list(v, 2).map(num);
	return la !== null && lo !== null && la !== undefined && lo !== undefined && Math.abs(la) <= 90 && Math.abs(lo) <= 180 ? [la, lo] : null;
};
const away = (d: number) => (d < 1 ? 'Spot on' : `${d < 100 ? Math.round(d) : (Math.round(d / 10) * 10).toLocaleString('en-US')} km away`);
const scorePic = (s: Pic, answer: unknown) => {
	const p = point(list(answer)[0] instanceof Array ? list(answer)[0] : answer);
	const d = p ? km(p[0], p[1], s.lat, s.lon) : null;
	return { base: d === null ? 0 : pinScore(d), you: d === null ? 'No pin' : away(d), best: s.name, pin: p ?? undefined, reveal: { pins: [{ name: s.name, at: [s.lat, s.lon], got: p }], credit: `Photo: ${s.by || 'unknown'}, ${s.lic}, Wikimedia Commons`, page: s.page }, badge: d !== null && d <= 25 ? 'bullseye' : undefined };
};
const area = (lat: number, lon: number) => {
	const c = LAND.filter((x) => x.area > 20000).sort((a, b) => km(lat, lon, a.c[1], a.c[0]) - km(lat, lon, b.c[1], b.c[0]));
	return written(c[0].name);
};
const quarter = (lat: number, lon: number) => `${lat >= 0 ? 'north' : 'south'} of the equator and ${lon >= 0 ? 'east' : 'west'} of London`;

const route = (from: string, to: string): string[] | null => {
	const prev = new Map([[from, '']]);
	const q = [from];
	for (const c of q) {
		if (c === to) {
			const out = [c];
			while (prev.get(out[0])) out.unshift(prev.get(out[0])!);
			return out;
		}
		for (const n of byName.get(c)?.n ?? []) if (!prev.has(n)) {
			prev.set(n, c);
			q.push(n);
		}
	}
	return null;
};

export const places: Makers = {
	pindrop: {
		make(r, used) {
			const left = CITIES.filter((c) => !used.has(hash(c[0])));
			const items = r.sample(left.length >= 3 ? left : CITIES, 3);
			return { key: items.map((c) => hash(c[0])).join('+'), pub: { mode: 'city', items: items.map(([n, c]) => ({ name: n, hint: c })) }, secret: items.map(([name, , lat, lon]) => ({ name, lat, lon })) };
		},
		score(s: { name: string; lat: number; lon: number }[], answer) {
			const got = list(answer, 3).map(point);
			const d = s.map((c, i) => (got[i] ? km(got[i]![0], got[i]![1], c.lat, c.lon) : null));
			const marks = d.map((x) => (x === null ? 0 : pinScore(x)));
			return { base: Math.round(marks.reduce((a, b) => a + b, 0) / s.length), you: d.map((x) => (x === null ? 'No pin' : away(x))).join(' · '), best: s.map((c) => c.name).join(', '), pin: got[2] ?? undefined, reveal: { pins: s.map((c, i) => ({ name: c.name, at: [c.lat, c.lon], got: got[i] ?? null, mark: marks[i] })) }, badge: d.some((x) => x !== null && x <= 25) ? 'bullseye' : undefined };
		},
		hint: (s: { name: string; lat: number; lon: number }[]) => s.map((c) => `${c.name} is ${quarter(c.lat, c.lon)}`).join('; ') + '.'
	},
	snapshot: {
		ready: () => pics('snapshot').length >= 10 && shipped('pics'),
		make(r, used) {
			const p = fresh(r, pics('snapshot'), (x) => x.id, used);
			return { key: p.id, pub: { mode: 'photo', pic: p.id, items: [{ name: 'Where was this taken?' }] }, secret: p };
		},
		score: (s, answer) => scorePic(s, answer),
		hint: (s: Pic) => `It’s ${quarter(s.lat, s.lon)}, in or near ${area(s.lat, s.lon)}.`
	},
	above: {
		ready: () => pics('above').length >= 10 && shipped('pics'),
		make(r, used) {
			const asks = unused(r, pics('above'), (x) => x.id, used, 4).map((p): Ask => {
				// The wrong ones are far enough away to be told apart.
				const far = pics('above').filter((x) => x.id !== p.id && km(p.lat, p.lon, x.lat, x.lon) > 800);
				return { right: p.name, wrong: r.sample(far, 3).map((x) => x.name), key: p.id, show: { pic: p.id, photo: true } };
			});
			return askAll(r, asks, { q: 'Where is this?', credit: 'Photos from Wikimedia Commons' });
		},
		score: (s, answer) => scoreSeries(s, answer, outOfFour),
		hint: lastTwo
	},
	compass: {
		make(r, used) {
			const set = CITIES.filter((c) => COMPASS.includes(c[0]));
			for (let t = 0; ; t++) {
				const [a, b] = r.sample(set, 2);
				const d = km(a[2], a[3], b[2], b[3]);
				if (d < 1500 || d > 13000 || (t < 200 && used.has(`${a[0]}-${b[0]}`))) continue;
				return { key: `${a[0]}-${b[0]}`, pub: { from: a[0], to: b[0] }, secret: { from: a[0], to: b[0], deg: bearing(a[2], a[3], b[2], b[3]), km: Math.round(d), a: [a[2], a[3]], b: [b[2], b[3]] } };
			}
		},
		score(s: { from: string; to: string; deg: number; km: number; a: number[]; b: number[] }, answer) {
			const g = num(Array.isArray(answer) ? answer[0] : answer);
			const off = g === null ? 180 : Math.abs(((g - s.deg + 540) % 360) - 180);
			const wind = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(s.deg / 45) % 8];
			return { base: off <= 3 ? 100 : clamp(Math.round(100 * Math.max(0, 1 - (off - 3) / 100) ** 1.4)), you: g === null ? 'No aim' : `${Math.round(off)}° off`, best: `${cap(wind)} (${Math.round(s.deg)}°), ${s.km.toLocaleString('en-US')} km`, note: 'The shortest way over a globe often heads nearer the pole than a flat map suggests.', reveal: { deg: s.deg, got: g, a: s.a, b: s.b } };
		},
		hint: (s: { deg: number }) => `Somewhere between ${Math.floor(s.deg / 60) * 60}° and ${Math.floor(s.deg / 60) * 60 + 60}°.`
	},
	outline: {
		make(r, used) {
			const asks = unused(r, OUTLINES, (x) => x, used, 5).map((n): Ask => {
				const c = byName.get(n)!;
				// One of the wrong ones is from the same part of the world, so it takes some knowing.
				const rest = r.shuffle(OUTLINES.filter((x) => x !== n)).map((x) => ({ x, d: km(c.c[1], c.c[0], byName.get(x)!.c[1], byName.get(x)!.c[0]) }));
				const close = rest.find((x) => x.d < 3500 && x.d > 300) ?? rest[0];
				const wrong = [close, ...rest.filter((x) => x !== close && x.d > 3500).slice(0, 2)].map((x) => written(x.x));
				return { right: written(n), wrong, key: n, show: { shape: { w: c.w, h: c.h, d: c.o } } };
			});
			return askAll(r, asks, { q: 'Which country is this?' });
		},
		score: (s, answer) => scoreSeries(s, answer, outOfFour),
		hint: lastTwo
	},
	border: {
		make(r, used) {
			const [a, b] = fresh(r, HOPS, (x) => x.join('-'), used);
			const [from, to] = r.chance(0.5) ? [a, b] : [b, a];
			// The whole map, so the page can offer countries at every stop and tell at once if two touch.
			const map: Touching[] = LAND.filter((c) => c.n.length).map((c) => [written(c.name), c.n.map(written)]), hop = hopper(map, written(from), written(to));
			// The way to show is one that's offered at every stop.
			const way = [from];
			while (way.at(-1) !== to) way.push(find(hop.best(written(way.at(-1)!))[0])!);
			return { key: `${a}-${b}`, pub: { from: written(from), to: written(to), map }, secret: { from, to, way } };
		},
		score(s: { from: string; to: string; way: string[] }, answer) {
			// Every pick in turn: '' is a step back, and names that aren't countries don't count.
			const picks = list(answer, 80).flatMap((t) => (t === '' ? [''] : typeof t === 'string' ? (find(t) ?? []) : []));
			const { trip, wrong } = walk(picks, s.from, s.to, (a, b) => byName.get(a)!.n.includes(b));
			const at = trip.at(-1)!, n = trip.length - 1, off = wrong * 10, also = wrong ? `, ${wrong} wrong ${wrong === 1 ? 'pick' : 'picks'}` : '';
			const min = s.way.length - 1;
			const best = s.way.map(written).join(' → ');
			const reveal = { way: s.way.map(written), trip: trip.map(written), at: s.way.map((c) => byName.get(c)!.c) };
			if (at !== s.to) {
				const left = (route(at, s.to)?.length ?? 99) - 1;
				return { base: n ? clamp(Math.round(40 * (1 - left / min)) - off, 0, 40) : 0, you: (n ? `Got as far as ${written(at)}` : 'Didn’t set off') + also, best, reveal };
			}
			return { base: clamp((n <= min ? 100 : Math.round(50 + 50 * (min / n) ** 1.6)) - off, 20, 100), you: `${n} ${n === 1 ? 'border' : 'borders'}${also}`, best, reveal };
		},
		hint: (s: { way: string[] }) => `Go through ${written(s.way[1])} first${s.way.length > 4 ? `, and ${written(s.way[Math.floor(s.way.length / 2)])} halfway` : ''}.`
	}
};
/** For checks: the map's own name for a country. */
export const mapName = (shown: string) => find(shown)!;
/** For checks: every Border Hop has a route, and every name used exists. */
export const borderHops = () => HOPS.flatMap(([a, b]) => [[a, b], [b, a]]).map(([a, b]) => ({ from: written(a), to: written(b), least: route(a, b)!.length - 1, map: LAND.filter((c) => c.n.length).map((c): Touching => [written(c.name), c.n.map(written)]) }));
export const checkPlaces = () => ({ hops: HOPS.filter(([a, b]) => !byName.has(a) || !byName.has(b) || !route(a, b)), outlines: OUTLINES.filter((o) => !byName.has(o)), plain: plain('') });
