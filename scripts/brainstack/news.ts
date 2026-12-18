// Brainstack's This Week round looks after itself: the server writes and checks new questions every few
// days (src/lib/server/brainstack/news.ts). This is for looking in, or stepping in by hand.
//
//   npx tsx --tsconfig tsconfig.json scripts/brainstack/news.ts                      read the current set
//   npx tsx --tsconfig tsconfig.json scripts/brainstack/news.ts --remove             take it out of use
//   npx tsx --tsconfig tsconfig.json scripts/brainstack/news.ts --add <file.json>    use your own set
//   npx tsx --env-file=.env --tsconfig tsconfig.json scripts/brainstack/news.ts --new [--try]
//                                                                  write a new set now (--try: only show it)
//
// It works on the database in data/app.db (or DATABASE_PATH). Your own set is a file like
// { "day": "2026-12-18", "items": [{ "q": "…?", "options": ["…", "…", "…", "…"], "right": 0, "source": "…" }, …] }.
import fs from 'node:fs';
import { problem } from '../../src/lib/server/brainstack/brain';
import { NEWS_SIZE, type NewsSet, newestNews, newsFor, removeNews, saveNews, writeNews } from '../../src/lib/server/brainstack/news';

const has = (f: string) => process.argv.includes(f);
function show(s: NewsSet | null) {
	if (!s) return console.log('No questions yet.');
	console.log(`Questions from ${s.day}\n`);
	s.items.forEach((x, i) => {
		console.log(`${i + 1}. ${x.q}`);
		x.options.forEach((o, k) => console.log(`   ${k === x.right ? '→' : ' '} ${o}`));
		console.log(`   From: ${x.source}\n`);
	});
}
async function main() {
	if (has('--remove')) {
		const s = newestNews();
		return console.log(s && removeNews(s.day) ? `Removed the set from ${s.day}. (A stack already made with it keeps it.)` : 'No questions to remove.');
	}
	if (has('--add')) {
		const s = JSON.parse(fs.readFileSync(process.argv[process.argv.indexOf('--add') + 1], 'utf8')) as NewsSet;
		// Your own questions are yours to judge: only their shape is checked here.
		const bad = s.items.map((x, i) => [i + 1, problem(x, x.source)] as const).filter(([, p]) => p && /option|marked|not a question/.test(p));
		if (!/^\d{4}-\d\d-\d\d$/.test(s.day) || s.items.length < NEWS_SIZE || bad.length) return console.log('Not added:', bad.map(([i, p]) => `question ${i}: ${p}`).join('; ') || `it needs a day and ${NEWS_SIZE} questions`);
		saveNews({ day: s.day, items: s.items });
		return console.log(`Added the set from ${s.day}.`);
	}
	if (has('--new')) {
		const key = process.env.GEMINI_API_KEY;
		if (!key) throw new Error('GEMINI_API_KEY is not set (run with --env-file=.env).');
		const s = await writeNews({ key, model: process.env.GEMINI_MODEL || 'gemini-flash-lite-latest' }, console.log);
		if (!s) return console.log('\nToo few questions passed the checks. Nothing changed.');
		if (!has('--try')) saveNews(s);
		console.log(has('--try') ? '\nOnly a try: nothing saved.\n' : '\nIn use now.\n');
		return show(s);
	}
	show(newestNews());
	if (newestNews() && !newsFor()) console.log('It’s too old, or has been played already, so This Week waits for the next set.');
}
main().catch((err) => {
	console.error(err instanceof Error ? err.message : err);
	process.exit(1);
});
