// Keyboard Karaoke: dance mode. Nine panels, like a 3×3 dance pad (the eight arrows and the
// centre); arrows rise up the screen to the targets at the top and you step on them in time.
//
// The steps aren't random: they're choreographed from the song itself.
//  - Rhythm: a step on each sung note or word (thinned for easier levels), and during the
//    instrumental breaks a groove on the song's own pulse, so you keep dancing between lines.
//  - Melody: the moves follow the tune. A line that climbs steps up the pad, one that falls steps
//    back down; a big leap in pitch is a big step (to a corner).
//  - Structure: each line of lyrics gets its own move (a box step, a sway, a V, a spin…) chosen
//    from its words, so when a line comes back (the chorus) its dance comes back too. Choruses get
//    bigger moves and jumps; verses calmer ones. Long held notes are held steps (freezes).
//  - Feet: both feet are followed across the pad. Steps alternate left, right, left (a held foot
//    stays put while the other dances); each goes where that foot can reach without crossing
//    over, a neighbouring panel when the steps come fast and further when they're slow, leaning
//    towards the line's move and up or down the pad with the tune. No same-panel double steps
//    when quick, no splits (except on hard), and jumps land both feet on a matching pair.
import type { Chart, Line } from './chart';
import type { KeyNote } from './keys';

/** The nine panels, as lanes left to right on screen: the left foot's three, the middle, the right foot's. */
export const PANELS = 9;
type Dir = 'ul' | 'l' | 'dl' | 'd' | 'c' | 'u' | 'dr' | 'r' | 'ur';
/** Three streams of three, like the pad's three columns: the left foot's, the middle, the right foot's. */
export const LANE_DIRS: Dir[] = ['ul', 'l', 'dl', 'u', 'c', 'd', 'ur', 'r', 'dr'];
export const STREAMS = 3;
/** Where each is on the pad (column, row; row 0 is the top). */
const GRID: Record<Dir, [number, number]> = { ul: [0, 0], u: [1, 0], ur: [2, 0], l: [0, 1], c: [1, 1], r: [2, 1], dl: [0, 2], d: [1, 2], dr: [2, 2] };
const laneOf = (d: Dir) => LANE_DIRS.indexOf(d);
/** Each stream its own colour: pink on the left, gold in the middle, cyan on the right. */
export const PANEL_COLORS: Record<Dir, string> = { ul: '#f472b6', l: '#f472b6', dl: '#f472b6', u: '#facc15', c: '#facc15', d: '#facc15', ur: '#22d3ee', r: '#22d3ee', dr: '#22d3ee' };
const PANEL_LIGHT: Record<string, string> = { '#f472b6': '#fde4f1', '#facc15': '#fff7d1', '#22d3ee': '#d6fbff' };
const PANEL_DARK: Record<string, string> = { '#f472b6': '#9d174d', '#facc15': '#a16207', '#22d3ee': '#0e7490' };
export const LANE_COLOR = (lane: number) => PANEL_COLORS[LANE_DIRS[lane]];
/** The arrow's angle (radians, 0 = pointing up), or null for the centre. */
const ANGLE: Record<Dir, number | null> = { u: 0, ur: Math.PI / 4, r: Math.PI / 2, dr: (3 * Math.PI) / 4, d: Math.PI, dl: (-3 * Math.PI) / 4, l: -Math.PI / 2, ul: -Math.PI / 4, c: null };
export const ARROW_GLYPH: Record<Dir, string> = { ul: '↖', u: '↑', ur: '↗', l: '←', c: '●', r: '→', dl: '↙', d: '↓', dr: '↘' };

// ── The pad: which button is which panel ──
/**
 * A binding: a keyboard key ("k:Numpad8"), a gamepad button ("b:3") or a gamepad axis pushed one
 * way ("a:1-" / "a:1+"). Most dance pads plug in as a keyboard (set in their own software) or as a
 * gamepad; either way, step on each panel once in the setup and it's learned.
 */
