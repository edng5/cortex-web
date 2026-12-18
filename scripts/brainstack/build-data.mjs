// Builds Brainstack's word and map data (src/lib/server/brainstack/data, static/games/brainstack).
// Only needed to rebuild them. Run it from a folder with these packages installed (they are not
// dependencies of the site): world-atlas topojson-client topojson-simplify wordlist-english
// an-array-of-english-words. And the CMU Pronouncing Dictionary (for rhymes), as nltk keeps it.
//   node build-data.mjs <site folder> <packages folder> <cmudict file>
// Sources: Natural Earth (public domain), SCOWL word lists (free, see its Copyright file),
// Letterpress word list (CC0), CMUdict (BSD).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const [site, pkgs, cmu] = process.argv.slice(2);
const req = createRequire(pathToFileURL(path.join(pkgs, 'package.json')));
const load = async (m) => import(pathToFileURL(req.resolve(m)).href);
const topo = await load('topojson-client');
const simp = await load('topojson-simplify');
const OUT = path.join(site, 'src/lib/server/brainstack/data');
const PUB = path.join(site, 'static/games/brainstack');

// ── Words ──
const tiers = [10, 20, 35, 40, 50, 55, 60, 70];
const tierOf = new Map();
for (const t of tiers)
	for (const kind of ['english', 'american', 'british'])
		for (const w of req(`wordlist-english/${kind}-words-${t}.json`)) if (/^[a-z]{3,10}$/.test(w) && !tierOf.has(w)) tierOf.set(w, t);
const all = req('an-array-of-english-words').filter((w) => /^[a-z]{3,10}$/.test(w));
const allSet = new Set(all);
const groups = Object.fromEntries([...tiers, 90].map((t) => [t, []]));
for (const w of all) groups[tierOf.get(w) ?? 90].push(w);
fs.writeFileSync(path.join(OUT, 'words.json'), JSON.stringify(Object.fromEntries(Object.entries(groups).map(([t, ws]) => [t, ws.join(' ')]))));
console.log('words', all.length, Object.entries(groups).map(([t, w]) => `${t}:${w.length}`).join(' '));

// ── Rhymes: words that share everything from the last stressed vowel on ──
const byRhyme = new Map();
const seenWord = new Set();
for (const line of fs.readFileSync(cmu, 'latin1').split('\n')) {
	const m = line.match(/^([A-Z]+) (\d+) (.+)$/);
	if (!m) continue;
	const w = m[1].toLowerCase();
	if (!allSet.has(w) || w.length > 9 || seenWord.has(w)) continue;
	seenWord.add(w);
	const ph = m[3].trim().split(' ');
	let i = ph.length - 1;
	while (i >= 0 && !/[12]$/.test(ph[i])) i--;
	if (i < 0) continue;
	const k = ph.slice(i).join(' ').replace(/\d/g, '');
	if (!byRhyme.has(k)) byRhyme.set(k, []);
	byRhyme.get(k).push(w);
}
const common = (w) => (tierOf.get(w) ?? 90) <= 20;
const rhymes = [...byRhyme.values()].filter((g) => g.filter((w) => (tierOf.get(w) ?? 90) <= 50).length >= 18 && g.length <= 140 && g.some((w) => common(w) && w.length <= 5));
fs.writeFileSync(path.join(OUT, 'rhymes.json'), JSON.stringify(rhymes.map((g) => g.join(' '))));
console.log('rhyme groups', rhymes.length);

