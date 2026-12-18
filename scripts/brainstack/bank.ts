// Brainstack's question banks look after themselves (src/lib/server/brainstack/write.ts). This is for
// looking in, or stepping in by hand, on the database in data/app.db (or DATABASE_PATH).
//
//   npx tsx --tsconfig tsconfig.json scripts/brainstack/bank.ts                      how full each bank is
//   npx tsx --tsconfig tsconfig.json scripts/brainstack/bank.ts --list [bank]        what's been written
//   npx tsx --tsconfig tsconfig.json scripts/brainstack/bank.ts --reports            what players say is wrong
//   npx tsx --tsconfig tsconfig.json scripts/brainstack/bank.ts --aside <key>        take one out of use
//   npx tsx --tsconfig tsconfig.json scripts/brainstack/bank.ts --back <key>         and put it back
//   npx tsx --env-file=.env --tsconfig tsconfig.json scripts/brainstack/bank.ts --new <bank> [--try]
//                                                                  write more now (--try: only show them)
import { setAside } from '../../src/lib/server/brainstack/bank';
import { db } from '../../src/lib/server/brainstack/store';
import { stock, writeMore } from '../../src/lib/server/brainstack/write';

const at = (f: string) => process.argv.indexOf(f), after = (f: string) => process.argv[at(f) + 1];
async function main() {
	if (at('--aside') > 0 || at('--back') > 0) {
		const off = at('--aside') > 0;
		return console.log(setAside(after(off ? '--aside' : '--back'), off) ? 'Done.' : 'No written question has that key.');
	}
	if (at('--reports') > 0) {
		const r = db().prepare('SELECT f.type, f.key, COUNT(*) n, b.item, b.off FROM bs_flags f LEFT JOIN bs_bank b ON b.key = f.key GROUP BY f.type, f.key ORDER BY n DESC LIMIT 60').all() as { type: string; key: string; n: number; item: string | null; off: number | null }[];
		for (const x of r) console.log(`${x.n} × ${x.type} ${x.key} ${x.item ?? '(one of the lists in data/)'}${x.off ? ' — set aside' : ''}`);
		return console.log(r.length ? '' : 'No reports.');
	}
	if (at('--list') > 0) {
		const one = after('--list');
		const r = db().prepare(`SELECT bank, key, item, source, off FROM bs_bank ${one ? 'WHERE bank = ?' : ''} ORDER BY bank, made_at`).all(...(one ? [one] : [])) as { bank: string; key: string; item: string; source: string | null; off: number }[];
		for (const x of r) console.log(`${x.off ? 'ASIDE ' : ''}${x.bank} ${x.key} ${x.item}${x.source ? `\n    from: ${x.source}` : ''}`);
		return console.log(`${r.length} written so far.`);
	}
	if (at('--new') > 0) {
		const key = process.env.GEMINI_API_KEY, only = at('--try') > 0;
		if (!key) throw new Error('GEMINI_API_KEY is not set (run with --env-file=.env).');
		const got = await writeMore({ key, model: process.env.GEMINI_MODEL || 'gemini-flash-lite-latest' }, after('--new'), console.log, !only);
		for (const d of got) console.log(`NEW ${JSON.stringify(d.item)}${d.source ? `\n    from: ${d.source}` : ''}`);
		return console.log(`${got.length} ${only ? 'passed (nothing saved)' : 'added'}.`);
	}
	for (const x of stock()) console.log(`${x.id.padEnd(16)}${String(x.size).padStart(5)} questions,${String(x.fresh).padStart(5)} not played yet${x.fresh < x.low ? `  (wants more: under ${x.low})` : ''}`);
}
main().catch((err) => {
	console.error(err instanceof Error ? err.message : err);
	process.exit(1);
});