export type PadMap = Record<number, string[]>;
/** Out of the box: the number pad (7 8 9 / 4 5 6 / 1 2 3), the arrow keys, and Q W E / A S D / Z X C. */
export function defaultPadMap(): PadMap {
	const pad: Record<Dir, string[]> = {
		ul: ['k:Numpad7', 'k:KeyQ'],
		u: ['k:Numpad8', 'k:ArrowUp', 'k:KeyW'],
		ur: ['k:Numpad9', 'k:KeyE'],
		l: ['k:Numpad4', 'k:ArrowLeft', 'k:KeyA'],
		c: ['k:Numpad5', 'k:KeyS'],
		r: ['k:Numpad6', 'k:ArrowRight', 'k:KeyD'],
		dl: ['k:Numpad1', 'k:KeyZ'],
		d: ['k:Numpad2', 'k:ArrowDown', 'k:KeyX'],
		dr: ['k:Numpad3', 'k:KeyC']
	};
	const out: PadMap = {};
	LANE_DIRS.forEach((d, i) => (out[i] = pad[d]));
	return out;
}
/** The lane a keyboard key is bound to (or -1). */
export function laneForKey(map: PadMap, code: string): number {
	const b = `k:${code}`;
	for (let i = 0; i < PANELS; i++) if (map[i]?.includes(b)) return i;
	return -1;
}
/** Everything held on the gamepads right now, as bindings. */
export function gamepadHeld(): Set<string> {
	const held = new Set<string>();
	const pads = typeof navigator != 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
	for (const gp of pads) {
		if (!gp) continue;
		gp.buttons.forEach((b, i) => b.pressed && held.add(`b:${i}`));
		gp.axes.forEach((v, i) => {
			if (v < -0.5) held.add(`a:${i}-`);
			if (v > 0.5) held.add(`a:${i}+`);
		});
	}
	return held;
}
export function laneForBinding(map: PadMap, b: string): number {
	for (let i = 0; i < PANELS; i++) if (map[i]?.includes(b)) return i;
	return -1;
}
export const bindingLabel = (b: string) => (b.startsWith('k:') ? b.slice(2).replace(/^Key|^Digit/, '').replace('Numpad', 'Num ') : b.startsWith('b:') ? `Pad button ${b.slice(2)}` : `Pad axis ${b.slice(2)}`);

// ── The choreography ──
const hash = (s: string) => {
	let h = 2166136261;
	for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
	return h >>> 0;
};
/** Moves: a little dance, as panels in order (it loops if the line is longer). */
const CALM: Record<string, Dir[]> = {
	march: ['l', 'r', 'l', 'r'],
	sway: ['l', 'c', 'r', 'c'],
	box: ['l', 'u', 'r', 'd'],
	rock: ['d', 'u', 'd', 'u'],
	vstep: ['ul', 'ur', 'dl', 'dr'],
	slide: ['l', 'dl', 'd', 'dr', 'r']
};
const BIG: Record<string, Dir[]> = {
	spin: ['u', 'ur', 'r', 'dr', 'd', 'dl', 'l', 'ul'],
	diamond: ['u', 'r', 'd', 'l'],
	cross: ['ul', 'dr', 'ur', 'dl'],
	zigzag: ['ul', 'r', 'dl', 'ur', 'l', 'dr'],
	kick: ['u', 'c', 'u', 'l', 'u', 'r'],
	wave: ['l', 'ul', 'u', 'ur', 'r', 'dr', 'd', 'dl']
};
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9À-￿]+/g, ' ').trim();

export type DanceNote = KeyNote;
/** Easy, medium ("normal" is medium) or hard. */
export type Level = 'easy' | 'medium' | 'normal' | 'hard';

