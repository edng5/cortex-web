// Photos for Brainstack's Captcha round: Wikimedia Commons' own "quality images" of everyday things
// (public domain, CC0, CC BY or CC BY-SA, credited in the game afterwards). Candidates first, with a
// sheet of each kind to look over, then the chosen ones.
//   node scripts/brainstack/fetch-captcha.mjs find <folder>
//   node scripts/brainstack/fetch-captcha.mjs keep <folder> <picks.json>     {"bus": [0, 3, …], …}
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const [mode, dir, picks] = process.argv.slice(2);
const KINDS = {
	'traffic light': 'traffic light', bus: 'bus', bicycle: 'bicycle', 'fire hydrant': 'hydrant', motorcycle: 'motorcycle', boat: 'boat', bridge: 'bridge', stairs: 'stairs',
	'palm tree': 'palm', crossing: 'zebra crossing', tractor: 'tractor', train: 'train', cat: 'cat', dog: 'dog', duck: 'duck', balloon: 'hot air balloon', lighthouse: 'lighthouse', windmill: 'windmill'
};
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function get(u, kind = 'json') {
	for (let i = 0; i < 7; i++) {
		const r = await fetch(u, { headers: { 'user-agent': 'daily-puzzle-data/1.0' } }).catch(() => null);
		if (r?.ok) {
			const d = kind === 'json' ? await r.json() : Buffer.from(await r.arrayBuffer());
			if (kind !== 'json' || !d.error) return d;
		}
		await wait(3000 * (i + 1));
	}
	return null;
}
const strip = (s) => String(s ?? '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const file = (k) => path.join(dir, `${k.replace(/ /g, '-')}.json`);

if (mode === 'find') {
	fs.mkdirSync(dir, { recursive: true });
	for (const [kind, word] of Object.entries(KINDS)) {
		if (fs.existsSync(file(kind))) continue;
		const found = [];
		// Vetted ones first; plain ones to make up the number.
		for (const more of [' haswbstatement:P6731=Q63348069', '']) {
			if (found.length >= 24) break;
			const q = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', generator: 'search', gsrnamespace: '6', gsrlimit: '50', gsrsearch: `intitle:"${word}" filetype:bitmap${more}`, prop: 'imageinfo', iiprop: 'url|extmetadata|size', iiurlwidth: '500' });
			for (const p of ((await get('https://commons.wikimedia.org/w/api.php?' + q))?.query?.pages ?? []).sort((a, b) => a.index - b.index)) {
				const i = p.imageinfo?.[0], m = i?.extmetadata ?? {}, lic = strip(m.LicenseShortName?.value);
				if (!i?.thumburl || !/^(CC0|CC BY(-SA)? [\d.]+|Public domain)/i.test(lic) || i.width < 500 || found.some((f) => f.page === i.descriptionurl)) continue;
				found.push({ url: i.thumburl, page: i.descriptionurl, by: strip(m.Artist?.value).replace(/^This Photo was taken by (.+?) ?\. Feel free.*/, '$1').replace(/\s*\(\s*https?:.*/, '').slice(0, 60) || 'Unknown', lic });
			}
			await wait(1200);
		}
		const got = [];
		for (const f of found.slice(0, 30)) {
			const raw = await get(f.url, 'bytes');
			if (!raw) continue;
			const jpg = await sharp(raw).resize(300, 300, { fit: 'cover', position: 'attention' }).jpeg({ quality: 82 }).toBuffer().catch(() => null);
			if (jpg) got.push({ ...f, jpg });
			await wait(350);
		}
		fs.writeFileSync(file(kind), JSON.stringify(got.map(({ jpg, ...f }) => ({ ...f, jpg: jpg.toString('base64') }))));
		const W = 190, cols = 6, label = (n) => Buffer.from(`<svg width="44" height="30"><rect width="44" height="30" fill="#000"/><text x="22" y="22" font-size="20" font-family="Arial" font-weight="bold" fill="#ff0" text-anchor="middle">${n}</text></svg>`);
		const parts = [];
		for (const [n, g] of got.entries()) parts.push({ input: await sharp(g.jpg).resize(W, W).toBuffer(), left: (n % cols) * W, top: Math.floor(n / cols) * W }, { input: label(n), left: (n % cols) * W, top: Math.floor(n / cols) * W });
		await sharp({ create: { width: cols * W, height: Math.max(1, Math.ceil(got.length / cols)) * W, channels: 3, background: '#222' } }).composite(parts).jpeg({ quality: 80 }).toFile(path.join(dir, `${kind.replace(/ /g, '-')}.jpg`));
		console.log(kind, got.length);
	}
} else {
	// Names that say nothing about what's in them.
	const chosen = JSON.parse(fs.readFileSync(picks, 'utf8')), out = [];
	for (const [kind, list] of Object.entries(chosen)) {
		const all = JSON.parse(fs.readFileSync(file(kind), 'utf8'));
		for (const n of list) {
			const { jpg, url: _, ...f } = all[n], id = crypto.createHash('sha256').update(`captcha:${f.page}`).digest('hex').slice(0, 12);
			fs.writeFileSync(`data/brainstack/pics/${id}.jpg`, await sharp(Buffer.from(jpg, 'base64')).resize(240, 240).jpeg({ quality: 72 }).toBuffer());
			out.push({ id, kind, ...f });
		}
	}
	fs.writeFileSync('src/lib/server/brainstack/data/captcha.json', JSON.stringify(out, null, '\t') + '\n');
	console.log(out.length, 'kept');
}
