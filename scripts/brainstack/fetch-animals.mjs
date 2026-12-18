// Brainstack's animal silhouettes, from PhyloPic (phylopic.org): only ones in the public domain
// (CC0 or Public Domain Mark), so nothing has to be credited beside the picture (it would give the
// answer away).
//   node scripts/brainstack/fetch-animals.mjs <folder>
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
fs.mkdirSync(dir, { recursive: true });
const A = {
	lion: 'panthera leo', tiger: 'panthera tigris', cheetah: 'acinonyx jubatus', lynx: 'lynx', wolf: 'canis lupus', fox: 'vulpes vulpes', 'polar bear': 'ursus maritimus', 'giant panda': 'ailuropoda melanoleuca', raccoon: 'procyon lotor', otter: 'lutrinae', skunk: 'mephitis mephitis', badger: 'meles meles', walrus: 'odobenus rosmarus', seal: 'phoca vitulina', 'sea lion': 'zalophus californianus', elephant: 'loxodonta africana', rhinoceros: 'diceros bicornis', hippopotamus: 'hippopotamus amphibius', giraffe: 'giraffa camelopardalis', zebra: 'equus quagga', horse: 'equus caballus', donkey: 'equus asinus', camel: 'camelus bactrianus', llama: 'lama glama', cow: 'bos taurus', bison: 'bison bison', sheep: 'ovis aries', goat: 'capra hircus', pig: 'sus scrofa', 'wild boar': 'sus scrofa scrofa', moose: 'alces alces', reindeer: 'rangifer tarandus', deer: 'odocoileus virginianus', tapir: 'tapirus', anteater: 'myrmecophaga tridactyla', sloth: 'bradypus', armadillo: 'dasypus novemcinctus', hedgehog: 'erinaceus europaeus', porcupine: 'hystrix', beaver: 'castor canadensis', squirrel: 'sciurus', rabbit: 'oryctolagus cuniculus', mouse: 'mus musculus', capybara: 'hydrochoerus hydrochaeris', kangaroo: 'macropus', koala: 'phascolarctos cinereus', platypus: 'ornithorhynchus anatinus', echidna: 'tachyglossus aculeatus', gorilla: 'gorilla gorilla', chimpanzee: 'pan troglodytes', orangutan: 'pongo', lemur: 'lemur catta', meerkat: 'suricata suricatta', aardvark: 'orycteropus afer', pangolin: 'manis', bat: 'chiroptera', dolphin: 'tursiops truncatus', orca: 'orcinus orca', 'blue whale': 'balaenoptera musculus', 'sperm whale': 'physeter macrocephalus', narwhal: 'monodon monoceros', manatee: 'trichechus', ostrich: 'struthio camelus', emu: 'dromaius novaehollandiae', kiwi: 'apteryx', penguin: 'spheniscidae', flamingo: 'phoenicopterus', pelican: 'pelecanus', swan: 'cygnus', duck: 'anas platyrhynchos', owl: 'strigiformes', eagle: 'haliaeetus leucocephalus', vulture: 'gyps', peacock: 'pavo cristatus', turkey: 'meleagris gallopavo', rooster: 'gallus gallus', parrot: 'psittaciformes', toucan: 'ramphastos', hummingbird: 'trochilidae', woodpecker: 'picidae', heron: 'ardea', crocodile: 'crocodylus', chameleon: 'chamaeleonidae', gecko: 'gekkota', snake: 'serpentes', cobra: 'naja', turtle: 'testudines', 'sea turtle': 'chelonia mydas', tortoise: 'chelonoidis', frog: 'anura', salamander: 'salamandra', axolotl: 'ambystoma mexicanum', 'great white shark': 'carcharodon carcharias', hammerhead: 'sphyrna', 'manta ray': 'manta', seahorse: 'hippocampus', pufferfish: 'tetraodontidae', swordfish: 'xiphias gladius', clownfish: 'amphiprion', eel: 'anguilla', octopus: 'octopus', squid: 'loligo', jellyfish: 'scyphozoa', starfish: 'asteroidea', crab: 'brachyura', lobster: 'homarus', snail: 'gastropoda', butterfly: 'papilionoidea', dragonfly: 'anisoptera', bee: 'apis mellifera', ant: 'formicidae', ladybird: 'coccinellidae', 'praying mantis': 'mantodea', grasshopper: 'caelifera', scorpion: 'scorpiones', spider: 'araneae', tyrannosaurus: 'tyrannosaurus rex', triceratops: 'triceratops', stegosaurus: 'stegosaurus', velociraptor: 'velociraptor', pteranodon: 'pteranodon', mammoth: 'mammuthus primigenius', dodo: 'raphus cucullatus', dog: 'canis lupus familiaris', cat: 'felis catus'
};
const ok = (u) => /publicdomain\/(zero|mark)/.test(u ?? '');
const api = 'https://api.phylopic.org';
const get = async (u) => {
	for (let i = 0; i < 4; i++) {
		const r = await fetch(u, { headers: { 'user-agent': 'daily-puzzle-data/1.0' } });
		if (r.ok) return r;
		if (r.status === 404 || r.status === 400) return null;
		await new Promise((f) => setTimeout(f, 2000 * (i + 1)));
	}
	return null;
};
const build = (await (await get(`${api}/`)).json()).build;
const missing = [];
for (const [name, latin] of Object.entries(A)) {
	const r = await get(`${api}/images?build=${build}&page=0&embed_items=true&filter_name=${encodeURIComponent(latin)}&filter_license_by=false&filter_license_nc=false&filter_license_sa=false`);
	const items = r ? (await r.json())._embedded?.items ?? [] : [];
	let n = 0;
	for (const it of items.filter((i) => ok(i._links?.license?.href) && i._links?.vectorFile?.href)) {
		if (n >= 3) break;
		const s = await get(it._links.vectorFile.href);
		const t = s ? await s.text() : '';
		if (!t || t.length > 120_000) continue;
		fs.writeFileSync(path.join(dir, `${name.replace(/ /g, '_')}~${n}.svg`), t);
		n++;
	}
	if (!n) missing.push(name);
	await new Promise((f) => setTimeout(f, 120));
}
console.log('DONE', fs.readdirSync(dir).length, 'files; none for:', missing.join(', '));
