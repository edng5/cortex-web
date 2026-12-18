// Brainstack's Silhouette pictures: the animals picked by eye from PhyloPic (public domain), and
// objects from game-icons.net (CC BY 3.0, credited in the game's "About").
//   npx tsx scripts/brainstack/build-silhouettes.ts <animal svgs> <icons.json of @iconify-json/game-icons>
import fs from 'node:fs';
import path from 'node:path';
import { OBJECTS, SILHOUETTES } from '../../src/lib/server/brainstack/data/places';

const PICK = 'aardvark~1 anteater~0 ant~0 armadillo~1 axolotl~0 badger~2 bat~1 beaver~0 bee~0 bison~1 butterfly~0 camel~0 capybara~0 cat~0 chameleon~1 cheetah~0 chimpanzee~0 crab~1 crocodile~0 deer~2 dodo~1 dog~2 dolphin~1 donkey~0 dragonfly~1 duck~1 echidna~1 elephant~1 emu~1 flamingo~0 fox~2 frog~0 gecko~2 giant_panda~1 gorilla~1 great_white_shark~1 hammerhead~1 hippopotamus~1 horse~0 hummingbird~0 kangaroo~2 kiwi~0 koala~2 lemur~0 lion~0 llama~0 lobster~0 lynx~1 mammoth~1 manatee~1 manta_ray~0 meerkat~2 moose~1 mouse~2 narwhal~0 octopus~1 orangutan~2 orca~0 ostrich~0 otter~2 pangolin~0 parrot~1 pelican~0 penguin~0 pig~2 platypus~0 polar_bear~1 porcupine~0 rabbit~0 raccoon~2 reindeer~1 rhinoceros~0 rooster~0 salamander~2 scorpion~1 sea_turtle~0 seahorse~0 sheep~1 skunk~2 sloth~2 snake~0 sperm_whale~0 spider~0 squid~1 squirrel~1 starfish~1 tortoise~0 toucan~0 triceratops~1 tyrannosaurus~1 velociraptor~0 vulture~0 walrus~1 wolf~1 zebra~0'.split(' ');
const RENAME: Record<string, [string, string]> = { pig: ['wild boar', 'boar=100, pig=70, hog=85, warthog=60'], elephant: ['african elephant', 'elephant=100, asian elephant=85, mammoth=50'], great_white_shark: ['great white shark', 'shark=80, great white=100'] };
const [dir, icons] = process.argv.slice(2);
const out: unknown[] = [];
for (const f of PICK) {
	const id = f.split('~')[0];
	const svg = fs.readFileSync(path.join(dir, `${f}.svg`), 'utf8');
	const vb = svg.match(/viewBox="([^"]+)"/)?.[1].split(/[ ,]+/).map(Number);
	if (!vb) {
		console.log('no viewBox', f);
		continue;
	}
	const inner = svg
		.replace(/<\?xml[^>]*>|<!DOCTYPE[^>]*>|<!--[\s\S]*?-->|<metadata[\s\S]*?<\/metadata>|<title[\s\S]*?<\/title>|<desc[\s\S]*?<\/desc>|<defs[\s\S]*?<\/defs>|<defs\/>/g, '')
		.replace(/^[\s\S]*?<svg[^>]*>/, '')
		.replace(/<\/svg>[\s\S]*$/, '')
		.replace(/\s(id|class|style|stroke|fill|stroke-[a-z]+|fill-[a-z]+|xmlns[:a-z]*|data-[a-z]+)="[^"]*"/g, '')
		.replace(/\s+/g, ' ')
		.trim();
	// Coordinates to a tenth of a point: the file is drawn a few hundred pixels wide.
	const k = Math.max(vb[2], vb[3]) > 900 ? 0 : 1;
	const d = inner.replace(/\sd="([^"]+)"/g, (_, p: string) => ` d="${/scale\(0?\.\d/.test(inner) ? p.replace(/-?\d+\.\d+/g, (n) => String(Math.round(+n))) : p.replace(/-?\d*\.\d{2,}/g, (n) => String(+(+n).toFixed(k)))}"`);
	const [name, also] = RENAME[id] ?? [id.replace(/_/g, ' '), SILHOUETTES[id] ?? ''];
	out.push({ id: `a-${id}`, kind: 'animal', name, also, w: vb[2], h: vb[3], d: vb[0] || vb[1] ? `<g transform="translate(${-vb[0]} ${-vb[1]})">${d}</g>` : d });
}
const set = JSON.parse(fs.readFileSync(icons, 'utf8')).icons as Record<string, { body: string }>;
for (const [icon, name, also] of OBJECTS) {
	if (!set[icon]) {
		console.log('no icon', icon);
		continue;
	}
	out.push({ id: `o-${icon}`, kind: 'object', name, also, w: 512, h: 512, d: set[icon].body.replace(/ fill="[^"]*"/g, '') });
}
fs.writeFileSync('src/lib/server/brainstack/data/silhouettes.json', JSON.stringify(out));
console.log(out.length, 'silhouettes', Math.round(JSON.stringify(out).length / 1024), 'KB', 'largest', Math.round(Math.max(...out.map((o) => JSON.stringify(o).length)) / 1024));
