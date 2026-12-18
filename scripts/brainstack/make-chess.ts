// Makes Brainstack's chess positions: a small engine plays itself (imperfectly, so there are
// mistakes to punish), and positions with one clearly best move, or a forced mate in two, are kept
// with every legal move graded. Nothing is copied from any puzzle collection.
//   npx tsx scripts/brainstack/make-chess.ts [how many best moves] [how many mates] [minutes]
import fs from 'node:fs';

// ── Board: 0x88. White pieces 1-6 (P N B R Q K), black the same plus 8. ──
const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
const LET = '.PNBRQK..pnbrqk';
const VAL = [0, 100, 320, 330, 500, 900, 0];
const STEP: Record<number, number[]> = { [N]: [-33, -31, -18, -14, 14, 18, 31, 33], [B]: [-17, -15, 15, 17], [R]: [-16, -1, 1, 16], [Q]: [-17, -16, -15, -1, 1, 15, 16, 17], [K]: [-17, -16, -15, -1, 1, 15, 16, 17] };
interface Pos { b: Int8Array; side: 0 | 8; castle: number; ep: number; k: [number, number] }
interface Mv { f: number; t: number; pr: number; cap: number; fl: number }
const sq = (i: number) => 'abcdefgh'[i & 7] + (8 - (i >> 4));
const uci = (m: Mv) => sq(m.f) + sq(m.t) + (m.pr ? LET[m.pr].toLowerCase() : '');

const start = (): Pos => fromFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -');
function fromFen(fen: string): Pos {
	const [bd, s, c, e] = fen.split(' ');
	const p: Pos = { b: new Int8Array(128), side: s === 'w' ? 0 : 8, castle: 0, ep: -1, k: [0, 0] };
	bd.split('/').forEach((row, y) => {
		let x = 0;
		for (const ch of row) {
			if (/\d/.test(ch)) x += +ch;
			else {
				const v = LET.indexOf(ch);
				p.b[y * 16 + x] = v;
				if ((v & 7) === K) p.k[v >> 3] = y * 16 + x;
				x++;
			}
		}
	});
	for (const [i, ch] of ['K', 'Q', 'k', 'q'].entries()) if (c.includes(ch)) p.castle |= 1 << i;
	if (e && e !== '-') p.ep = (8 - +e[1]) * 16 + 'abcdefgh'.indexOf(e[0]);
	return p;
}
function toFen(p: Pos): string {
	const rows: string[] = [];
	for (let y = 0; y < 8; y++) {
		let s = '', gap = 0;
		for (let x = 0; x < 8; x++) {
			const v = p.b[y * 16 + x];
			if (!v) gap++;
			else {
				if (gap) s += gap;
				gap = 0;
				s += LET[v];
			}
		}
		rows.push(s + (gap || ''));
	}
	const c = ['K', 'Q', 'k', 'q'].filter((_, i) => p.castle & (1 << i)).join('') || '-';
	return `${rows.join('/')} ${p.side ? 'b' : 'w'} ${c} ${p.ep >= 0 ? sq(p.ep) : '-'}`;
}
function hit(p: Pos, t: number, by: number): boolean {
	const b = p.b, d = by ? -16 : 16;
	for (const o of [d - 1, d + 1]) if (!((t + o) & 0x88) && b[t + o] === P + by) return true;
	for (const o of STEP[N]) if (!((t + o) & 0x88) && b[t + o] === N + by) return true;
	for (const o of STEP[K]) if (!((t + o) & 0x88) && b[t + o] === K + by) return true;
	for (const o of STEP[Q]) {
		const diag = o !== 1 && o !== -1 && o !== 16 && o !== -16;
		for (let s = t + o; !(s & 0x88); s += o) {
			const v = b[s];
			if (!v) continue;
			if (v === Q + by || v === (diag ? B : R) + by) return true;
			break;
		}
	}
	return false;
}
const check = (p: Pos) => hit(p, p.k[p.side >> 3], p.side ^ 8);
function gen(p: Pos, caps = false): Mv[] {
	const out: Mv[] = [], b = p.b, me = p.side;
	for (let f = 0; f < 128; f++) {
		if (f & 0x88) continue;
		const v = b[f];
		if (!v || (v & 8) !== me) continue;
		const kind = v & 7;
		if (kind === P) {
			const d = me ? 16 : -16, last = me ? 7 : 0;
			const add = (t: number, cap: number, fl = 0) => {
				if (t >> 4 === last) for (const pr of [Q, R, B, N]) out.push({ f, t, pr, cap, fl });
				else out.push({ f, t, pr: 0, cap, fl });
			};
			for (const o of [d - 1, d + 1]) {
				const t = f + o;
				if (t & 0x88) continue;
				if (b[t] && (b[t] & 8) !== me) add(t, b[t]);
				else if (t === p.ep) add(t, P + (me ^ 8), 1);
			}
			if (!b[f + d] && (!caps || (f + d) >> 4 === last)) {
				add(f + d, 0);
				if (f >> 4 === (me ? 1 : 6) && !b[f + 2 * d]) add(f + 2 * d, 0, 2);
			}
			continue;
		}
		for (const o of STEP[kind])
			for (let t = f + o; !(t & 0x88); t += o) {
				const c = b[t];
				if (c && (c & 8) === me) break;
				if (c || !caps) out.push({ f, t, pr: 0, cap: c, fl: 0 });
				if (c || kind === N || kind === K) break;
			}
		if (kind === K && !caps && !check(p)) {
			const row = me ? 0 : 112, kr = me ? 4 : 1, qr = me ? 8 : 2;
			if (p.castle & kr && !b[row + 5] && !b[row + 6] && !hit(p, row + 5, me ^ 8)) out.push({ f, t: row + 6, pr: 0, cap: 0, fl: 3 });
			if (p.castle & qr && !b[row + 3] && !b[row + 2] && !b[row + 1] && !hit(p, row + 3, me ^ 8)) out.push({ f, t: row + 2, pr: 0, cap: 0, fl: 4 });
		}
	}
	return out;
}
/** Play a move on a copy; null if it leaves the king in check. */
function play(p: Pos, m: Mv): Pos | null {
	const q: Pos = { b: new Int8Array(p.b), side: (p.side ^ 8) as 0 | 8, castle: p.castle, ep: -1, k: [p.k[0], p.k[1]] };
	const v = q.b[m.f];
	q.b[m.f] = 0;
	q.b[m.t] = m.pr ? m.pr + p.side : v;
	if (m.fl === 1) q.b[m.t + (p.side ? -16 : 16)] = 0;
	if (m.fl === 2) q.ep = (m.f + m.t) >> 1;
	if (m.fl === 3) {
		q.b[m.t - 1] = q.b[m.t + 1];
		q.b[m.t + 1] = 0;
	}
	if (m.fl === 4) {
		q.b[m.t + 1] = q.b[m.t - 2];
		q.b[m.t - 2] = 0;
	}
	if ((v & 7) === K) {
		q.k[p.side >> 3] = m.t;
		q.castle &= p.side ? 3 : 12;
	}
	for (const [s, bit] of [[119, 1], [112, 2], [7, 4], [0, 8]]) if (m.f === s || m.t === s) q.castle &= ~bit;
	return hit(q, q.k[p.side >> 3], q.side) ? null : q;
}
const legal = (p: Pos) => gen(p).map((m) => ({ m, q: play(p, m)! })).filter((x) => x.q);

