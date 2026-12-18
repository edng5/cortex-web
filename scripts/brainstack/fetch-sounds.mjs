// Fetches the recordings for Name That Sound from Wikimedia Commons (free licences only), cuts each to
// a few seconds, and writes who made them to sounds.json. Gentle on Wikimedia: one request a second.
//   node scripts/brainstack/fetch-sounds.mjs
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('data/brainstack/sounds');
const LIST = path.resolve('src/lib/server/brainstack/data/sounds.json');
fs.mkdirSync(OUT, { recursive: true });
/** kind: name | what to search for | what the title has to say */
const WANT = {
	animal: `Rooster|rooster crowing|rooster
Cow|cow moo|cow.*moo|moo.*cow|mudchute cow
Sheep|sheep bleating|sheep|bleat
Horse|horse neigh|horse|neigh|whinn
Pig|pig grunt|pig
Dog|dog barking|dog|bark
Cat|cat meow|cat.*meow|meow
Lion|lion roar|lion
Wolf|wolf howl|wol(f|ves)
Elephant|elephant trumpeting|elephant
Frog|frog croaking|frog
Owl|tawny owl call|owl
Crow|crow cawing corvus|crow|corvus
Duck|duck quacking mallard|duck|mallard|anas
Goose|goose honking|goose|geese|anser
Turkey|turkey gobble|turkey.*gob|gobbl|meleagris
Seagull|herring gull call|gull|larus
Cuckoo|common cuckoo song|cuckoo|cuculus
Woodpecker|woodpecker drumming|woodpecker|dendrocopos
Cricket|cricket chirping insect|cricket|gryllus
Donkey|donkey braying|donkey|bray
Goat|goat bleating|goat
Humpback whale|humpback whale song|humpback
Sea lion|sea lion barking|sea lion|zalophus
Peacock|peacock call pavo cristatus|peacock|peafowl|pavo
Loon|common loon call|loon|gavia
Kookaburra|kookaburra laugh|kookaburra|dacelo
Nightingale|nightingale song luscinia|nightingale|luscinia
Pigeon|pigeon cooing|pigeon|columba
Rattlesnake|rattlesnake rattle|rattlesnake|crotalus
Mosquito|mosquito buzzing|mosquito|aedes
Bee|bee buzzing|bee`,
	thing: `Steam train|steam locomotive whistle|whistle|steam|parovoz
Old telephone|telephone ringing bell|telephone|phone
Church bells|church bells ringing|church|bell|glocke
Typewriter|typewriter typing|typewriter
Thunder|thunder storm|thunder
Rain|rain falling sound|rain
Ticking clock|clock ticking|clock|tick
Alarm clock|alarm clock ringing|alarm
Car horn|car horn|horn
Ambulance siren|ambulance siren|ambulance|siren
Helicopter|helicopter flying sound|helicopter
Motorcycle|motorcycle engine sound|motorcycle|motorbike
Chainsaw|chainsaw|chainsaw|chain saw
Vacuum cleaner|vacuum cleaner sound|vacuum
Dial-up modem|dial up modem|modem|dial
Fireworks|fireworks sound|firework
Camera shutter|camera shutter sound|shutter|camera
Applause|applause clapping|applause|clap
Ocean waves|ocean waves sea sound|wave|ocean|sea
Heartbeat|heartbeat heart sound|heart
Doorbell|doorbell|doorbell|door bell
Electric drill|electric drill sound|drill
Hammer|hammering nail sound|hammer
Toilet flush|toilet flushing|toilet|flush
Sneeze|sneeze|sneez
Snoring|snoring|snor
Campfire|campfire crackling fire sound|fire
Sewing machine|sewing machine|sewing
Ship's horn|ship horn foghorn|ship|foghorn
Jet plane|jet aircraft take off sound|jet|aircraft|plane|airplane
Lawn mower|lawn mower sound|mower
Coffee machine|coffee machine espresso sound|coffee|espresso`,
	instrument: `Violin|violin playing|violin
Cello|cello solo|cello
Trumpet|trumpet solo|trumpet
Trombone|trombone playing|trombone
Flute|flute solo|flute
Clarinet|clarinet solo|clarinet
Oboe|oboe solo|oboe
Saxophone|saxophone solo|sax
Harp|harp playing|harp
Banjo|banjo tune|banjo
Guitar|acoustic guitar playing|guitar
Accordion|accordion playing|accordion
Bagpipes|bagpipes playing|bagpipe
Harmonica|harmonica playing|harmonica
Didgeridoo|didgeridoo|didg
Sitar|sitar playing|sitar
Xylophone|xylophone|xylophone
Church organ|pipe organ playing|organ
Harpsichord|harpsichord|harpsichord|cembalo
Snare drum|snare drum roll|snare|drum roll
Theremin|theremin|theremin
Piano|piano solo short|piano
Ukulele|ukulele|ukulele
Steel drum|steelpan steel drum|steel
French horn|french horn|french horn|horn
Tuba|tuba playing|tuba
Kalimba|kalimba mbira|kalimba|mbira
Kazoo|kazoo|kazoo
Gong|gong sound|gong
Castanets|castanets|castanet
Music box|music box|music box|musical box`
};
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
/** An answer from Commons' API. (When it's busy it says so with a normal-looking reply.) */
async function ask(q) {
	for (let i = 0; i < 8; i++) {
		const d = await (await polite('https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ format: 'json', formatversion: '2', action: 'query', ...q })))?.json().catch(() => null);
		if (d && !d.error) return d;
		await wait(7000 * (i + 1));
	}
	return null;
}
const strip = (h) => (h ?? '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;/g, '’').replace(/\s+/g, ' ').trim();
const free = (l) => /^(public domain|pd|cc0|cc[- ]by(-sa)?[- ][\d.]+)/i.test(l ?? '');

/** Keep whole MP3 frames up to `secs`, starting with the first (a cut MP3 plays like any other). */
function cut(buf, secs) {
	let p = 0;
	if (buf.toString('latin1', 0, 3) === 'ID3') p = 10 + ((buf[6] << 21) | (buf[7] << 14) | (buf[8] << 7) | buf[9]);
	const RATE1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], RATE2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
	const out = [];
	let t = 0;
	while (p + 4 < buf.length && t < secs) {
		if (buf[p] !== 0xff || (buf[p + 1] & 0xe0) !== 0xe0) { p++; continue; }
		const v1 = ((buf[p + 1] >> 3) & 3) === 3, br = (v1 ? RATE1 : RATE2)[buf[p + 2] >> 4], half = ((buf[p + 1] >> 3) & 3) === 0;
		const sr = [44100, 48000, 32000][(buf[p + 2] >> 2) & 3] / (v1 ? 1 : half ? 4 : 2), n = v1 ? 1152 : 576;
		const len = Math.floor(((n / 8) * br * 1000) / sr) + ((buf[p + 2] >> 1) & 1);
		if (!br || !sr || !len) { p++; continue; }
		const frame = buf.subarray(p, p + len);
		// (The first frame may only describe the whole file's length, which is no longer true.)
		if (!(out.length === 0 && /Xing|Info/.test(frame.toString('latin1')))) { out.push(frame); t += n / sr; }
		p += len;
	}
	return { data: Buffer.concat(out), secs: Math.round(t * 10) / 10 };
}

/** Ones the search doesn't find by itself: kind, name, the file on Commons. */
const EXACT = `animal|Rooster|Rooster crowing.ogg
animal|Horse|Wiehern.ogg
animal|Owl|Tawny owl calling at night in Tuntorp, Brastad, Sweden.ogg
animal|Crow|Corvus corone - Carrion Crow XC491193.mp3
animal|Turkey|Meleagris gallopavo - Wild Turkey XC134155.ogg
animal|Seagull|Herring Gull (Larus argentatus) (W1CDR0001420 BD12).ogg
animal|Cuckoo|Common Cuckoo (Cuculus canorus) (W1CDR0001463 BD1).ogg
animal|Cricket|Acheta-domesticus-Stridulation.ogg
animal|Nightingale|Nightingale (Luscinia megarhynchos).ogg
animal|Dove|Dove cooing.ogg
thing|Telephone|Model 500 Telephone British ring.ogg
thing|Rain|Falling Rain SFX 1 2016-11-19.oga
thing|Foghorn|Fog signal Bremerhaven.ogg
thing|Steam engine|Parovoz sound.ogg
instrument|Sitar|Sitar sample yaman.ogg
instrument|Castanets|Castañuelas.ogg
instrument|Harpsichord|Froberger Tombeau de Monsieur de Blancheroche.ogg
instrument|Church organ|Mendelssohn organ sonata D minor op. 65 no. 6 Wolfram Syré.mp3`;
/** Looked up and left out: not what they say, or too faint to tell. */
const NOT = ['Pig', 'Snoring', 'Vacuum cleaner', 'Electric drill', 'Typewriter', 'Guitar', 'Steam train', 'Old telephone', 'Pigeon', "Ship's horn"];
const had = fs.existsSync(LIST) ? JSON.parse(fs.readFileSync(LIST, 'utf8')) : [];
/** Fetch it, cut it, and note who made it. */
async function keep(kind, name, best, all = []) {
	const mp3 = best?.v.derivatives?.find((d) => /mpeg/.test(d.type))?.src;
	if (!mp3) { console.log('NONE', name, all.slice(0, 4).map(({ p }) => p.title).join(' / ')); return; }
	const file = await polite(mp3);
	await wait(1100);
	if (!file) { console.log('FAILED', name); return; }
	const c = cut(Buffer.from(await file.arrayBuffer()), 7);
	if (c.secs < 0.8) { console.log('TOO SHORT', name, c.secs); return; }
	const id = 's' + crypto.createHash('sha256').update(`${name}${crypto.randomUUID()}`).digest('hex').slice(0, 10);
	fs.writeFileSync(path.join(OUT, `${id}.mp3`), c.data);
	had.push({ id, kind, name, secs: c.secs, by: strip(best.v.extmetadata?.Artist?.value).slice(0, 70), lic: best.v.extmetadata.LicenseShortName.value, page: best.v.descriptionurl, title: best.p.title });
	fs.writeFileSync(LIST, JSON.stringify(had, null, '\t'));
	console.log('ok', kind, name, '<-', best.p.title, best.v.duration.toFixed(1), 's', Math.round(c.data.length / 1024), 'KB');
}
for (const line of EXACT.split('\n')) {
	const [kind, name, file] = line.split('|');
	if (had.some((x) => x.name === name)) continue;
	const r = await ask({ titles: `File:${file}`, redirects: '1', prop: 'videoinfo', viprop: 'size|url|extmetadata|derivatives', viextmetadatafilter: 'LicenseShortName|Artist' });
	await wait(1500);
	const p = r?.query?.pages?.[0], v = p?.videoinfo?.[0];
	if (!v || !free(v.extmetadata?.LicenseShortName?.value)) { console.log('NOT FREE OR NOT THERE', name, v?.extmetadata?.LicenseShortName?.value); continue; }
	await keep(kind, name, { p, v });
}
if (!process.argv.includes('--exact')) for (const [kind, lines] of Object.entries(WANT)) for (const line of lines.split('\n')) {
	const [name, query, ...says] = line.split('|');
	if (had.some((x) => x.name === name) || NOT.includes(name) || EXACT.includes(`|${name}|`)) continue;
	const title = new RegExp(says.join('|'), 'i');
	const r = await ask({ generator: 'search', gsrsearch: `${query} filetype:audio`, gsrnamespace: '6', gsrlimit: '15', prop: 'videoinfo', viprop: 'size|url|extmetadata|derivatives', viextmetadatafilter: 'LicenseShortName|Artist' });
	await wait(1500);
	const all = (r?.query?.pages ?? []).sort((a, b) => a.index - b.index).map((p) => ({ p, v: p.videoinfo?.[0] }));
	const ok = all.filter(({ p, v }) => v && title.test(p.title) && free(v.extmetadata?.LicenseShortName?.value) && v.duration >= 1 && v.duration <= 90 && !/\.midi?$|pronunciation|pronounc|jew.?s harp|ISRC|^File:(En|De|Fr|Nl|Pl|Es|It|Sv|LL)-|word|anthem|interview|spoken/i.test(p.title));
	// The shorter ones start with the sound itself.
	const best = ok.find(({ v }) => v.duration <= 12) ?? ok.find(({ v }) => v.duration <= 30) ?? ok[0];
	await keep(kind, name, best, all);
}
console.log('DONE', had.length);
