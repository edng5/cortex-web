<!-- Hear a melody on five pads, then play it back. A note longer each time; one slip is forgiven. -->
<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { ping, playNotes } from '../listen';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	const GAP = 430;
	const COLS = ['--knowledge', '--sound', '--logic', '--eye', '--words'];
	let len = $state(untrack(() => p.from as number));
	let mode = $state<'start' | 'hear' | 'play' | 'told'>('start');
	let lit = $state(-1);
	let taps = $state<number[]>([]);
	let slips = $state(0);
	let told = $state('');
	const goes: number[][] = [];
	let timers: ReturnType<typeof setTimeout>[] = [];
	let stop = () => {};
	const later = (f: () => void, ms: number) => timers.push(setTimeout(f, ms));
	const clear = () => {
		timers.forEach(clearTimeout);
		timers = [];
		stop();
	};
	onDestroy(clear);
	$effect(() => {
		if (live && mode === 'start') hear();
		if (result) clear();
	});
	function hear() {
		clear();
		mode = 'hear';
		taps = [];
		const seq = p.seq.slice(0, len) as number[];
		stop = playNotes(seq.map((k, i) => [p.pads[k], i * GAP, GAP - 60])).stop;
		seq.forEach((k, i) => {
			later(() => (lit = k), i * GAP + 40);
			later(() => (lit = -1), i * GAP + GAP - 110);
		});
		later(() => (mode = 'play'), seq.length * GAP);
	}
	function hit(k: number) {
		if (!live || result || mode !== 'play') return;
		ping(p.pads[k]);
		lit = k;
		later(() => (lit = -1), 170);
		taps = [...taps, k];
		const right = taps.every((v, i) => v === p.seq[i]);
		if (right && taps.length < len) return;
		// A wrong note ends the go there and then (sent as a full one, so it's marked the same).
		goes.push(right ? taps : [...taps, ...Array(Math.max(0, len - taps.length)).fill(-1)]);
		set([...goes], false);
		mode = 'told';
		if (right) {
			told = len === p.seq.length ? 'All of it!' : 'Yes! One more note…';
			later(() => sfx('good'), 260);
			if (len === p.seq.length) return void later(() => submit([...goes]), 900);
			len++;
		} else {
			slips++;
			told = slips > 1 ? 'That’s two slips' : 'Not quite. Listen again';
			sfx('miss');
			if (slips > 1) return void later(() => submit([...goes]), 900);
		}
		later(hear, 1150);
	}
	function key(e: KeyboardEvent) {
		const k = Number(e.key) - 1;
		if (e.repeat || !(k >= 0 && k < 5)) return;
		e.preventDefault();
		hit(k);
	}
</script>

<svelte:window onkeydown={key} />

<p class="state" class:go={mode === 'play'}>{mode === 'play' ? 'Your turn' : mode === 'told' ? told : 'Listen…'}</p>
<div class="notes" aria-hidden="true">{#each Array(len) as _, i (i)}<i class:on={mode === 'play' && i < taps.length}></i>{/each}</div>
<div class="pads">
	{#each p.pads as _, k (k)}<button class:lit={lit === k} style="--c: var({COLS[k]}); height: {62 + k * 9.5}%" onpointerdown={(e) => { e.preventDefault(); hit(k); }} onclick={(e) => e.detail === 0 && hit(k)} aria-label="Pad {k + 1}"></button>{/each}
</div>
<p class="soft tip">{result ? `The whole melody had ${p.seq.length} notes.` : slips ? 'One slip used. The next one ends it.' : 'One slip is forgiven.'}</p>

<style>
	.state { text-align: center; font-size: 26px; font-weight: 800; padding: 8px 0 6px; }
	.state.go { color: var(--key); }
	.notes { display: flex; justify-content: center; gap: 8px; padding-bottom: 16px; }
	.notes i { width: 14px; height: 14px; border-radius: 5px; background: var(--panel-2); }
	.notes i.on { background: var(--key); }
	.pads { flex: 1; min-height: 220px; max-height: 380px; display: flex; align-items: flex-end; gap: 10px; width: min(100%, 420px); margin: 0 auto; }
	button { flex: 1; border: 0; border-radius: 18px; background: color-mix(in srgb, var(--c) 52%, var(--panel)); box-shadow: inset 0 -8px 0 rgba(0, 0, 0, 0.2); touch-action: none; transition: background 0.1s; }
	button.lit { background: var(--c); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.2), 0 0 0 4px var(--ink); }
	.tip { text-align: center; font-size: 14px; padding-top: 12px; }
</style>