// ── Judging a position: material, a little for good squares, mobility and king safety ──
function value(p: Pos): number {
	let s = 0, heavy = 0;
	for (let i = 0; i < 128; i++) {
		if (i & 0x88) continue;
		const v = p.b[i];
		if (!v) continue;
		const k = v & 7, c = v & 8 ? -1 : 1, y = v & 8 ? 7 - (i >> 4) : i >> 4, x = i & 7;
		const mid = 3.5 - Math.max(Math.abs(x - 3.5), Math.abs(y - 3.5));
		let a = VAL[k];
		if (k === P) a += (6 - y) * 7 + (x > 1 && x < 6 && y < 5 && y > 2 ? 12 : 0);
		else if (k === N) a += mid * 13 - 12;
		else if (k === B) a += mid * 7;
		else if (k === R) a += y === 1 ? 22 : 0;
		else if (k === Q) a += mid * 2;
		if (k > N) heavy += VAL[k];
		s += a * c;
	}
	for (const c of [0, 1]) {
		const k = p.k[c], y = c ? 7 - (k >> 4) : k >> 4, x = k & 7;
		const mid = 3.5 - Math.max(Math.abs(x - 3.5), Math.abs(y - 3.5));
		const safe = heavy > 2600 ? (y === 7 && (x < 3 || x > 5) ? 35 : -mid * 18) : mid * 12;
		s += (c ? -1 : 1) * safe;
	}
	return p.side ? -s : s;
}
const MATE = 100000;
let nodes = 0;
const order = (a: Mv[]) => a.sort((x, y) => (y.cap ? VAL[y.cap & 7] * 10 : 0) + (y.pr ? 800 : 0) - ((x.cap ? VAL[x.cap & 7] * 10 : 0) + (x.pr ? 800 : 0)));
function quiet(p: Pos, a: number, b: number, deep = 0): number {
	nodes++;
	const s = value(p);
	if (s >= b || deep > 8) return s;
	if (s > a) a = s;
	for (const m of order(gen(p, true))) {
		if (s + VAL[m.cap & 7] + (m.pr ? 800 : 0) + 150 < a) continue;
		const q = play(p, m);
		if (!q) continue;
		const v = -quiet(q, -b, -a, deep + 1);
		if (v >= b) return v;
		if (v > a) a = v;
	}
	return a;
}
function search(p: Pos, depth: number, a: number, b: number, ply = 1): number {
	const inCheck = check(p);
	if (inCheck && ply < 8) depth++;
	if (depth <= 0) return quiet(p, a, b);
	nodes++;
	let any = false, best = -Infinity;
	for (const m of order(gen(p))) {
		const q = play(p, m);
		if (!q) continue;
		any = true;
		const v = -search(q, depth - 1, -b, -a, ply + 1);
		if (v > best) best = v;
		if (v > a) a = v;
		if (a >= b) break;
	}
	return any ? best : inCheck ? -MATE + ply : 0;
}

