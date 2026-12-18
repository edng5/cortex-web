// The Places pictures, chosen by eye from fetch-places.mjs's candidates: resized, stripped of any
// location data, and saved under names that give nothing away. Credits go in pics.json.
//   npm i --no-save sharp && node scripts/brainstack/pick-places.mjs <the folder fetch-places.mjs filled>
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const dir = process.argv[2], OUT = 'data/brainstack/pics';
const PICK = {
	snapshot: 'amsterdam-netherlands~3 angkor-wat-cambodia~0 bagan-myanmar~3 banff-canada~1 bergen-norway~0 cape-town-south-africa~1 cappadocia-turkey~2 cinque-terre-italy~0 dubrovnik-croatia~3 giant-s-causeway-northern-ireland~0 great-wall-at-mutianyu-china~1 ha-long-bay-vietnam~0 hallstatt-austria~2 havana-cuba~0 jaipur-india~3 kyoto-japan~0 lhasa-tibet~0 machu-picchu-peru~2 marrakesh-morocco~0 meteora-greece~0 moai-at-ahu-tongariki-easter-island~0 mont-saint-michel-france~1 monument-valley-usa~0 nyhavn-copenhagen~2 petra-jordan~1 prague-czechia~0 reykjavik-iceland~2 rio-de-janeiro-brazil~0 salar-de-uyuni-bolivia~0 santorini-greece~0 sigiriya-sri-lanka~0 skellig-michael-ireland~0 torres-del-paine-chile~1 uluru-australia~0 venice-italy~1 wadi-rum-jordan~0 baobab-avenue-madagascar~0 bruges-belgium~2 cartagena-colombia~0 chefchaouen-morocco~0 djenne-mali~1 guilin-china~1 lalibela-ethiopia~0 milford-sound-new-zealand~1 neuschwanstein-germany~2 pamukkale-turkey~2 paro-taktsang-bhutan~0 plitvice-lakes-croatia~1 porto-portugal~0 samarkand-uzbekistan~2 san-francisco-usa~2 singapore~2 sossusvlei-namibia~1 svalbard-norway~3 tallinn-estonia~0 timbuktu-mali~0 ushuaia-argentina~2 zhangjiajie-china~2',
	above: 'amsterdam-and-the-afsluitdijk-netherlands~0 aral-sea~0 barringer-crater-usa~0 bosphorus-istanbul~0 cape-cod-usa~0 ganges-delta-bangladesh~1 grand-canyon-usa~0 great-barrier-reef-australia~0 great-salt-lake-usa~1 hawaii-usa~2 lake-nasser-egypt~1 lake-chad~0 manhattan-new-york~0 manicouagan-crater-canada~2 mississippi-delta-usa~1 mount-etna-italy~0 mount-fuji-japan~2 richat-structure-mauritania~2 rio-de-la-plata~1 san-francisco-bay-usa~0 solar-salt-ponds-lake-eyre-australia~0 suez-canal-egypt~0 the-dead-sea~2 the-lena-delta-russia~1 the-nile-delta-egypt~1 the-palm-jumeirah-dubai~0 tokyo-bay-japan~1 uluru-australia~0 venice-lagoon-italy~0 mount-st-helens-usa~2 maldives~1'
};
const NAME = { 'amsterdam-and-the-afsluitdijk-netherlands': 'The IJsselmeer, Netherlands', 'solar-salt-ponds-lake-eyre-australia': 'Lake Eyre, Australia', 'lhasa-tibet': 'Potala Palace, Lhasa', 'moai-at-ahu-tongariki-easter-island': 'Easter Island, Chile', 'guilin-china': 'Yangshuo, China' };
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const out = [];
for (const [kind, list] of Object.entries(PICK)) {
	const credits = JSON.parse(fs.readFileSync(path.join(dir, `${kind}.json`), 'utf8'));
	for (const p of list.split(' ')) {
		const [slug, n] = p.split('~'), c = credits[slug], pic = c?.c?.[+n], file = path.join(dir, kind, `${p}.jpg`);
		if (!pic || !fs.existsSync(file)) {
			console.log('missing', kind, p);
			continue;
		}
		const id = crypto.randomBytes(6).toString('hex');
		// (sharp drops the camera's notes, GPS included, unless told to keep them.)
		await sharp(file).resize({ width: 960, height: 800, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80, mozjpeg: true }).toFile(path.join(OUT, `${id}.jpg`));
		out.push({ id, kind, name: NAME[slug] ?? c.name, lat: c.lat, lon: c.lon, by: pic.by.replace(/\s*\(talk\).*$/i, '').slice(0, 60), lic: pic.lic, page: pic.page });
	}
}
fs.writeFileSync('src/lib/server/brainstack/data/pics.json', JSON.stringify(out, null, '\t'));
const size = fs.readdirSync(OUT).reduce((a, f) => a + fs.statSync(path.join(OUT, f)).size, 0);
console.log(out.filter((p) => p.kind === 'snapshot').length, 'photos', out.filter((p) => p.kind === 'above').length, 'from above', (size / 1e6).toFixed(1), 'MB');
console.log([...new Set(out.map((p) => p.lic))].join(', '));
console.log(out.slice(0, 4).map((p) => `${p.name}: ${p.by}, ${p.lic}`).join('\n'));
