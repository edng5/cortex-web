// How well known each "On This Day" event is: how many people read its main Wikipedia article
// lately. Adds `v` (thousands of views in 60 days) to history.json, so the game can prefer events
// people have heard of. Gentle on Wikipedia: a request a second, and articles looked up 40 at a time.
//   node scripts/brainstack/rank-history.mjs <folder for notes>
import fs from 'node:fs';
import path from 'node:path';

const OUT = 'src/lib/server/brainstack/data/history.json', NOTES = path.join(process.argv[2], 'history-titles.json');
const h = JSON.parse(fs.readFileSync(OUT, 'utf8'));
const titles = fs.existsSync(NOTES) ? JSON.parse(fs.readFileSync(NOTES, 'utf8')) : {};
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const get = async (u) => {
	for (let i = 0; i < 7; i++) {
		const r = await fetch(u, { headers: { 'user-agent': 'daily-puzzle-data/1.0' } }).catch(() => null);
		if (r?.ok) {
			const d = await r.json();
			if (!d.error) return d;
		} else if (r?.status === 404) return null;
		await wait(10_000 * (i + 1));
	}
	return null;
};
// Countries, wars and the like are read by everyone, whatever happened there: they don't make an event famous.
const BROAD = /^(United_States|United_Kingdom|England|Scotland|Ireland|France|Germany|Italy|Spain|China|India|Japan|Russia|Soviet_Union|Canada|Australia|Mexico|Brazil|Turkey|Poland|New_York_City|New_York_\(state\)|California|London|Paris|World_War_I+|American_Civil_War|Cold_War|Roman_Empire|Ottoman_Empire|Catholic_Church|Europe|Africa|Asia|NASA)$|^\d{3,4}$/;
const clean = (t) => t.replace(/\s*\((?:[^()]*\b(?:pictured|shown|depicted|illustrated)\b[^()]*)\)/gi, '').replace(/\s+/g, ' ').trim();
let n = 0;
for (const [k, list] of Object.entries(h)) {
	if (titles[k]) continue;
	titles[k] = {};
	for (const kind of ['selected', 'events']) {
		if (list.every((e) => titles[k][e.y])) break;
		const feed = (await get(`https://en.wikipedia.org/api/rest_v1/feed/onthisday/${kind}/${k.replace('-', '/')}`))?.[kind] ?? [];
		await wait(1000);
		for (const e of list) {
			const f = feed.find((x) => x.year === e.y && clean(x.text) === e.t);
			if (f && !titles[k][e.y]) titles[k][e.y] = [kind, ...f.pages.map((p) => p.titles?.canonical).filter((t) => t && !BROAD.test(t)).slice(0, kind === 'selected' ? 1 : 3)];
		}
	}
	if (++n % 10 === 0) fs.writeFileSync(NOTES, JSON.stringify(titles));
}
fs.writeFileSync(NOTES, JSON.stringify(titles));
console.log('titles ready');
const all = [...new Set(Object.values(titles).flatMap((d) => Object.values(d).flatMap((a) => a.slice(1))))];
const views = {};
for (let i = 0; i < all.length; i += 40) {
	let more = {};
	do {
		const d = await get('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ format: 'json', action: 'query', prop: 'pageviews', pvipdays: '60', titles: all.slice(i, i + 40).join('|'), ...more }));
		for (const p of Object.values(d?.query?.pages ?? {})) if (p.pageviews) views[p.title.replace(/ /g, '_')] = Object.values(p.pageviews).reduce((a, b) => a + (b ?? 0), 0);
		more = d?.continue ?? null;
		await wait(1000);
	} while (more);
}
for (const [k, list] of Object.entries(h)) for (const e of list) {
	const [kind, ...ts] = titles[k][e.y] ?? [];
	e.v = Math.round((Math.max(0, ...ts.map((t) => views[t] ?? 0)) * (kind === 'selected' ? 1 : 0.5)) / 100) / 10;
}
fs.writeFileSync(OUT, JSON.stringify(h));
console.log('DONE', all.length, 'articles,', Object.keys(views).length, 'with views');