// ── Writing moves down ──
function san(p: Pos, m: Mv): string {
	if (m.fl === 3 || m.fl === 4) return (m.fl === 3 ? 'O-O' : 'O-O-O') + tail(p, m);
	const k = p.b[m.f] & 7;
	let s = '';
	if (k === P) s = m.cap ? `${sq(m.f)[0]}x${sq(m.t)}` : sq(m.t);
	else {
		const same = legal(p).filter((x) => x.m.t === m.t && x.m.f !== m.f && p.b[x.m.f] === p.b[m.f]);
		const file = same.some((x) => (x.m.f & 7) === (m.f & 7)), rank = same.some((x) => x.m.f >> 4 === m.f >> 4);
		s = LET[k] + (same.length ? (!file ? sq(m.f)[0] : !rank ? sq(m.f)[1] : sq(m.f)) : '') + (m.cap ? 'x' : '') + sq(m.t);
	}
	return s + (m.pr ? `=${LET[m.pr]}` : '') + tail(p, m);
}
const tail = (p: Pos, m: Mv) => {
	const q = play(p, m)!;
	return check(q) ? (legal(q).length ? '+' : '#') : '';
};
const mates = (p: Pos) => legal(p).filter((x) => check(x.q) && !legal(x.q).length);

// ── Looking for puzzles ──
const wantBest = Number(process.argv[2] ?? 160), wantMate = Number(process.argv[3] ?? 110), until = Date.now() + Number(process.argv[4] ?? 8) * 60_000;
const OUT = 'src/lib/server/brainstack/data/chess.json';
const best: unknown[] = [], mate2: unknown[] = [];
const seen = new Set<string>();
let games = 0, r = 20261217;
const rnd = () => ((r = (Math.imul(r, 1103515245) + 12345) & 0x7fffffff), r / 0x7fffffff);

