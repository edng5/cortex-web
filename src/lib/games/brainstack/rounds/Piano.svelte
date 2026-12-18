<!-- Hear a tune of a few notes, then play it back on a piano. The first key is shown. -->
<script lang="ts">
	import { onDestroy } from 'svelte';
	import Icon from '../Icon.svelte';
	import { playNotes } from '../listen';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, act, submit, sfx }: RoundProps = $props();
	const GAP = 520;
	const WHITE = [60, 62, 64, 65, 67, 69, 71, 72], BLACK = [61, 63, 66, 68, 70];
	const NAMES = 'C.D.EF.G.A.B';
	const name = (m: number) => (NAMES[m % 12] === '.' ? `${NAMES[(m - 1) % 12]}♯` : NAMES[m % 12]);
	const KEYS: Record<string, number> = { a: 60, w: 61, s: 62, e: 63, d: 64, f: 65, t: 66, g: 67, y: 68, h: 69, u: 70, j: 71, k: 72 };
	const tunes = $derived(p.tunes as number[][]);
	let done = $state<number[][]>([]);
	let mine = $state<number[]>([]);
	let mode = $state<'start' | 'hear' | 'play' | 'told'>('start');
	/** The note being played to you (which one, not which key: that's for your ears). */
	let beat = $state(-1);
	let lit = $state(0);
	let replay = $state(-1);
	const at = $derived(Math.min(done.length, tunes.length - 1));
	const tune = $derived(tunes[at]);
	let timers: ReturnType<typeof setTimeout>[] = [];
	let stop = () => {};
	const later = (f: () => void, ms: number) => timers.push(setTimeout(f, ms));
	function hush() {
		timers.forEach(clearTimeout);
		timers = [];
		stop();
		beat = -1;
	}
	onDestroy(hush);
	$effect(() => {
		if (live && mode === 'start') hear();
		if (result) hush();
	});
	const ring = (notes: number[]) => (stop = playNotes(notes.map((m, i) => [m, i * GAP, GAP - 40]), 'piano').stop);
	function hear() {
		hush();
		mode = 'hear';
		ring(tune);
		tune.forEach((_, i) => later(() => (beat = i), i * GAP + 40));
		later(() => {
			beat = -1;
			mode = 'play';
		}, tune.length * GAP);
	}
	function hit(m: number) {
		if (!live || result || mode === 'told' || mine.length >= tune.length) return;
		// (Starting to play cuts the listening short.)
		if (mode === 'hear') hush();
		mode = 'play';
		playNotes([[m, 0, 420]], 'piano');
		lit = m;
		later(() => (lit = 0), 160);
		mine = [...mine, m];
		set([...done, mine], 'part');
	}
	function undo() {
		mine = mine.slice(0, -1);
		sfx('tick2');
		set([...done, mine], 'part');
	}
	const mark = (want: number, got: number | undefined) => (got === want ? 'good' : got !== undefined && Math.abs(got - want) <= 2 ? 'near' : 'bad');
	/** Show how it went for a moment, then on to the next. */
	function next() {
		hush();
		mode = 'told';
		const all = [...done, mine];
		sfx(mine.every((m, i) => m === tune[i]) ? 'good' : 'lock');
		later(() => {
			if (all.length === tunes.length) return submit(all);
			done = all;
			mine = [];
			mode = 'start';
		}, 1300);
	}
	$effect(() => {
		act(live && mode === 'play' && mine.length === tune.length ? { label: at === tunes.length - 1 ? 'Lock it in' : 'Next tune', run: next } : null);
	});
	function key(e: KeyboardEvent) {
		if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
		const m = KEYS[e.key.toLowerCase()];
		if (m) hit(m);
		else if (e.key === 'Backspace' && mine.length && mode === 'play') undo();
	}
	const all = $derived(result ? tunes.map((t, i) => ({ t, got: (i < done.length ? done[i] : mine) ?? [] })) : []);
</script>

<svelte:window onkeydown={key} />