/** The steps for a song, from its chart (notes, or lyrics and their timing). */
export function danceNotes(chart: Chart, level: Level = 'normal'): DanceNote[] {
	const hard = level == 'hard';
	const easy = level == 'easy';
	// Easy: a step every other beat or so, only the four arrows and the middle, no holds or jumps.
	// Medium: about one a beat, corners in the chorus, long holds, jumps only to start a chorus.
	// Hard: every word, corners anywhere, holds and jumps.
	const minGap = easy ? 0.85 : hard ? 0.2 : 0.55;
	const holdMin = easy ? Infinity : hard ? 0.7 : 0.95;
	const simple = (d: Dir, chorus: boolean): Dir => (easy || (!hard && !chorus) ? (({ ul: 'l', dl: 'l', ur: 'r', dr: 'r' }) as Record<string, Dir>)[d] ?? d : d);
	// The events: notes when there's a chart (with pitch), else the words.
	type Ev = { t: number; end: number; midi: number | null; golden: boolean; line: number };
	const evs: Ev[] = [];
	const lines = chart.lines as Line[];
	const lineAt = (t: number) => {
		const i = lines.findIndex((l) => t < l.end + 0.05);
		return i < 0 ? lines.length - 1 : i;
	};
	const notes = chart.notes.filter((n) => !n.free).sort((a, b) => a.start - b.start);
	if (notes.length) for (const n of notes) evs.push({ t: n.start, end: n.end, midi: n.midi, golden: n.golden, line: lineAt(n.start) });
	else
		lines.forEach((l, li) => {
			if (l.timed && l.parts.length) {
				for (const p of l.parts) if (p.text.trim()) evs.push({ t: p.t, end: p.end, midi: null, golden: false, line: li });
			} else {
				const words = l.text.split(/\s+/).filter(Boolean);
				const span = Math.max(0.3, l.end - l.start) * 0.85;
				words.forEach((_, i) => evs.push({ t: l.start + (span * i) / Math.max(1, words.length), end: l.start + (span * (i + 1)) / Math.max(1, words.length), midi: null, golden: false, line: li }));
			}
		});
	if (!evs.length) return [];
	// The song's pulse: the most common gap between steps (for the grooves in the breaks).
	const gaps = evs
		.slice(1)
		.map((e, i) => e.t - evs[i].t)
		.filter((g) => g > 0.2 && g < 1.2)
		.sort((a, b) => a - b);
	let beat = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 0.5;
	while (beat < 0.4) beat *= 2;
	while (beat > 0.8) beat /= 2;
	// Choruses: lines that come back.
	const count = new Map<string, number>();
	for (const l of lines) count.set(norm(l.text), (count.get(norm(l.text)) ?? 0) + 1);
	const isChorus = (li: number) => (count.get(norm(lines[li]?.text ?? '')) ?? 0) >= 2;

	const out: DanceNote[] = [];
	// ── The feet ──
	// Where each foot is, which moves next, and whether one is held down. Every step is placed
	// for a real foot: the one whose turn it is, on a panel it can reach without crossing over,
	// not too far from where it stands (less far the faster the steps come), towards the line's
	// move and the way the tune is going.
	const pos = { L: 'l' as Dir, R: 'r' as Dir };
	let next: 'L' | 'R' = 'L';
	let holdFoot: 'L' | 'R' | null = null;
	let holdUntil = -9;
	let lastT = -9;
	let lastPanel: Dir | null = null;
	let before: Dir | null = null;
	const dist = (a: Dir, b: Dir) => Math.hypot(GRID[a][0] - GRID[b][0], GRID[a][1] - GRID[b][1]);
	const corner = (d: Dir) => GRID[d][0] != 1 && GRID[d][1] != 1;
	/** The panels a level allows (corners: hard anywhere, medium in the chorus, easy never). */
	const allowed = (d: Dir, chorus: boolean) => !corner(d) || hard || (!easy && chorus);
	/**
	 * Places one step. `want`: the panel the line's move would like; `row`: the row the tune
	 * points to (0 up, 2 down, null: no say); `seed`: settles ties the same way every time.
	 */
	/** Whether a foot can take panel d (the other foot not on it, no crossing over). */
	const fits = (foot: 'L' | 'R', d: Dir) => {
		const stay = pos[foot == 'L' ? 'R' : 'L'];
		if (d == stay) return false;
		const c = GRID[d][0];
		const oc = GRID[stay][0];
		return foot == 'L' ? c < oc || (c == oc && hard) : c > oc || (c == oc && hard);
	};
	/** `force`: the panel this step had when the line was danced before (kept if the feet allow it). */
	const place = (t: number, want: Dir, row: number | null, chorus: boolean, seed: number, golden = false, len?: number, force?: Dir): Dir => {
		const gap = t - lastT;
		// Whose turn: always alternate (so you can tell which foot a step is for), unless one foot
		// is held down: then the other.
		const foot = holdFoot && t < holdUntil ? (holdFoot == 'L' ? 'R' : 'L') : next;
		const other = foot == 'L' ? 'R' : 'L';
		const from = pos[foot];
		const stay = pos[other];
		// How far a foot can comfortably go in the time: a neighbour when it's quick, across the pad when slow.
		const reach = gap < 0.3 ? 1.05 : gap < 0.5 ? 1.5 : gap < 0.9 ? 2.05 : 3;
		let best: Dir = from;
		let bestCost = force && fits(foot, force) ? -1 : Infinity;
		if (bestCost < 0) best = force!;
		else for (const d of LANE_DIRS) {
			if (d == stay || !allowed(d, chorus)) continue;
			// No crossing over: the left foot stays left of the right (side by side in the middle
			// column only on hard).
			if (!fits(foot, d)) continue;
			const move = dist(from, d);
			let cost = dist(d, want) * 1.2;
			if (move > reach) cost += (move - reach) * 6;
			// The same panel again with the same foot (a "jack"): only when there's time.
			if (move == 0) cost += gap < 0.45 ? 4 : 1.5;
			if (row != null) cost += Math.abs(GRID[d][1] - row) * 0.8;
			// Not in the splits.
			if (dist(d, stay) > 2.1) cost += hard ? 0.6 : 2;
			// Not back and forth on the same two panels forever.
			if (d == before && lastPanel != null && lastPanel != d) cost += 0.5;
			// Ties: the same choice every time this line comes round.
			cost += ((hash(d + seed) % 100) / 100) * 0.15;
			if (cost < bestCost) {
				bestCost = cost;
				best = d;
			}
		}
		out.push({ t, lane: laneOf(best), golden, len });
		pos[foot] = best;
		next = other;
		if (len) {
			holdFoot = foot;
			holdUntil = t + len;
		}
		before = lastPanel;
		lastPanel = best;
		lastT = t;
		return best;
	};
	/** Both feet at once: a jump to a matching pair (out to the sides, or the corners on bigger levels). */
	const jump = (t: number, golden: boolean, chorus: boolean, seed: number, force?: [Dir, Dir]): [Dir, Dir] => {
		const pairs: [Dir, Dir][] = [['l', 'r']];
		if (hard || chorus) pairs.push(['ul', 'ur'], ['dl', 'dr']);
		if (hard) pairs.push(['ul', 'dr'], ['dl', 'ur']);
		const ok = pairs.filter(([a, b]) => !(a == pos.L && b == pos.R));
		const [a, b] = force ?? ok[seed % ok.length] ?? ['l', 'r'];
		out.push({ t, lane: laneOf(a), golden }, { t, lane: laneOf(b), golden });
		pos.L = a;
		pos.R = b;
		next = 'L';
		holdFoot = null;
		before = lastPanel = null;
		lastT = t;
		return [a, b];
	};
	/**
	 * Each line's steps, by its words: when a line comes back (a chorus, a repeated hook) it's
	 * danced exactly the same, starting on the same foot.
	 */
	const memo = new Map<string, { first: 'L' | 'R'; steps: Map<number, Dir | [Dir, Dir]> }>();
	// Line by line.
	const byLine = new Map<number, Ev[]>();
	for (const e of evs) {
		if (!byLine.has(e.line)) byLine.set(e.line, []);
		byLine.get(e.line)!.push(e);
	}
	const order = [...byLine.keys()].sort((a, b) => a - b);
	order.forEach((li, k) => {
		const es = byLine.get(li)!.filter((e, i, a) => i == 0 || e.t - a[i - 1].t >= minGap * 0.6);
		const chorus = isChorus(li);
		const key = norm(lines[li]?.text ?? String(li));
		const seed = hash(key);
		const pool = chorus ? BIG : CALM;
		const names = Object.keys(pool);
		let move = [...pool[names[seed % names.length]]];
		// A falling line dances its move backwards (and down the pad).
		const pitched = es.filter((e) => e.midi != null);
		if (pitched.length >= 2 && pitched[pitched.length - 1].midi! < pitched[0].midi! - 1) move = move.reverse();
		// The line's highest and lowest notes, to read where each note sits in it.
		const lo = pitched.length ? Math.min(...pitched.map((e) => e.midi!)) : 0;
		const hi = pitched.length ? Math.max(...pitched.map((e) => e.midi!)) : 0;
		let m = 0;
		const seen = memo.get(key);
		const steps = new Map<number, Dir | [Dir, Dir]>();
		if (seen && !(holdFoot && es[0] && es[0].t < holdUntil)) next = seen.first;
		else if (!seen) memo.set(key, { first: next, steps });
		es.forEach((e, i) => {
			if (e.t - lastT < minGap) return;
			const want = simple(move[m++ % move.length], chorus);
			// The tune: a note high in the line leans up the pad, a low one down; a leap of a
			// fourth or more goes all the way.
			let row: number | null = null;
			const prev = i > 0 ? es[i - 1].midi : null;
			if (e.midi != null && prev != null && Math.abs(e.midi - prev) >= 5) row = e.midi > prev ? 0 : 2;
			else if (e.midi != null && hi - lo >= 3) row = e.midi >= hi - (hi - lo) / 3 ? 0 : e.midi <= lo + (hi - lo) / 3 ? 2 : 1;
			const held = e.end - e.t >= holdMin;
			// Jumps: both feet, on the chorus's first beat and (hard) on golden notes.
			const was = seen?.steps.get(i);
			if (!easy && ((chorus && i == 0) || (hard && e.golden)) && !held) steps.set(i, jump(e.t, e.golden, chorus, seed + i, Array.isArray(was) ? was : undefined));
			else steps.set(i, place(e.t, want, row, chorus, seed + i, e.golden, held ? Math.min(2.4, e.end - e.t) : undefined, typeof was == 'string' ? was : undefined));
		});
		// The break before the next line: keep dancing on the pulse (side to side).
		const nl = order[k + 1];
		const end = es[es.length - 1]?.end ?? lastT;
		const nextT = nl != null ? (byLine.get(nl)![0]?.t ?? end) : end;
		if (nextT - end > beat * 4) {
			const every = easy ? beat * 4 : hard ? beat : beat * 2;
			const groove: Dir[] = chorus && hard ? ['l', 'r', 'ul', 'ur'] : ['l', 'c', 'r', 'c'];
			let g = 0;
			for (let t = end + beat * 2; t < nextT - beat * 1.5; t += every) if (t - lastT >= minGap) place(t, groove[g++ % groove.length], 1, chorus, seed + g);
		}
	});
	out.sort((a, b) => a.t - b.t || a.lane - b.lane);
	return out;
}