// ── The world map: Miller projection, 3600 wide, integer coordinates ──
const W = 3600;
const millerY = (lat) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * ((lat * Math.PI) / 180)));
const TOP = millerY(84), BOTTOM = millerY(-58);
const H = Math.round((W * (TOP - BOTTOM)) / (2 * Math.PI));
const project = ([lon, lat]) => [((lon + 180) / 360) * W, ((TOP - millerY(Math.max(-58, Math.min(84, lat)))) / (TOP - BOTTOM)) * H];
const raw = JSON.parse(fs.readFileSync(req.resolve('world-atlas/countries-50m.json'), 'utf8'));
const pre = simp.presimplify(raw);
const small = simp.simplify(pre, simp.quantile(pre, 0.55));
/** Follow a ring over the date line without jumping back across the map (x may pass the edges). */
const unwrap = (ring) => {
	let add = 0;
	return ring.map(([lon, lat], i) => {
		if (i) {
			const d = lon - ring[i - 1][0];
			if (d > 180) add -= 360;
			else if (d < -180) add += 360;
		}
		return [lon + add, lat];
	});
};
const drawRing = (pts, minSize) => {
	const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
	if (Math.max(...xs) - Math.min(...xs) < minSize && Math.max(...ys) - Math.min(...ys) < minSize) return '';
	let d = `M${pts[0][0]} ${pts[0][1]}`, px = pts[0][0], py = pts[0][1];
	for (const [x, y] of pts.slice(1)) {
		if (x === px && y === py) continue;
		d += `l${x - px} ${y - py}`;
		px = x;
		py = y;
	}
	return d + 'z';
};
const ringPath = (ring, proj, minSize = 3, around = 0) => {
	const pts = unwrap(ring).map(proj).map(([x, y]) => [Math.round(x), Math.round(y)]);
	let d = drawRing(pts, minSize);
	// Over an edge of the map: the part beyond shows on the other side too.
	if (around && d) {
		if (pts.some((p) => p[0] > around)) d += drawRing(pts.map(([x, y]) => [x - around, y]), minSize);
		if (pts.some((p) => p[0] < 0)) d += drawRing(pts.map(([x, y]) => [x + around, y]), minSize);
	}
	return d;
};
const polys = (g) => (!g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
const land = topo.feature(small, small.objects.land);
const landPath = (land.type === 'FeatureCollection' ? land.features : [land]).flatMap((f) => polys(f.geometry)).flatMap((p) => p.map((r) => ringPath(r, project, 3, W))).join('');
const mesh = topo.mesh(small, small.objects.countries, (a, b) => a !== b);
const borders = mesh.coordinates
	.map((line) => {
		const pts = line.map(project).map(([x, y]) => [Math.round(x), Math.round(y)]);
		let d = `M${pts[0][0]} ${pts[0][1]}`, [px, py] = pts[0];
		for (const [x, y] of pts.slice(1)) {
			if (x === px && y === py) continue;
			// (A border over the date line starts again on the other side.)
			d += Math.abs(x - px) > W / 2 ? `M${x} ${y}` : `l${x - px} ${y - py}`;
			px = x;
			py = y;
		}
		return d;
	})
	.join('');
fs.writeFileSync(path.join(PUB, 'world.json'), JSON.stringify({ w: W, h: H, top: TOP, bottom: BOTTOM, land: landPath, borders }));
console.log('world map', W, H, Math.round((landPath.length + borders.length) / 1024) + ' KB');

// ── Countries: neighbours (shared borders), outlines, areas ──
const feats = topo.feature(raw, raw.objects.countries).features;
const nb = topo.neighbors(raw.objects.countries.geometries);
const rad = Math.PI / 180;
const ringArea = (ring) => {
	let s = 0;
	for (let i = 0; i < ring.length - 1; i++) s += (ring[i + 1][0] - ring[i][0]) * rad * (2 + Math.sin(ring[i][1] * rad) + Math.sin(ring[i + 1][1] * rad));
	return Math.abs((s * 6371 * 6371) / 2);
};
const out = feats.map((f, i) => {
	const ps = polys(f.geometry).map((p) => ({ p, a: ringArea(p[0]) })).sort((a, b) => b.a - a.a);
	const main = ps[0]?.p[0] ?? [];
	const lons = main.map((c) => c[0]), lats = main.map((c) => c[1]);
	const cx = (Math.min(...lons) + Math.max(...lons)) / 2, cy = (Math.min(...lats) + Math.max(...lats)) / 2;
	// The outline: the mainland plus any sizeable pieces near it (not far-off territories).
	const keep = ps.filter((q, j) => {
		if (j === 0) return true;
		const c = q.p[0][0];
		return q.a > ps[0].a * 0.004 && Math.hypot((c[0] - cx) * Math.cos(cy * rad), c[1] - cy) < 1.6 * Math.max(Math.max(...lats) - Math.min(...lats), (Math.max(...lons) - Math.min(...lons)) * Math.cos(cy * rad), 4);
	});
	const loc = ([lon, lat]) => [(lon - cx) * Math.cos(cy * rad), cy - lat];
	const pts = keep.flatMap((q) => q.p[0].map(loc));
	const x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0])), y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
	const k = 600 / Math.max(x1 - x0, y1 - y0);
	const outline = keep.map((q) => ringPath(q.p[0], (c) => { const [x, y] = loc(c); return [(x - x0) * k, (y - y0) * k]; }, 2)).join('');
	return { name: f.properties.name, n: nb[i].map((j) => feats[j].properties.name), area: Math.round(ps.reduce((s, q) => s + q.a, 0)), c: [Math.round(cx * 10) / 10, Math.round(cy * 10) / 10], w: Math.round((x1 - x0) * k), h: Math.round((y1 - y0) * k), o: outline };
});
fs.writeFileSync(path.join(OUT, 'countries.json'), JSON.stringify(out));
console.log('countries', out.length, Math.round(JSON.stringify(out).length / 1024) + ' KB');
console.log(out.map((c) => c.name).join(', '));