{#snippet row(label: string, notes: number[], n: number, look: (m: number, k: number) => string)}
	<div class="line">
		<button class="hear" onclick={() => { hush(); replay = n; ring(notes); later(() => (replay = -1), notes.length * GAP); }} aria-label="Hear it: {label}"><Icon name={replay === n ? 'sound' : 'play'} size={18} /></button>
		<span class="who soft">{label}</span>
		<div class="slots small">{#each notes as m, k (k)}<i class={look(m, k)}>{name(m)}</i>{/each}</div>
	</div>
{/snippet}

{#if result}
	{#each all as x, i (i)}
		{@render row('The tune', x.t, 2 * i, () => 'given')}
		{#if x.got.length}{@render row('You', x.got, 2 * i + 1, (m, k) => (k ? mark(x.t[k], m) : 'given'))}{/if}
	{/each}
	<p class="soft tip">Green: right. Yellow: a key away. Press play to hear them.</p>
{:else}
	<p class="state" class:go={mode === 'play'}>{mode === 'hear' ? 'Listen…' : mode === 'told' ? (mine.every((m, i) => m === tune[i]) ? 'Perfect!' : `${mine.filter((m, i) => m === tune[i]).length} of ${tune.length}`) : mine.length === tune.length ? 'Happy with it?' : 'Play it back'}</p>
	<div class="slots" aria-label="{mine.length} of {tune.length} notes played">
		{#each tune as m, i (i)}<i class={mode === 'told' ? mark(m, mine[i]) : ''} class:on={i < mine.length} class:beat={beat === i}>{i < mine.length ? name(mine[i]) : ''}</i>{/each}
	</div>
	<div class="tools">
		<button class="btn plain" onclick={hear} disabled={!live || mode === 'told'}><Icon name="second" size={18} /> Hear it again</button>
		<button class="btn plain" onclick={undo} disabled={!live || !mine.length || mode === 'told'}><Icon name="undo" size={18} /> Undo</button>
	</div>
	<div class="piano" role="group" aria-label="Piano keys">
		{#each WHITE as m (m)}<button class="white" class:lit={lit === m} class:first={!mine.length && m === tune[0] && mode !== 'told'} onpointerdown={(e) => { e.preventDefault(); hit(m); }} onclick={(e) => e.detail === 0 && hit(m)} aria-label={NAMES[m % 12]}><span>{NAMES[m % 12]}</span></button>{/each}
		{#each BLACK as m (m)}<button class="black" class:lit={lit === m} style="left: {(WHITE.filter((w) => w < m).length / 8) * 100}%" onpointerdown={(e) => { e.preventDefault(); hit(m); }} onclick={(e) => e.detail === 0 && hit(m)} aria-label="{NAMES[(m - 1) % 12]} sharp"></button>{/each}
	</div>
	<p class="soft tip">It starts on the marked key.</p>
{/if}

<style>
	.state { text-align: center; font-size: 26px; font-weight: 800; padding: 6px 0 10px; }
	.state.go { color: var(--key); }
	.slots { display: flex; justify-content: center; gap: 6px; padding-bottom: 14px; }
	.slots i { display: grid; place-items: center; width: min(40px, 10.4cqw); aspect-ratio: 1; border-radius: 11px; background: var(--panel-2); font-style: normal; font-weight: 800; font-size: 16px; transition: transform 0.12s; }
	.slots i.on { background: var(--key); color: var(--dark); }
	.slots i.beat { background: var(--ink); transform: scale(1.16); }
	.slots i.good { background: var(--good); color: var(--dark); }
	.slots i.near { background: var(--knowledge); color: var(--dark); }
	.slots i.bad { background: var(--bad); color: var(--dark); }
	.slots i.given { background: var(--quiet); }
	.slots.small { flex: 1; min-width: 0; justify-content: flex-start; gap: 4px; padding: 0; }
	.slots.small i { flex: 0 1 32px; width: auto; min-width: 0; border-radius: 9px; font-size: 14px; }
	.tools { display: grid; grid-template-columns: 3fr 2fr; gap: 10px; width: min(100%, 460px); margin: 0 auto 14px; }
	.tools .btn { min-height: 46px; padding: 0 8px 3px; font-size: 15px; white-space: nowrap; }
	.piano { position: relative; flex: 1; display: flex; gap: 3px; width: min(100%, 460px); min-height: 190px; max-height: 300px; margin: 0 auto; touch-action: none; user-select: none; }
	.white { flex: 1; display: flex; align-items: flex-end; justify-content: center; padding: 0 0 12px; border: 0; border-radius: 6px 6px 12px 12px; background: linear-gradient(#d9dbe2, #f7f8fb 22%); color: #5b5e6a; font-size: 15px; font-weight: 750; box-shadow: inset 0 -7px 0 #c3c6d0; touch-action: none; }
	.white.first { background: linear-gradient(color-mix(in srgb, var(--key) 55%, #fff), #f7f8fb 30%, color-mix(in srgb, var(--key) 70%, #fff)); }
	.white.lit { background: var(--key); color: var(--dark); box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.2); }
	.black { position: absolute; top: 0; width: 8.2%; height: 60%; margin-left: -4.1%; padding: 0; border: 0; border-radius: 4px 4px 9px 9px; background: linear-gradient(#33353e, #121317 80%); box-shadow: inset 0 -8px 0 #3d404b, 0 3px 6px rgba(0, 0, 0, 0.5); touch-action: none; }
	.black.lit { background: var(--key); }
	.tip { text-align: center; font-size: 14px; padding-top: 10px; }
	.line { display: flex; align-items: center; gap: 10px; padding: 9px 12px; margin-bottom: 8px; border-radius: 14px; background: var(--panel); }
	.who { flex: none; width: 58px; font-size: 13px; font-weight: 650; }
	.hear { display: grid; place-items: center; flex: none; width: 38px; height: 38px; border: 0; border-radius: 12px; background: var(--quiet); color: var(--ink); }
</style>
