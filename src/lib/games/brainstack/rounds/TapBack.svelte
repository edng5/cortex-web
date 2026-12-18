<!-- Three beats to listen to and tap back. The pattern counts, not the exact speed. -->
<script lang="ts">
	import { onDestroy } from 'svelte';
	import { playBeats } from '../listen';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	let n = $state(0);
	let mode = $state<'start' | 'hear' | 'tap' | 'told'>('start');
	let hits = $state<number[]>([]);
	let pulse = $state(0);
	let spare = $state(true);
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
	const beat = $derived(p.beats[Math.min(n, p.beats.length - 1)] as number[]);
	function hear() {
		clear();
		mode = 'hear';
		hits = [];
		const b = playBeats(beat);
		stop = b.stop;
		beat.forEach((at) => later(() => pulse++, at + 50));
		later(() => (mode = 'tap'), beat[beat.length - 1] + 420);
	}
	function tap(at: number) {
		if (!live || result || mode !== 'tap') return;
		playBeats([0]);
		pulse++;
		hits = [...hits, Math.round(at)];
		timers.forEach(clearTimeout);
		timers = [];
		later(next, hits.length >= beat.length ? 450 : 1700);
	}
	function next() {
		goes.push(hits.map((h) => h - hits[0]));
		set([...goes], false);
		mode = 'told';
		sfx('ok');
		later(() => {
			if (n === p.beats.length - 1) return submit([...goes]);
			n++;
			hear();
		}, 1250);
	}
	const marks = $derived((result?.reveal as { marks: number[] } | undefined)?.marks);
	/** Your taps beside the real ones, both on the same line. */
	const along = (a: number[], i: number) => a.map((t) => (100 * (t - a[0])) / Math.max(1, ...[p.beats[i].at(-1), a[a.length - 1] - a[0]]));
</script>

<svelte:window onkeydown={(e) => { if (e.key === ' ' && !e.repeat && live) { e.preventDefault(); tap(e.timeStamp); } }} />

{#if marks}
	{#each p.beats as b, i (i)}
		<div class="line"><b class="num">{marks[i]}%</b><div class="track">{#each along(b, i) as x, k (k)}<i style="left: {x}%"></i>{/each}{#each along(goes[i] ?? [], i) as x, k (k)}<i class="you" style="left: {x}%"></i>{/each}</div></div>
	{/each}
	<p class="soft tip">White: the beat. Colour: your taps.</p>
{:else}
	<p class="state" class:go={mode === 'tap'}>{mode === 'tap' ? (hits.length ? `${hits.length} of ${beat.length}` : 'Tap it back') : mode === 'told' ? 'Got that' : `Beat ${n + 1} of ${p.beats.length}. Listen…`}</p>
	<div class="track big" class:hide={mode !== 'told'}>{#each along(beat, n) as x, k (k)}<i style="left: {x}%"></i>{/each}{#each along(hits, n) as x, k (k)}<i class="you" style="left: {x}%"></i>{/each}</div>
	{#key pulse}<button class="drum" class:ready={mode === 'tap'} class:beat={pulse > 0} onpointerdown={(e) => { e.preventDefault(); tap(e.timeStamp); }} aria-label="Tap the beat here"></button>{/key}
	<button class="btn plain replay" disabled={mode !== 'tap' || hits.length > 0 || !spare} onclick={() => ((spare = false), hear())}>{spare ? 'Hear it again (once)' : 'No more replays'}</button>
{/if}

<style>
	.state { text-align: center; font-size: 26px; font-weight: 800; padding: 8px 0 12px; }
	.state.go { color: var(--key); }
	.track { position: relative; flex: 1; height: 44px; margin: 0 14px; border-radius: 12px; }
	.track::before { content: ''; position: absolute; inset: 21px -8px auto; height: 2px; background: var(--quiet); }
	.track.big { flex: none; transition: opacity 0.2s; }
	.track.hide { opacity: 0; }
	.track i { position: absolute; top: 4px; width: 8px; height: 16px; margin-left: -4px; border-radius: 4px; background: var(--ink); }
	.track i.you { top: 24px; background: var(--key); }
	.drum { flex: 1; max-width: 100%; box-sizing: border-box; min-height: 200px; max-height: 340px; aspect-ratio: 1; align-self: center; margin: 10px 0; border: 14px solid var(--panel-2); border-radius: 50%; background: var(--panel); touch-action: none; }
	.drum.ready { border-color: color-mix(in srgb, var(--key) 60%, var(--panel-2)); }
	.drum.beat { animation: hit 0.18s ease-out; }
	.replay { align-self: center; min-height: 44px; font-size: 15px; }
	.replay:disabled { opacity: 0.45; }
	.line { display: flex; align-items: center; gap: 12px; padding: 10px 14px; margin-bottom: 8px; border-radius: 14px; background: var(--panel); }
	.line b { width: 48px; }
	.tip { text-align: center; font-size: 14px; }
	@keyframes hit { 0% { background: var(--key); transform: scale(0.96); } }
</style>