// ── Drawing ──
/** The arrow's outline (pointing up, size r), or the centre's gem. */
function shape(g: CanvasRenderingContext2D, r: number, d: Dir) {
	g.beginPath();
	if (ANGLE[d] == null) {
		// The centre: a faceted gem.
		g.moveTo(0, -r * 0.95);
		g.lineTo(r * 0.8, -r * 0.2);
		g.lineTo(r * 0.5, r * 0.85);
		g.lineTo(-r * 0.5, r * 0.85);
		g.lineTo(-r * 0.8, -r * 0.2);
	} else {
		g.moveTo(0, -r);
		g.lineTo(r * 0.95, -r * 0.02);
		g.quadraticCurveTo(r * 0.98, r * 0.12, r * 0.82, r * 0.14);
		g.lineTo(r * 0.38, r * 0.14);
		g.lineTo(r * 0.38, r * 0.82);
		g.quadraticCurveTo(r * 0.38, r * 0.95, r * 0.25, r * 0.95);
		g.lineTo(-r * 0.25, r * 0.95);
		g.quadraticCurveTo(-r * 0.38, r * 0.95, -r * 0.38, r * 0.82);
		g.lineTo(-r * 0.38, r * 0.14);
		g.lineTo(-r * 0.82, r * 0.14);
		g.quadraticCurveTo(-r * 0.98, r * 0.12, -r * 0.95, -r * 0.02);
	}
	g.closePath();
}
/** A step: a glossy arrow in its stream's colour, a dark rim, a bright bevel and a shine. */
function arrow(g: CanvasRenderingContext2D, x: number, y: number, r: number, d: Dir, col: string, mode: 'note' | 'target' | 'missed' | 'gold' = 'note', glow = 0) {
	const a = ANGLE[d];
	g.save();
	g.translate(x, y);
	if (a != null) g.rotate(a);
	g.lineJoin = 'round';
	if (mode == 'target') {
		// The target: a hollow outline, lit up when stepped on.
		shape(g, r, d);
		g.fillStyle = `rgba(255,255,255,${0.05 + glow * 0.35})`;
		g.fill();
		g.lineWidth = Math.max(2, r * 0.14);
		g.strokeStyle = 'rgba(0,0,0,0.55)';
		g.stroke();
		g.lineWidth = Math.max(1.5, r * 0.08);
		g.strokeStyle = glow > 0 ? '#ffffff' : col;
		g.shadowColor = col;
		g.shadowBlur = 6 + glow * 18;
		g.stroke();
		g.restore();
		return;
	}
	const base = mode == 'missed' ? '#475569' : mode == 'gold' ? '#facc15' : col;
	const light = mode == 'missed' ? '#94a3b8' : mode == 'gold' ? '#fffbeb' : (PANEL_LIGHT[col] ?? '#ffffff');
	const dark = mode == 'missed' ? '#1e293b' : mode == 'gold' ? '#a16207' : (PANEL_DARK[col] ?? '#111827');
	// The body: a gradient from light at the tip to deep at the tail.
	shape(g, r, d);
	const gr = g.createLinearGradient(0, -r, 0, r);
	gr.addColorStop(0, light);
	gr.addColorStop(0.45, base);
	gr.addColorStop(1, dark);
	g.fillStyle = gr;
	if (mode != 'missed') {
		g.shadowColor = base;
		g.shadowBlur = r * 0.6;
	}
	g.fill();
	g.shadowBlur = 0;
	// A dark rim, then a thin bright bevel inside it.
	g.lineWidth = Math.max(2, r * 0.13);
	g.strokeStyle = 'rgba(10,8,30,0.85)';
	g.stroke();
	g.save();
	g.scale(0.78, 0.78);
	shape(g, r, d);
	g.lineWidth = Math.max(1, r * 0.06);
	g.strokeStyle = 'rgba(255,255,255,0.55)';
	g.stroke();
	g.restore();
	// A shine across the top.
	g.beginPath();
	g.ellipse(-r * 0.12, -r * 0.35, r * 0.28, r * 0.12, -0.5, 0, Math.PI * 2);
	g.fillStyle = 'rgba(255,255,255,0.45)';
	g.fill();
	g.restore();
}
/**
 * The dance highway: three lanes, one per foot's column of the pad. The left lane carries ↖ ← ↙,
 * the middle ↑ ● ↓, the right ↗ → ↘: each step rises up its lane as its own arrow, to the target
 * box at the top (which shows the lane's three arrows, lighting the one stepped on).
 * `flash`: when each panel was last stepped on; `pops`: verdicts; `held`: panels stood on now.
 */
