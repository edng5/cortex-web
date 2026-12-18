// Fetches the pictures for Logo Quiz from Wikimedia Commons: simple logos kept there as too plain for
// copyright, or under a free licence. (They're still their owners' trademarks: shown only to be named.)
//   node scripts/brainstack/fetch-logos.mjs <folder to look through>
import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve(process.argv[2]);
fs.mkdirSync(dir, { recursive: true });
/** brand | kind | file names to try, then a search */
const WANT = `Apple|tech|Apple logo black.svg
Microsoft|tech|Microsoft logo.svg
Google|tech|Google "G" logo.svg;Google Favicon 2025.svg
Mastercard|money|Mastercard-logo.svg;Mastercard 2019 logo.svg
Target|shop|Target Corporation logo (vector).svg;Target logo.svg
Adidas|sport|Adidas Logo.svg;Original Adidas logo.svg
Nike|sport|Logo NIKE.svg
Under Armour|sport|Under armour logo.svg
Reebok|sport|Reebok logo19.png;Reebok 2019 logo.svg
Audi|car|Audi-Logo 2016.svg
Mercedes-Benz|car|Mercedes-Logo.svg;Mercedes-Benz Star 2022.svg
Mitsubishi|car|Mitsubishi motors new logo.svg;Mitsubishi logo.svg
Volkswagen|car|Volkswagen logo 2019.svg
Toyota|car|Toyota.svg;Toyota carlogo.svg
Honda|car|Honda Logo.svg;Honda.svg
Hyundai|car|Hyundai Motor Company logo.svg
Tesla|car|Tesla T symbol.svg
Renault|car|Renault 2021.svg
Citroën|car|Citroën 2022.svg;Citroen 2016 logo.svg
Opel|car|Opel logo 2023.svg;Opel-Logo 2017.svg
Chevrolet|car|Chevrolet new logo.png;Chevrolet logo.svg
Mazda|car|Mazda logo with emblem.svg
Twitter|app|Logo of Twitter.svg;Twitter-logo.svg
Facebook|app|Facebook f logo (2019).svg;2023 Facebook icon.svg
Instagram|app|Instagram logo 2016.svg;Instagram logo 2022.svg
YouTube|app|YouTube full-color icon (2017).svg
Spotify|app|Spotify logo without text.svg
WhatsApp|app|WhatsApp.svg
LinkedIn|app|LinkedIn icon.svg
Pinterest|app|Pinterest-logo.png;Pinterest Logo.svg
TikTok|app|Tiktok icon.svg;TikTok logo.svg
Reddit|app|Reddit logo.svg
Snapchat|app|Snapchat logo.svg
Skype|app|Skype logo (2019–present).svg
Telegram|app|Telegram logo.svg;Telegram 2019 Logo.svg
Dropbox|app|Dropbox Icon.svg
Slack|app|Slack icon 2019.svg
Airbnb|app|Airbnb Logo Bélo.svg;Airbnb Bélo.svg
Discord|app|Discord icon.svg
Twitch|app|Twitch Glitch Logo Purple.svg
Android|tech|Android robot.svg;Android robot head.svg
Bluetooth|tech|Bluetooth.svg;BluetoothLogo.svg
Firefox|tech|Firefox logo, 2019.svg;Firefox logo, 2017.svg
Chrome|tech|Google Chrome icon (February 2022).svg
Safari|tech|Safari browser logo.svg
Microsoft Edge|tech|Microsoft Edge logo (2019).svg
Windows|tech|Windows logo - 2012.svg;Windows logo - 2021.svg
Linux|tech|Tux.svg
Netflix|screen|Netflix 2015 N logo.svg
NBC|screen|NBC logo.svg;NBC Peacock 1986.svg
Disney Plus|screen|Disney+ logo.svg
McDonald's|food|McDonald's Golden Arches.svg;McDonald's SVG logo.svg
Starbucks|food|Starbucks Coffee Logo.svg
Pepsi|food|Pepsi logo 2014.svg;Pepsi 2023.svg
Burger King|food|Burger King 2020.svg
KFC|food|KFC Logo.svg
Taco Bell|food|Taco Bell 2016.svg
Shell|fuel|Shell logo.svg
BP|fuel|BP Helios logo.svg
Olympic Games|sport|Olympic rings without rims.svg
PlayStation|game|Playstation logo colour.svg;PlayStation logo.svg
Xbox|game|Xbox one logo.svg;Xbox logo (2019).svg
Nintendo Switch|game|Nintendo Switch logo, square.png;Nintendo Switch Logo.svg
Steam|game|Steam icon logo.svg
Atari|game|Atari Official 2012 Logo.svg;Atari logo.svg
Unity|game|Unity 2021.svg
GitHub|tech|GitHub Invertocat Logo.svg;Octicons-mark-github.svg
Chanel|fashion|Chanel logo interlocking cs.svg
Louis Vuitton|fashion|Louis Vuitton LV logo.svg
Versace|fashion|Versace Medusa logo.svg
Lacoste|fashion|Lacoste logo.svg
Bitcoin|money|Bitcoin.svg
PayPal|money|PayPal Logo Icon 2014.svg;PayPal.svg
Visa|money|Visa Inc. logo.svg
Deutsche Bank|money|Deutsche Bank logo without wordmark.svg
HSBC|money|HSBC logo (2018).svg
Amazon|shop|Amazon icon.svg;Amazon logo.svg
IKEA|shop|Ikea logo.svg
Lego|shop|LEGO logo.svg
WWF|charity|WWF logo.svg
Red Cross|charity|Flag of the Red Cross.svg
Gmail|app|Gmail icon (2020).svg
Google Drive|app|Google Drive icon (2020).svg
Google Maps|app|Google Maps icon (2020).svg
Zoom|app|Zoom Communications Logo.svg
Lufthansa|travel|Lufthansa Logo 2018.svg
Qantas|travel|Qantas logo.svg
Uber|travel|Uber logo 2018.svg
Python|tech|Python-logo-notext.svg
Wikipedia|tech|Wikipedia-logo-v2.svg`;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const ua = { headers: { 'user-agent': 'daily-puzzle-data/1.0' } };
async function polite(url) {
	for (let i = 0; i < 6; i++) {
		const r = await fetch(url, ua).catch(() => null);
		if (r?.ok) return r;
		if (r && r.status !== 429 && r.status < 500) return null;
		await wait(8000 * (i + 1));
	}
	return null;
}
const notes = path.join(dir, 'logos.json');
const out = fs.existsSync(notes) ? JSON.parse(fs.readFileSync(notes, 'utf8')) : {};
for (const line of WANT.split('\n')) {
	const [brand, kind, files] = line.split('|');
	if (out[brand]?.c.length) continue;
	const c = [];
	const ask = async (q) => ((await (await polite('https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ format: 'json', formatversion: '2', action: 'query', redirects: '1', prop: 'imageinfo', iiprop: 'url|extmetadata|size|mime', iiurlwidth: '500', iiextmetadatafilter: 'LicenseShortName', ...q })))?.json())?.query?.pages ?? []).filter((p) => p.imageinfo?.[0]?.thumburl).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
	let pages = await ask({ titles: files.split(';').map((f) => `File:${f}`).join('|') });
	await wait(1000);
	if (!pages.length) {
		pages = (await ask({ generator: 'search', gsrsearch: `intitle:"${brand}" logo filetype:drawing`, gsrnamespace: '6', gsrlimit: '4' })).slice(0, 3);
		await wait(1000);
	}
	for (const p of pages) {
		const ii = p.imageinfo[0], img = await polite(ii.thumburl);
		await wait(900);
		if (!img) continue;
		const f = `${brand.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-')}~${c.length}.png`;
		fs.writeFileSync(path.join(dir, f), Buffer.from(await img.arrayBuffer()));
		c.push({ f, title: p.title, lic: ii.extmetadata?.LicenseShortName?.value ?? '?', page: ii.descriptionurl });
	}
	out[brand] = { kind, c };
	fs.writeFileSync(notes, JSON.stringify(out, null, 1));
	console.log(brand, '<-', c.map((x) => `${x.title} (${x.lic})`).join(' / ') || 'NONE');
}
console.log('DONE', Object.keys(out).length);
