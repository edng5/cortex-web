// Makes the practice puzzles: one of every kind, always the same (src/lib/server/brainstack/data/practice.json).
// They come from the site's own lists only (a throwaway database, so nothing Gemini wrote), and they're
// kept out of the daily stacks (day.ts). Run it again only if a kind of round is added, or its puzzle's
// shape changes: anybody practising gets a new puzzle for whatever is made again.
//   npx tsx --tsconfig tsconfig.json scripts/brainstack/make-practice.ts [kinds to make again; none: only what's missing]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.DATABASE_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-practice-')), 'practice.db');
const OUT = 'src/lib/server/brainstack/data/practice.json';
/** The 21st: well liked questions, and as far as can be from coming round again when this was made. */
const DATE = '2026-12-21';

async function main() {
	if (!fs.existsSync(OUT)) fs.writeFileSync(OUT, '{}');
	const { ROUNDS, info } = await import('../../src/lib/games/brainstack/types');
	const { maker } = await import('../../src/lib/server/brainstack/day');
	const { rng } = await import('../../src/lib/server/brainstack/kit');
	const { setDay } = await import('../../src/lib/server/brainstack/rounds/quiz');
	const { saveNews } = await import('../../src/lib/server/brainstack/news');
	const { dayNow } = await import('../../src/lib/server/brainstack/clock');
	// This Week: a set that's been read through and played already.
	const news = JSON.parse(fs.readFileSync('data/brainstack/news/2026-12-18.json', 'utf8'));
	saveNews({ ...news, day: dayNow() });
	setDay(DATE);
	const had = JSON.parse(fs.readFileSync(OUT, 'utf8')) as Record<string, unknown>, out: Record<string, unknown> = {};
	// "kind" or "kind:try", for another puzzle than the first.
	const again = new Map(process.argv.slice(2).map((a) => [a.split(':')[0], a.split(':')[1]] as const));
	for (const id of Object.keys(ROUNDS) as (keyof typeof ROUNDS)[]) {
		if (info(id).retired) continue;
		if (had[id] && !again.has(id)) {
			out[id] = had[id];
			continue;
		}
		const m = maker(id);
		if (m.ready && !m.ready()) throw new Error(`${id} isn't ready`);
		const p = m.make(rng(`practice:${id}:${again.get(id) ?? 1}`), new Set());
		out[id] = { key: p.key, pub: p.pub, secret: p.secret };
		console.log('made', id);
	}
	fs.writeFileSync(OUT, `{\n${Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`);
	console.log(Object.keys(out).length, 'kinds,', Math.round(fs.statSync(OUT).size / 1024), 'KB');
}
main().then(() => process.exit(0));