export function drawDanceway(g: CanvasRenderingContext2D, w: number, h: number, notes: DanceNote[], t: number, flash: number[], pops: { at: number; lane: number; text: string; color: string }[], held: boolean[]) {
	const now = performance.now();
	const SPAN = 2.0;
	const gap = Math.max(10, w * 0.04);
	const sw = (w - gap * (STREAMS - 1)) / STREAMS;
	const streamX = (s: number) => s * (sw + gap) + sw / 2;
	const r = Math.min(sw * 0.3, 38);
	const hitY = r + 20;
	const yAt = (tt: number) => hitY + ((tt - t) / SPAN) * (h - hitY);
	const lit = (lane: number) => Math.max(0, 1 - (now - flash[lane]) / 220, held[lane] ? 0.55 : 0);
	g.clearRect(0, 0, w, h);
	for (let s = 0; s < STREAMS; s++) {
		const x = s * (sw + gap);
		const col = PANEL_COLORS[LANE_DIRS[s * 3]];
		// The lane: dark glass, edged in its colour, glowing up when any of its arrows is stepped on.
		const tr = g.createLinearGradient(0, 0, 0, h);
		tr.addColorStop(0, 'rgba(12,10,32,0.9)');
		tr.addColorStop(1, 'rgba(12,10,32,0.55)');
		g.fillStyle = tr;
		g.beginPath();
		g.roundRect(x, 0, sw, h, 14);
		g.fill();
		g.strokeStyle = col + '66';
		g.lineWidth = 2;
		g.stroke();
		const on = Math.max(lit(s * 3), lit(s * 3 + 1), lit(s * 3 + 2));
		if (on > 0) {
			const glow = g.createLinearGradient(0, 0, 0, h);
			glow.addColorStop(0, col + 'aa');
			glow.addColorStop(1, col + '00');
			g.globalAlpha = on;
			g.fillStyle = glow;
			g.beginPath();
			g.roundRect(x + 3, 0, sw - 6, h, 12);
			g.fill();
			g.globalAlpha = 1;
		}
		// The beat: faint bars rising.
		g.fillStyle = 'rgba(255,255,255,0.05)';
		for (let b = Math.ceil(t * 2) / 2; b < t + SPAN; b += 0.5) g.fillRect(x + 6, yAt(b), sw - 12, b % 1 ? 1 : 2);
		// The target: a box at the top with the lane's three arrows, the stepped-on one lit.
		const cx = streamX(s);
		g.fillStyle = 'rgba(255,255,255,0.05)';
		g.strokeStyle = col;
		g.lineWidth = 2.5;
		g.shadowColor = col;
		g.shadowBlur = 8 + on * 16;
		g.beginPath();
		g.roundRect(x + 6, hitY - r * 1.1, sw - 12, r * 2.2, 12);
		g.fill();
		g.stroke();
		g.shadowBlur = 0;
		const mini = Math.min(r * 0.5, (sw - 24) / 6.5);
		for (let k = 0; k < 3; k++) {
			const lane = s * 3 + k;
			arrow(g, cx + (k - 1) * mini * 2.3, hitY, mini, LANE_DIRS[lane], col, 'target', lit(lane));
		}
	}
	// Holds: a bar trailing below the arrow, up its lane.
	for (const n of notes) {
		if (!n.len || n.t > t + SPAN || n.t + n.len < t - 0.2) continue;
		const x = streamX(Math.floor(n.lane / 3));
		const top = Math.max(hitY, yAt(n.t));
		const bot = yAt(n.t + n.len);
		if (bot <= top) continue;
		g.fillStyle = n.holding ? LANE_COLOR(n.lane) : n.frac === 0 || (n.frac != null && t > n.t + 0.25) ? 'rgba(71,85,105,0.5)' : LANE_COLOR(n.lane) + '99';
		g.beginPath();
		g.roundRect(x - r * 0.3, top, r * 0.6, bot - top, r * 0.3);
		g.fill();
		g.strokeStyle = 'rgba(255,255,255,0.35)';
		g.lineWidth = 1.5;
		g.stroke();
	}
	// The steps, rising (two in the same lane at once, side by side).
	for (let k = notes.length - 1; k >= 0; k--) {
		const n = notes[k];
		if (n.t > t + SPAN) continue;
		if (n.t + (n.len ?? 0) < t - 0.4) continue;
		const s = Math.floor(n.lane / 3);
		const twin = notes.find((o) => o != n && Math.floor(o.lane / 3) == s && Math.abs(o.t - n.t) < 0.02);
		const x = streamX(s) + (twin ? (n.lane < twin.lane ? -0.55 : 0.55) * r : 0);
		if (n.frac != null && n.frac > 0) {
			// Hit: a burst of light on the target.
			const kk = (now - (n.at ?? now)) / 300;
			if (kk < 1) {
				g.globalAlpha = 1 - kk;
				g.strokeStyle = '#ffffff';
				g.lineWidth = 3;
				g.beginPath();
				g.arc(x, hitY, r * (0.9 + kk * 0.9), 0, Math.PI * 2);
				g.stroke();
				g.globalAlpha = 1;
			}
			continue;
		}
		const y = yAt(n.t);
		if (y < -r || y > h + r) continue;
		arrow(g, x, y, twin ? r * 0.75 : r, LANE_DIRS[n.lane], LANE_COLOR(n.lane), n.frac === 0 ? 'missed' : n.golden ? 'gold' : 'note');
	}
	// Verdicts, under the targets.
	g.textAlign = 'center';
	for (const p of pops) {
		const k = (now - p.at) / 700;
		if (k >= 1) continue;
		g.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
		g.font = `900 ${Math.round(Math.min(20, sw * 0.14))}px system-ui, sans-serif`;
		g.fillStyle = p.color;
		g.strokeStyle = 'rgba(0,0,0,0.6)';
		g.lineWidth = 3;
		const x = streamX(Math.floor(p.lane / 3));
		g.strokeText(p.text, x, hitY + r * 1.1 + 24 + k * 22);
		g.fillText(p.text, x, hitY + r * 1.1 + 24 + k * 22);
	}
	g.globalAlpha = 1;
	g.textAlign = 'left';
}
/**
 * Which panel a tap on the highway is (touch screens): the lane by where across, and which of
 * its three arrows by where up or down (top third: the upper arrow; middle: the side one; bottom: the lower).
 */
export function laneAtX(x: number, w: number, y = 0.5, h = 1): number {
	const gap = Math.max(10, w * 0.04);
	const sw = (w - gap * (STREAMS - 1)) / STREAMS;
	const s = Math.min(STREAMS - 1, Math.max(0, Math.floor(x / (sw + gap))));
	const k = Math.min(2, Math.max(0, Math.floor((y / h) * 3)));
	return s * 3 + k;
}
