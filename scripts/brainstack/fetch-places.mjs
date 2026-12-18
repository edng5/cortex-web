// Candidate pictures for Brainstack's Places rounds, from Wikipedia's articles about them (public domain, CC0,
// CC BY or CC BY-SA, credited in the game after the guess). Saves up to 3 small candidates each,
// with their credits, to choose from by eye (see pick-places.mjs).
//   node scripts/brainstack/fetch-places.mjs <folder> snapshot|above|pano
import fs from 'node:fs';
import path from 'node:path';

const [dir, kind] = process.argv.slice(2);
fs.mkdirSync(path.join(dir, kind), { recursive: true });
const LISTS = {
	snapshot: `Moai at Ahu Tongariki, Easter Island|-27.126|-109.277|Ahu Tongariki moai
Santorini, Greece|36.461|25.375|Oia Santorini blue domes
Hallstatt, Austria|47.562|13.649|Hallstatt lake village
Petra, Jordan|30.322|35.451|Petra treasury Al-Khazneh
Machu Picchu, Peru|-13.163|-72.545|Machu Picchu view
Cappadocia, Turkey|38.643|34.829|Cappadocia hot air balloons Göreme
Ha Long Bay, Vietnam|20.910|107.184|Ha Long Bay karst boats
Uluru, Australia|-25.344|131.036|Uluru sunset
Havana, Cuba|23.137|-82.359|Havana street old cars Malecon
Venice, Italy|45.438|12.336|Venice Grand Canal Rialto
Amsterdam, Netherlands|52.370|4.890|Amsterdam canal houses
Kyoto, Japan|34.967|135.773|Fushimi Inari torii gates path
Marrakesh, Morocco|31.626|-7.989|Jemaa el-Fnaa Marrakesh
Cape Town, South Africa|-33.957|18.403|Table Mountain Cape Town city
Reykjavik, Iceland|64.142|-21.927|Reykjavik Hallgrimskirkja colourful roofs
Rio de Janeiro, Brazil|-22.949|-43.157|Rio de Janeiro Sugarloaf Botafogo
Angkor Wat, Cambodia|13.412|103.867|Angkor Wat reflection
Bagan, Myanmar|21.172|94.859|Bagan temples sunrise
Great Wall at Mutianyu, China|40.432|116.565|Great Wall Mutianyu
Giant's Causeway, Northern Ireland|55.241|-6.512|Giant's Causeway columns
Monument Valley, USA|36.983|-110.100|Monument Valley buttes
Salar de Uyuni, Bolivia|-20.134|-67.489|Salar de Uyuni salt flat reflection
Prague, Czechia|50.087|14.411|Charles Bridge Prague
Dubrovnik, Croatia|42.641|18.108|Dubrovnik old town walls
Bergen, Norway|60.397|5.324|Bryggen Bergen wooden houses
Jaipur, India|26.924|75.827|Hawa Mahal Jaipur
Chefchaouen, Morocco|35.169|-5.264|Chefchaouen blue street
Neuschwanstein, Germany|47.558|10.750|Neuschwanstein castle
Meteora, Greece|39.721|21.631|Meteora monastery rock
Banff, Canada|51.322|-116.186|Moraine Lake Banff
Torres del Paine, Chile|-50.943|-73.407|Torres del Paine Cuernos
Milford Sound, New Zealand|-44.641|167.897|Milford Sound Mitre Peak
Baobab Avenue, Madagascar|-20.251|44.419|Avenue of the Baobabs
Wadi Rum, Jordan|29.576|35.420|Wadi Rum desert
Timbuktu, Mali|16.773|-3.007|Sankore mosque Timbuktu
Djenné, Mali|13.905|-4.555|Great Mosque of Djenné
Lalibela, Ethiopia|12.032|39.043|Lalibela church Saint George
Samarkand, Uzbekistan|39.655|66.976|Registan Samarkand
Lhasa, Tibet|29.658|91.117|Potala Palace Lhasa
Paro Taktsang, Bhutan|27.492|89.363|Paro Taktsang monastery
Zhangjiajie, China|29.345|110.440|Zhangjiajie pillars
Cinque Terre, Italy|44.135|9.684|Manarola Cinque Terre
Mont-Saint-Michel, France|48.636|-1.511|Mont Saint-Michel
Skellig Michael, Ireland|51.771|-10.540|Skellig Michael monastery steps
Bruges, Belgium|51.208|3.227|Bruges canal Rozenhoedkaai
Porto, Portugal|41.141|-8.611|Porto Ribeira Dom Luis bridge
Tallinn, Estonia|59.437|24.745|Tallinn old town towers
Cartagena, Colombia|10.424|-75.551|Cartagena Colombia old town balconies
San Francisco, USA|37.776|-122.433|Painted Ladies San Francisco
Singapore|1.284|103.861|Marina Bay Sands Singapore
Nyhavn, Copenhagen|55.680|12.591|Nyhavn Copenhagen
Guilin, China|24.778|110.497|Li River Yangshuo karst
Ushuaia, Argentina|-54.807|-68.304|Ushuaia harbour mountains
Svalbard, Norway|78.223|15.647|Longyearbyen colourful houses
Sossusvlei, Namibia|-24.760|15.293|Deadvlei Namibia trees
Plitvice Lakes, Croatia|44.865|15.582|Plitvice Lakes boardwalk
Pamukkale, Turkey|37.924|29.123|Pamukkale terraces
Sigiriya, Sri Lanka|7.957|80.760|Sigiriya rock`,
	above: `The Nile Delta, Egypt|31.0|31.0|Nile Delta satellite image
The Palm Jumeirah, Dubai|25.117|55.133|Palm Jumeirah from space ISS
Richat Structure, Mauritania|21.124|-11.397|Richat Structure satellite
Lake Nasser, Egypt|22.9|32.3|Lake Nasser satellite
Manicouagan Crater, Canada|51.38|-68.7|Manicouagan Reservoir from space
Venice lagoon, Italy|45.42|12.33|Venice lagoon from space
Uluru, Australia|-25.344|131.036|Uluru satellite image ASTER
Mount Fuji, Japan|35.361|138.727|Mount Fuji from space
Mount Etna, Italy|37.751|14.993|Mount Etna satellite
Grand Canyon, USA|36.1|-112.1|Grand Canyon from space
Strait of Gibraltar|35.97|-5.5|Strait of Gibraltar satellite
Bosphorus, Istanbul|41.05|29.03|Istanbul Bosphorus from space
Ganges Delta, Bangladesh|22.0|89.5|Ganges Delta satellite
The Lena Delta, Russia|72.5|126.7|Lena Delta satellite
Betsiboka Estuary, Madagascar|-15.8|46.3|Betsiboka estuary satellite
Lake Baikal, Russia|53.5|108.2|Lake Baikal satellite
The Dead Sea|31.5|35.5|Dead Sea satellite image
Manhattan, New York|40.78|-73.97|Manhattan from space ISS
San Francisco Bay, USA|37.75|-122.35|San Francisco Bay satellite
Great Barrier Reef, Australia|-18.3|147.7|Great Barrier Reef satellite MISR
Galápagos, Ecuador|-0.6|-91.1|Galapagos islands satellite
Hawaii, USA|19.6|-155.5|Hawaii Big Island satellite
Sicily, Italy|37.6|14.0|Sicily satellite NASA
Kamchatka, Russia|56.0|160.0|Kamchatka volcano from space
Mississippi Delta, USA|29.2|-89.3|Mississippi River Delta satellite
Aral Sea|45.0|59.5|Aral Sea satellite
Lake Chad|13.2|14.1|Lake Chad satellite
Okavango Delta, Botswana|-19.3|22.8|Okavango Delta satellite
Tokyo Bay, Japan|35.5|139.8|Tokyo Bay satellite
Panama Canal|9.15|-79.8|Panama Canal satellite
Suez Canal, Egypt|30.4|32.35|Suez Canal satellite
Iceland|64.9|-18.6|Iceland satellite image MODIS
Great Salt Lake, USA|41.1|-112.5|Great Salt Lake satellite
Kilimanjaro, Tanzania|-3.07|37.35|Kilimanjaro from space
Barringer Crater, USA|35.027|-111.022|Barringer Crater from space
Namib Sand Sea, Namibia|-24.7|15.4|Namib desert dunes satellite
Amsterdam and the Afsluitdijk, Netherlands|52.6|5.2|Netherlands IJsselmeer satellite
Lake Titicaca|-15.8|-69.4|Lake Titicaca satellite
Maldives|4.2|73.4|Maldives atoll satellite
Mount St. Helens, USA|46.191|-122.195|Mount St. Helens satellite
Bahamas|24.3|-76.5|Bahamas Tongue of the Ocean satellite
Cape Cod, USA|41.7|-70.1|Cape Cod from space
Solar salt ponds, Lake Eyre, Australia|-28.5|137.3|Lake Eyre satellite
Rio de la Plata|-35.0|-57.0|Rio de la Plata satellite`
};
const get = async (u) => {
	for (let i = 0; i < 5; i++) {
		const r = await fetch(u, { headers: { 'user-agent': 'daily-puzzle-data/1.0' } });
		if (r.ok) {
			const d = await r.json();
			if (!d.error) return d;
		} else if (r.status === 404) return {};
		await new Promise((f) => setTimeout(f, 6000 * (i + 1)));
	}
	return {};
};
const api = (q) => get('https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ format: 'json', action: 'query', ...q }));
/** The articles whose pictures show each place (their names, where they differ from the list's). */
const ARTICLE = {
	'petra-jordan': 'Al-Khazneh', 'cappadocia-turkey': 'Göreme', 'venice-italy': 'Grand Canal (Venice)|Rialto Bridge', 'amsterdam-netherlands': 'Canals of Amsterdam|Amsterdam', 'kyoto-japan': 'Fushimi Inari-taisha', 'marrakesh-morocco': 'Jemaa el-Fnaa', 'cape-town-south-africa': 'Table Mountain', 'reykjavik-iceland': 'Hallgrímskirkja|Reykjavík', 'salar-de-uyuni-bolivia': 'Salar de Uyuni', 'dubrovnik-croatia': 'Walls of Dubrovnik|Dubrovnik', 'bergen-norway': 'Bryggen', 'jaipur-india': 'Hawa Mahal', 'baobab-avenue-madagascar': 'Avenue of the Baobabs', 'timbuktu-mali': 'Sankoré Madrasah|Djinguereber Mosque', 'djenne-mali': 'Great Mosque of Djenné', 'lalibela-ethiopia': 'Church of Saint George, Lalibela', 'samarkand-uzbekistan': 'Registan', 'zhangjiajie-china': 'Zhangjiajie National Forest Park|Wulingyuan', 'porto-portugal': 'Dom Luís I Bridge|Porto', 'tallinn-estonia': 'Tallinn Old Town|Walls of Tallinn', 'cartagena-colombia': 'Cartagena, Colombia', 'san-francisco-usa': 'Painted ladies|Alamo Square, San Francisco', singapore: 'Marina Bay Sands', 'guilin-china': 'Yangshuo County|Li River (Guangxi)', 'svalbard-norway': 'Longyearbyen', 'sossusvlei-namibia': 'Deadvlei|Sossusvlei', 'plitvice-lakes-croatia': 'Plitvice Lakes National Park', 'paro-taktsang-bhutan': 'Paro Taktsang', 'giant-s-causeway-northern-ireland': "Giant's Causeway", 'neuschwanstein-germany': 'Neuschwanstein Castle', 'milford-sound-new-zealand': 'Milford Sound',
	'the-nile-delta-egypt': 'Nile Delta', 'the-palm-jumeirah-dubai': 'Palm Jumeirah', 'venice-lagoon-italy': 'Venetian Lagoon', 'bosphorus-istanbul': 'Bosporus', 'the-lena-delta-russia': 'Lena River|Lena Delta Wildlife Reserve', 'betsiboka-estuary-madagascar': 'Betsiboka River', 'the-dead-sea': 'Dead Sea', 'manhattan-new-york': 'Manhattan|Geography of New York City', 'san-francisco-bay-usa': 'San Francisco Bay', 'galapagos-ecuador': 'Galápagos Islands|Isabela Island (Galápagos)', 'hawaii-usa': 'Hawaii (island)|Hawaiian Islands', 'mississippi-delta-usa': 'Mississippi River Delta', 'okavango-delta-botswana': 'Okavango Delta', 'kilimanjaro-tanzania': 'Mount Kilimanjaro', 'namib-sand-sea-namibia': 'Namib Sand Sea|Namib', 'cape-cod-usa': 'Cape Cod', 'solar-salt-ponds-lake-eyre-australia': 'Lake Eyre', 'rio-de-la-plata': 'Río de la Plata', bahamas: 'The Bahamas|Tongue of the Ocean', 'sicily-italy': 'Sicily', 'great-barrier-reef-australia': 'Great Barrier Reef|Whitsunday Islands', 'mount-etna-italy': 'Mount Etna', 'grand-canyon-usa': 'Grand Canyon'
};
/** Every picture on a place's article (search is often too busy; articles aren't). */
const onArticle = async (title, above) => {
	const d = await get('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ format: 'json', action: 'query', titles: title, redirects: '1', generator: 'images', gimlimit: '60', prop: 'imageinfo', iiprop: 'url|extmetadata|size|mime', iiurlwidth: '960' }));
	const WANT = /satellit|from space|iss0|ISS-|NASA|STS|landsat|sentinel|MODIS|aster|orbit|aerial|WorldWind|copernicus/i, NOT = /map|flag|logo|locat|diagram|coat|icon|plan|chart|seal|relief|svg|topo/i;
	return Object.values(d.query?.pages ?? {})
		.filter((p) => p.imageinfo?.[0] && !NOT.test(p.title) && (!above || WANT.test(p.title) || WANT.test(p.imageinfo[0].extmetadata?.ImageDescription?.value ?? '')))
		.map((p, i) => ({ ...p, index: i }));
};
const strip = (h) => (h ?? '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const free = (l) => /^(public domain|pd|cc0|cc[- ]by(-sa)?[- ][\d.]+)/i.test(l ?? '');
const credits = fs.existsSync(path.join(dir, `${kind}.json`)) ? JSON.parse(fs.readFileSync(path.join(dir, `${kind}.json`), 'utf8')) : {};
for (const line of LISTS[kind].split('\n')) {
	const [name, lat, lon, query] = line.split('|');
	const id = name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
	if (credits[id]?.c?.length) continue;
	const pages = [];
	for (const title of (ARTICLE[id] ?? name.split(',')[0].replace(/^The /, '')).split('|')) {
		pages.push(...(await onArticle(title, kind === 'above')));
		if (pages.length >= 8) break;
	}
	const c = [];
	for (const p of pages) {
		const ii = p.imageinfo?.[0];
		const m = ii?.extmetadata ?? {};
		const lic = m.LicenseShortName?.value;
		const ratio = ii ? ii.width / ii.height : 0;
		if (!ii || !free(lic) || ii.width < 1000 || ratio > 2.2 || ratio < (kind === 'above' ? 0.85 : 1.15) || !/jpeg|png/.test(ii.mime) || !ii.thumburl) continue;
		const img = await fetch(ii.thumburl, { headers: { 'user-agent': 'daily-puzzle-data/1.0' } });
		if (!img.ok) continue;
		fs.writeFileSync(path.join(dir, kind, `${id}~${c.length}.jpg`), Buffer.from(await img.arrayBuffer()));
		c.push({ title: p.title, by: strip(m.Artist?.value).slice(0, 80), lic, page: ii.descriptionurl });
		await new Promise((f) => setTimeout(f, 900));
		if (c.length >= 4) break;
	}
	credits[id] = { name, lat: +lat, lon: +lon, c };
	fs.writeFileSync(path.join(dir, `${kind}.json`), JSON.stringify(credits, null, 1));
	if (!c.length) console.log('none for', name);
	await new Promise((f) => setTimeout(f, 900));
}
console.log('DONE', kind, Object.keys(credits).length);
