// Playing what a round is about: melodies on a music box, plain tones, beats, recordings, and a note
// that can be slid up and down. Everything goes through the games' own sound, so muting works.
import { gameAudio } from '$lib/games/audio.svelte';
import type { Note } from './types';

export interface Playing { stop: () => void; ms: number }
const none: Playing = { stop: () => {}, ms: 0 };
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** One note, starting in `at` seconds: a music box's ping, a plain steady tone, or a piano. */
function voice(ctx: AudioContext, to: AudioNode, m: number, at: number, secs: number, how: boolean | 'piano') {
	const plain = how === true;
	const t = ctx.currentTime + at, g = ctx.createGain();
	g.connect(to);
	g.gain.setValueAtTime(0.0001, t);
	if (plain) {
		g.gain.linearRampToValueAtTime(0.5, t + 0.02);
		g.gain.setValueAtTime(0.5, t + secs - 0.05);
		g.gain.linearRampToValueAtTime(0.0001, t + secs);
	} else {
		g.gain.exponentialRampToValueAtTime(0.75, t + 0.006);
		g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.5, secs * 1.8));
	}
	const end = t + (plain ? secs : Math.max(0.5, secs * 1.8)) + 0.05;
	for (const [k, level] of plain ? [[1, 1]] : how === 'piano' ? [[1, 1], [2, 0.5], [3, 0.24], [4.01, 0.15], [5.02, 0.07]] : [[1, 1], [2, 0.28], [4.02, 0.1]]) {
		const o = ctx.createOscillator(), v = ctx.createGain();
		o.type = plain || k > 1 ? 'sine' : 'triangle';
		o.frequency.value = hz(m) * k;
		v.gain.value = level;
		o.connect(v).connect(g);
		o.start(t);
		o.stop(end);
	}
}
/** A bus of its own, so it can be stopped whatever is still to come. */
function bus() {
	const l = gameAudio.line();
	if (!l) return null;
	const g = l.ctx.createGain();
	g.connect(l.out);
	const stop = () => {
		g.gain.setTargetAtTime(0, l.ctx.currentTime, 0.02);
		setTimeout(() => g.disconnect(), 200);
	};
	return { ctx: l.ctx, g, stop };
}

export function playNotes(notes: Note[], how: boolean | 'piano' = false): Playing {
	const b = bus();
	if (!b) return none;
	for (const [m, at, ms] of notes) voice(b.ctx, b.g, m, 0.06 + at / 1000, ms / 1000, how);
	const last = notes[notes.length - 1];
	return { stop: b.stop, ms: last ? last[1] + last[2] + 60 : 0 };
}
export const ping = (m: number) => void playNotes([[m, 0, 350]]);

/** A woodblock on each beat (milliseconds from the start). */
export function playBeats(beats: number[]): Playing {
	const b = bus();
	if (!b) return none;
	for (const at of beats) {
		const t = b.ctx.currentTime + 0.06 + at / 1000, o = b.ctx.createOscillator(), g = b.ctx.createGain();
		o.type = 'triangle';
		o.frequency.setValueAtTime(980, t);
		o.frequency.exponentialRampToValueAtTime(420, t + 0.07);
		g.gain.setValueAtTime(0.0001, b.ctx.currentTime);
		g.gain.setValueAtTime(0.9, t);
		g.gain.exponentialRampToValueAtTime(0.0005, t + 0.12);
		o.connect(g).connect(b.g);
		o.start(t);
		o.stop(t + 0.14);
	}
	return { stop: b.stop, ms: beats[beats.length - 1] + 200 };
}

const clips = new Map<string, Promise<AudioBuffer>>();
/** Fetch a recording ahead of time (kept, so playing it again is instant). */
export function loadClip(id: string): Promise<AudioBuffer> | null {
	const l = gameAudio.line();
	if (!l) return null;
	let c = clips.get(id);
	if (!c) {
		c = fetch(`/api/brainstack/clip?id=${id}`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('No sound')))).then((d) => l.ctx.decodeAudioData(d));
		c.catch(() => clips.delete(id));
		clips.set(id, c);
	}
	return c;
}
export async function playClip(id: string): Promise<Playing> {
	const buf = await loadClip(id), b = bus();
	if (!buf || !b) return none;
	// Recordings vary a lot: bring them all to about the same loudness, and skip a quiet lead-in.
	const d = buf.getChannelData(0), bit = Math.round(buf.sampleRate / 10), loud: number[] = [];
	for (let i = 0; i + bit <= d.length; i += bit) {
		let top = 0;
		for (let k = i; k < i + bit; k += 4) top = Math.max(top, Math.abs(d[k]));
		loud.push(top);
	}
	const top = Math.max(0.01, ...loud), first = Math.max(0, loud.findIndex((v) => v > top * 0.2) / 10 - 0.2), from = buf.duration - first >= 2 ? first : 0;
	const src = b.ctx.createBufferSource(), v = b.ctx.createGain(), t = b.ctx.currentTime, end = buf.duration - from, level = Math.min(12, 1 / top);
	src.buffer = buf;
	v.gain.setValueAtTime(level, t);
	v.gain.setValueAtTime(level, t + Math.max(0, end - 0.4));
	v.gain.linearRampToValueAtTime(0, t + end);
	src.connect(v).connect(b.g);
	src.start(t, from);
	return { stop: b.stop, ms: end * 1000 };
}

/** A note that keeps sounding while it's moved about. */
export function holdNote(m: number): { to: (m: number) => void; stop: () => void } {
	const b = bus();
	if (!b) return { to: () => {}, stop: () => {} };
	const o = b.ctx.createOscillator(), g = b.ctx.createGain();
	o.type = 'sine';
	o.frequency.value = hz(m);
	g.gain.value = 0;
	g.gain.setTargetAtTime(0.5, b.ctx.currentTime, 0.015);
	o.connect(g).connect(b.g);
	o.start();
	return {
		to: (n) => o.frequency.setTargetAtTime(hz(n), b.ctx.currentTime, 0.008),
		stop: () => {
			g.gain.setTargetAtTime(0, b.ctx.currentTime, 0.03);
			o.stop(b.ctx.currentTime + 0.2);
			setTimeout(() => b.g.disconnect(), 400);
		}
	};
}
