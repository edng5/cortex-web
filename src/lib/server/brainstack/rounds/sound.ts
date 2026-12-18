// Auditory: rounds that have to be heard. Melodies and beats are sent as notes and played by the page;
// the recordings come from data/brainstack/sounds, under names that say nothing about what they are.
import type { Note } from '$lib/games/brainstack/types';
import { TUNES } from '../data/quiz';
import SOUNDS from '../data/sounds.json';
import { type Ask, type Makers, type SeriesSecret, askAll, clamp, hash, lastTwo, list, num, outOfFour, outOfTwo, scoreSeries, shipped, unused } from '../kit';
import { midi } from './speed';

interface Clip { id: string; kind: string; name: string; secs: number }
const CLIPS = SOUNDS as Clip[];
export const clipIds = new Set(CLIPS.map((c) => c.id));

/** Too much alike to ask anyone to choose between. */
const ALIKE = [['Sheep', 'Goat'], ['Violin', 'Cello'], ['Chainsaw', 'Motorcycle', 'Lawn mower'], ['Telephone', 'Alarm clock', 'Doorbell'], ['Steam whistle', 'Steam engine', 'Foghorn'], ['Rain', 'Ocean waves', 'Toilet flush'], ['Owl', 'Dove', 'Cuckoo', 'Loon'], ['Trumpet', 'French horn'], ['Kalimba', 'Music box', 'Xylophone'], ['Crow', 'Seagull', 'Peacock'], ['Church bells', 'Gong'], ['Harmonica', 'Accordion'], ['Sewing machine', 'Ticking clock']];
const alike = (a: string, b: string) => ALIKE.some((g) => g.includes(a) && g.includes(b));

/** A tune's notes with their times. */
export function score(t: (typeof TUNES)[number]): Note[] {
	const beat = 60_000 / t.bpm;
	let at = 0;
	const out: Note[] = [];
	for (const x of t.notes.split(' ')) {
		const [n, len = '1'] = x.split(':'), ms = beat * Number(len);
		if (n !== 'r') out.push([midi(n), Math.round(at), Math.round(ms)]);
		at += ms;
	}
	return out;
}
/** Five pads, a happy scale: whatever is played sounds like a tune. */
const PADS = ['C4', 'E4', 'G4', 'A4', 'C5'].map(midi);
const BEATS = [
	[[0, 2, 4, 6], [0, 2, 3, 4, 6], [0, 1, 2, 4, 6], [0, 3, 4, 6], [0, 2, 4, 5, 6]],
	[[0, 2, 3, 4, 6, 7, 8], [0, 1, 2, 4, 5, 6, 8], [0, 3, 4, 6, 8], [0, 2, 3, 5, 6, 8], [0, 1, 4, 5, 8]],
	[[0, 3, 4, 6, 7, 8, 10, 12], [0, 2, 3, 5, 6, 8, 9, 12], [0, 1, 3, 4, 6, 8, 11, 12], [0, 3, 6, 8, 10, 11, 12]]
];
const ECHO = [0, 22, 40, 57, 73, 87, 100];