function tryMate(p: Pos) {
	const all = legal(p);
	if (mates(p).length) return;
	const firsts: { m: Mv; tree: { reply: string; mates: string[] }; replies: number; line: string }[] = [];
	for (const { m, q } of all) {
		const replies = legal(q);
		if (!replies.length || replies.length > 14) continue;
		let shown: { q: Pos; m: Mv; ms: ReturnType<typeof mates> } | null = null, ok = true;
		for (const x of replies) {
			const ms = mates(x.q);
			if (!ms.length) {
				ok = false;
				break;
			}
			// Show the reply that leaves the fewest ways to finish.
			if (!shown || ms.length < shown.ms.length) shown = { q: x.q, m: x.m, ms };
		}
		if (ok && shown) firsts.push({ m, tree: { reply: uci(shown.m), mates: shown.ms.map((z) => uci(z.m)) }, replies: replies.length, line: `${san(p, m)} ${san(q, shown.m)} ${san(shown.q, shown.ms[0].m)}` });
		if (firsts.length > 1) return;
	}
	if (firsts.length !== 1) return;
	const f = firsts[0];
	// Every first move needs a reply to show: the engine's best for the ones that don't work.
	const tree: Record<string, { reply: string; mates: string[] }> = {};
	for (const { m, q } of all) {
		if (m === f.m) tree[uci(m)] = f.tree;
		else {
			const rs = legal(q);
			let top = rs[0], v = -Infinity;
			for (const x of rs) {
				const s = -quiet(x.q, -Infinity, Infinity);
				if (s > v) {
					v = s;
					top = x;
				}
			}
			tree[uci(m)] = { reply: top ? uci(top.m) : '', mates: [] };
		}
	}
	mate2.push({ id: `m${mate2.length + 1}`, fen: toFen(p), first: uci(f.m), san: san(p, f.m), tree, line: f.line });
}
function tryBest(p: Pos, lastTo: number) {
	const all = legal(p);
	if (all.length < 12 || check(p)) return;
	const before = value(p);
	// A quick look first: is one move far ahead?
	const quick = all.map((x) => ({ ...x, v: -search(x.q, 2, -Infinity, Infinity) })).sort((a, b) => b.v - a.v);
	if (quick[0].v - quick[1].v < 110 || quick[0].v > 50000) return;
	const deep = all.map((x) => ({ ...x, v: -search(x.q, 3, -Infinity, Infinity) })).sort((a, b) => b.v - a.v);
	const top = deep[0];
	if (top.v - deep[1].v < 130 || top.v > 50000 || top.v < -80 || top.v > 900) return;
	// Not just taking back, or grabbing something left for free by a bigger piece.
	if (top.m.t === lastTo) return;
	const free = top.m.cap && !hit(play(p, top.m)!, top.m.t, p.side ^ 8);
	if (free && rnd() < 0.8) return;
	// The bank's checks: the same move still wins one step deeper.
	const again = deep.slice(0, 3).map((x) => ({ ...x, v: -search(x.q, 4, -Infinity, Infinity) })).sort((a, b) => b.v - a.v);
	if (again[0].m !== top.m || again[0].v - again[1].v < 110) return;
	const win = (cp: number) => 1 / (1 + Math.exp(-cp / 250));
	const w0 = win(again[0].v);
	const moves = Object.fromEntries(deep.map((x) => [uci(x.m), x.m === top.m ? 100 : Math.max(0, Math.min(88, Math.round(100 * (1 - (w0 - win(x.v)) / 0.34))))]));
	// The line: best play for a few moves.
	let line = '', at = p, m: Mv = top.m, n = 0;
	while (n < 4) {
		line += `${san(at, m)} `;
		at = play(at, m)!;
		const next = legal(at).map((x) => ({ ...x, v: -search(x.q, 2, -Infinity, Infinity) })).sort((a, b) => b.v - a.v)[0];
		if (!next) break;
		m = next.m;
		n++;
	}
	best.push({ id: `b${best.length + 1}`, fen: toFen(p), best: san(p, top.m), line: line.trim(), moves, kind: top.m.cap ? 'take' : 'quiet', gap: again[0].v - again[1].v, was: before });
}
const save = () => fs.writeFileSync(OUT, JSON.stringify({ best, mate2 }));
while (Date.now() < until && (best.length < wantBest || mate2.length < wantMate)) {
	games++;
	let p = start(), last = -1;
	const skill = 0.25 + rnd() * 0.5;
	for (let ply = 0; ply < 130; ply++) {
		const all = legal(p);
		if (!all.length) break;
		const key = toFen(p).split(' ').slice(0, 2).join(' ');
		if (ply > 14 && !seen.has(key)) {
			seen.add(key);
			const pieces = p.b.filter((v, i) => v && !(i & 0x88)).length;
			if (mate2.length < wantMate && pieces > 5 && hitNear(p)) tryMate(p);
			if (best.length < wantBest && pieces > 12 && rnd() < 0.55) tryBest(p, last);
		}
		let pick;
		if (ply < 6) pick = all[Math.floor(rnd() * all.length)];
		else {
			const v = all.map((x) => ({ x, s: -search(x.q, 1, -Infinity, Infinity) + (rnd() - 0.5) * 260 * (1 - skill) })).sort((a, b) => b.s - a.s);
			pick = v[rnd() < 0.12 ? Math.min(v.length - 1, 1 + Math.floor(rnd() * 3)) : 0].x;
		}
		last = pick.m.cap ? pick.m.t : -1;
		p = pick.q;
	}
	if (games % 10 === 0) {
		save();
		console.log(games, 'games', best.length, 'best', mate2.length, 'mates', Math.round((until - Date.now()) / 1000), 's left');
	}
}
/** Worth checking for a mate: our queen or rook is about, and the other king is short of squares. */
function hitNear(p: Pos): boolean {
	const k = p.k[(p.side ^ 8) >> 3];
	let open = 0;
	for (const o of STEP[K]) {
		const t = k + o;
		if (!(t & 0x88) && !(p.b[t] && (p.b[t] & 8) === (p.side ^ 8)) && !hit(p, t, p.side)) open++;
	}
	return open <= 3;
}
save();
console.log('DONE', games, 'games', best.length, 'best moves', mate2.length, 'mates');
