// Well-known people by birthday, for On This Day: the births on Wikipedia's page for each date
// (CC BY-SA), the ones whose articles the most editors watch. Writes data/brainstack/births.json:
// { "MM-DD": [[name, year, what they're known for, watchers], …] }. Gentle: about a request a second.
//   node scripts/brainstack/fetch-births.mjs
import fs from 'node:fs';

const FILE = 'data/brainstack/births.json'; // (copied to src/lib/server/brainstack/data when done)
const out = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function api(q) {
	for (let i = 0; i < 8; i++) {
		const r = await fetch('https://en.wikipedia.org/w/api.php', { method: 'POST', headers: { 'user-agent': 'daily-puzzle-data/1.0', 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ format: 'json', formatversion: '2', ...q }) }).catch(() => null);
		const d = r?.ok ? await r.json().catch(() => null) : null;
		if (d && !d.error) return d;
		await wait(8000 * (i + 1));
	}
	return {};
}
const bare = (s) => s.replace(/<!--[\s\S]*?-->|<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, '').replace(/\{\{[^{}]*\}\}/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'''?/g, '').replace(/&nbsp;|&ndash;/g, ' ').replace(/\s+/g, ' ').trim();
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// From today on, round the year, so the dates needed soonest are there first.
const first = new Date(Date.UTC(2028, new Date().getUTCMonth(), new Date().getUTCDate()));
for (let k = 0; k < 366; k++) {
	const d = new Date(Date.UTC(2028, first.getUTCMonth(), first.getUTCDate() + k));
	const key = d.toISOString().slice(5, 10);
	if (out[key]) continue;
	const page = await api({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}` });
	const text = page.query?.pages?.[0]?.revisions?.[0]?.slots?.main?.content ?? '';
	const births = text.split(/==\s*Births\s*==/)[1]?.split(/\n==[^=]/)[0] ?? '';
	const who = [];
	for (const line of births.split('\n')) {
		const m = line.match(/^\*\s*(?:\[\[)?(\d{3,4})(?:\]\])?\s*(?:–|&ndash;|-|—)\s*(.+)$/);
		const link = m?.[2].match(/\[\[([^\]|#]+)(?:\|([^\]]*))?\]\]/);
		if (!m || !link || Number(m[1]) < 1600) continue;
		const all = bare(m[2]), name = bare(link[0]), what = all.slice(all.indexOf(name) + name.length).replace(/^[\s,]+/, '').replace(/\s*\((d|died)\.? [^)]*\)\s*$/i, '');
		if (what) who.push({ t: link[1].trim(), name, y: Number(m[1]), what });
	}
	const seen = new Map();
	for (let i = 0; i < who.length; i += 50) {
		const r = await api({ action: 'query', prop: 'info', inprop: 'watchers', redirects: '1', titles: who.slice(i, i + 50).map((x) => x.t).join('|') });
		const to = new Map([...(r.query?.normalized ?? []), ...(r.query?.redirects ?? [])].map((x) => [x.from, x.to]));
		for (const x of who.slice(i, i + 50)) {
			let t = x.t;
			for (let n = 0; n < 3 && to.has(t); n++) t = to.get(t);
			seen.set(x.t, r.query?.pages?.find((p) => p.title === t)?.watchers ?? 0);
		}
		await wait(1000);
	}
	out[key] = who.map((x) => [x.name, x.y, x.what, seen.get(x.t) ?? 0]).sort((a, b) => b[3] - a[3]).slice(0, 8);
	fs.writeFileSync(FILE, JSON.stringify(out));
	console.log(key, who.length, out[key].slice(0, 3).map((x) => `${x[0]} ${x[3]}`).join(', '));
	await wait(700);
}
console.log('DONE', Object.keys(out).length);