export const sound: Makers = {
	echo: {
		make(r) {
			const seq: number[] = [];
			while (seq.length < 8) {
				const k = r.int(0, 4);
				if (!(seq.at(-1) === k && (seq.at(-2) === k || r.chance(0.6)))) seq.push(k);
			}
			return { key: hash(seq.join()), pub: { seq, pads: PADS, from: 3 }, secret: { seq } };
		},
		score(s: { seq: number[] }, answer) {
			// Each go in turn: right moves it on a note, and one slip is forgiven.
			let len = 3, slips = 0, done = 0;
			for (const go of list(answer, 12)) {
				const a = list(go, 8).map(num);
				if (a.length === len && a.every((v, i) => v === s.seq[i])) {
					done++;
					len++;
				} else if (++slips > 1) break;
				if (done === 6) break;
			}
			return { base: ECHO[done], you: done ? `${done + 2} notes` : 'No melodies', best: '8 notes', noSpeed: true, reveal: {} };
		},
		hint: (s: { seq: number[] }) => `The last two pads are ${s.seq[6] + 1} and ${s.seq[7] + 1}, counting from the left.`
	},
	playback: {
		make(r) {
			// White keys only, mostly a step at a time, from and to somewhere that sounds like home.
			const WHITE = [60, 62, 64, 65, 67, 69, 71, 72];
			const tune = (n: number) => {
				for (;;) {
					const way = [r.pick([0, 2, 4])];
					while (way.length < n) {
						const step = r.pick(n < 8 ? [-2, -1, -1, 1, 1, 2] : [-3, -2, -1, -1, 0, 1, 1, 2, 3]), to = way.at(-1)! + step;
						if (to >= 0 && to < 8 && !(step === 0 && way.at(-1) === way.at(-2))) way.push(to);
					}
					if ([0, 2, 4, 7].includes(way.at(-1)!) && new Set(way).size >= Math.min(4, n - 1)) return way.map((k) => WHITE[k]);
				}
			};
			// One tune, of four to eight notes: longer ones a little more often.
			const tunes = [tune(r.pick([4, 5, 6, 6, 7, 7, 8, 8]))];
			return { key: hash(tunes.join('|')), pub: { tunes }, secret: { tunes } };
		},
		score(s: { tunes: number[][] }, answer) {
			const got = list(answer, 3).map((x) => list(x, 8).map(num));
			// The first note is given. A key away is worth half.
			const marks = s.tunes.map((t, i) => t.map((m, k) => (k === 0 ? 0 : got[i]?.[k] === m ? 1 : typeof got[i]?.[k] === 'number' && Math.abs(got[i][k]! - m) <= 2 ? 0.5 : 0)));
			const all = s.tunes.reduce((a, t) => a + t.length - 1, 0), sum = marks.flat().reduce((a: number, b) => a + b, 0), right = marks.flat().filter((m) => m === 1).length;
			// (Holding down one key picks up a few notes by luck.)
			return { base: Math.round(100 * Math.max(0, (sum / all - 0.1) / 0.9)), you: `${right} of ${all} notes`, best: `All ${all}`, note: sum > right ? 'A key away counts for half.' : undefined, noSpeed: true, reveal: {} };
		},
		hint: (s: { tunes: number[][] }) => `It ends ${s.tunes.at(-1)!.slice(-2).map((m) => 'C.D.EF.G.A.B'[m % 12]).join(', ')}.`
	},
	soundid: {
		ready: () => CLIPS.length >= 25 && shipped('sounds'),
		make(r, used) {
			const asks = unused(r, CLIPS, (c) => c.id, used, 5).map((c): Ask => {
				const same = CLIPS.filter((x) => x.kind === c.kind && x.id !== c.id && !alike(x.name, c.name)).map((x) => x.name);
				return { right: c.name, wrong: r.sample(same, 3), key: c.id, show: { clip: c.id } };
			});
			return askAll(r, asks, { q: 'What’s that sound?', credit: 'Recordings from Wikimedia Commons' });
		},
		score: (s: SeriesSecret, answer) => scoreSeries(s, answer, outOfFour),
		hint: lastTwo
	},
	tune: {
		make(r, used) {
			const asks = unused(r, TUNES, (t) => hash(t.name), used, 5).map((t): Ask => ({ right: t.name, wrong: r.sample(TUNES.filter((x) => x !== t).map((x) => x.name), 3), key: hash(t.name), show: { notes: score(t) } }));
			return askAll(r, asks, { q: 'Which tune is this?' });
		},
		score: (s: SeriesSecret, answer) => scoreSeries(s, answer, outOfFour),
		hint: lastTwo
	},
	highlow: {
		make(r) {
			// In hundredths of a semitone: an easy step first, down to a hair's breadth.
			const asks = [400, 200, 100, 70, 50, 36, 26, 18].map((c): Ask => {
				const a = r.int(60, 74), up = r.chance(0.5), b = a + ((up ? 1 : -1) * c) / 100;
				return { right: up ? 'Higher' : 'Lower', wrong: [], fixed: ['Lower', 'Higher'], key: '', show: { notes: [[a, 0, 520], [b, 720, 520]], plain: true } };
			});
			return { ...askAll(r, asks, { q: 'Is the second note…' }), key: hash(JSON.stringify(asks)) };
		},
		score: (s: SeriesSecret, answer) => scoreSeries(s, answer, outOfTwo),
		hint: (s: SeriesSecret) => `The last one is ${s.right[7] ? 'higher' : 'lower'}, and the one before is ${s.right[6] ? 'higher' : 'lower'}.`
	},
	tapback: {
		make(r) {
			const unit = [250, 220, 200], beats = BEATS.map((set, i) => r.pick(set).map((b) => b * unit[i]));
			return { key: hash(JSON.stringify(beats)), pub: { beats }, secret: { beats } };
		},
		score(s: { beats: number[][] }, answer) {
			const got = list(answer, 3).map((x) => list(x, 30).map(num).filter((v): v is number => v !== null));
			const marks = s.beats.map((want, i) => {
				const g = got[i] ?? [];
				if (g.length < 3) return 0;
				const off = g.map((v) => v - g[0]), all = want.at(-1)!;
				// A little fast or slow overall is fine: it's the pattern that counts.
				const pace = off.length === want.length && off.at(-1)! > 0 ? clamp(all / off.at(-1)!, 0.8, 1.25) : 1;
				const miss = want.map((w) => Math.min(...off.map((v) => Math.abs(v * pace - w))));
				const err = miss.reduce((a, b) => a + Math.min(b, 400), 0) / want.length + 45 * Math.abs(off.length - want.length);
				return clamp(Math.round(100 * Math.exp(-Math.max(0, err - 22) / 85)));
			});
			return { base: Math.round(marks.reduce((a, b) => a + b, 0) / 3), you: marks.map((m) => `${m}%`).join(' · '), best: 'Every tap on the beat', noSpeed: true, reveal: { marks } };
		},
		hint: (s: { beats: number[][] }) => `The beats have ${s.beats.map((b) => b.length).join(', ')} taps.`
	},
	tuneup: {
		make(r) {
			const notes = r.sample([58.4, 59.7, 61.2, 62.6, 64.1, 65.5, 66.8, 68.3, 69.6], 3);
			return { key: hash(notes.join()), pub: { notes, lo: 57, hi: 71 }, secret: { notes } };
		},
		score(s: { notes: number[] }, answer) {
			const got = list(answer, 3).map(num);
			const off = s.notes.map((n, i) => (got[i] === null || got[i] === undefined ? null : Math.abs(got[i]! - n) * 100));
			const marks = off.map((d) => (d === null ? 0 : d <= 12 ? 100 : clamp(Math.round(100 * Math.exp(-(d - 12) / 130)))));
			return { base: Math.round(marks.reduce((a, b) => a + b, 0) / 3), you: off.map((d) => (d === null ? '–' : d <= 12 ? 'spot on' : `${(d / 100).toFixed(1)} off`)).join(' · '), best: 'All three spot on', note: off.some((d) => d !== null) ? 'Measured in semitones: the step from one piano key to the next.' : undefined, reveal: { marks } };
		},
		hint: (s: { notes: number[] }) => `From the left, they’re about ${s.notes.map((n) => `${Math.round(((n - 57) / 14) * 10) * 10}%`).join(', ')} of the way along.`
	}
};
