// Brainstack's "On This Day" events: Wikipedia's hand-picked list for every date of the year (text
// under CC BY-SA, credited in the game). One request a date, gently spaced.
//   node scripts/brainstack/fetch-history.mjs
import fs from 'node:fs';

const OUT = 'src/lib/server/brainstack/data/history.json';
const GRIM = /kill|massacre|murder|genocid|crash|bomb|execut|assassin|suicid|shoot|shot |terror|slaughter|dead|death|die[ds]?\b|rape|hijack|behead|lynch|explo[ds]|sank|sinks|sunk|earthquake|tsunami|famine|epidemic|holocaust|attack|riot|hostage|torture|disaster|casualt|burn|stab|abduct|kidnap|slave|nazi|hitler/i;
const pad = (n) => String(n).padStart(2, '0');
const out = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
for (let m = 1; m <= 12; m++)
	for (let d = 1; d <= [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]; d++) {
		const k = `${pad(m)}-${pad(d)}`;
		if (out[k]?.length >= 4) continue;
		const got = [];
		for (const kind of ['selected', 'events']) {
			for (let tries = 0; tries < 4; tries++) {
				const r = await fetch(`https://en.wikipedia.org/api/rest_v1/feed/onthisday/${kind}/${pad(m)}/${pad(d)}`, { headers: { 'user-agent': 'daily-puzzle-data/1.0' } });
				if (r.ok) {
					for (const e of (await r.json())[kind] ?? []) {
						const t = e.text.replace(/\s*\((?:[^()]*\b(?:pictured|shown|depicted|illustrated)\b[^()]*)\)/gi, '').replace(/\s+/g, ' ').trim();
						if (e.year >= 1000 && t.length >= 30 && t.length <= 150 && !GRIM.test(t) && !/\b1\d{3}\b|\b20\d\d\b/.test(t) && !got.some((g) => g.y === e.year)) got.push({ y: e.year, t });
					}
					break;
				}
				await new Promise((ok) => setTimeout(ok, 8000 * (tries + 1)));
			}
			await new Promise((ok) => setTimeout(ok, 700));
			if (got.length >= 7) break;
		}
		out[k] = got.slice(0, 9);
		if (d % 10 === 0) {
			fs.writeFileSync(OUT, JSON.stringify(out));
			console.log(k, out[k].length);
		}
	}
fs.writeFileSync(OUT, JSON.stringify(out));
const n = Object.values(out).map((a) => a.length);
console.log('DONE dates', n.length, 'events', n.reduce((a, b) => a + b, 0), 'fewest', Math.min(...n));
