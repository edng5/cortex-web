<!-- Hear a note, then slide your own until the two are the same. Three of them. -->
<script lang="ts">
	import { onDestroy } from 'svelte';
	import Icon from '../Icon.svelte';
	import { holdNote, playNotes } from '../listen';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, act, submit, sfx }: RoundProps = $props();
	let got = $state<number[]>([]);
	let mine = $state<number | null>(null);
	let hearing = $state(false);
	let el = $state<HTMLElement>();
	let held: ReturnType<typeof holdNote> | null = null;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let stop = () => {};
	const at = $derived(Math.min(got.length, p.notes.length - 1));
	const span = $derived(p.hi - p.lo);
	const let_go = () => {
		held?.stop();
		held = null;
	};
	onDestroy(() => {
		clearTimeout(timer);
		let_go();
		stop();
	});
	$effect(() => {
		// The note to match plays by itself when its turn comes.
		if (live && !result && got.length <= at) hear(p.notes[at]);
		if (result) let_go();
	});
	function hear(m: number) {
		let_go();
		stop();
		hearing = true;
		stop = playNotes([[m, 0, 1000]], true).stop;
		clearTimeout(timer);
		timer = setTimeout(() => (hearing = false), 1050);
	}
	function slide(e: PointerEvent) {
		const b = el!.getBoundingClientRect();
		const m = p.lo + span * Math.max(0, Math.min(1, (e.clientX - b.left) / b.width));
		mine = m;
		if (!held) {
			stop();
			held = holdNote(m);
		} else held.to(m);
		set([...got, m], false);
	}
	function nudge(by: number) {
		if (!live || result) return;
		mine = Math.max(p.lo, Math.min(p.hi, (mine ?? p.lo + span / 2) + by));
		stop();
		stop = playNotes([[mine, 0, 320]], true).stop;
		set([...got, mine], false);
	}
	function next() {
		if (mine === null) return;
		const all = [...got, mine];
		sfx('lock');
		if (all.length === p.notes.length) return submit(all);
		got = all;
		mine = null;
	}
	$effect(() => {
		act(live && mine !== null ? { label: at === p.notes.length - 1 ? 'That’s the one' : 'Next note', run: next } : null);
	});
	function key(e: KeyboardEvent) {
		if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
		e.preventDefault();
		nudge(e.key === 'ArrowLeft' ? -0.12 : 0.12);
	}
	const marks = $derived((result?.reveal as { marks: number[] } | undefined)?.marks);
	const x = (m: number) => (100 * (m - p.lo)) / span;
</script>

<svelte:window onkeydown={key} onpointerup={let_go} onpointercancel={let_go} />

{#if marks}
	{#each p.notes as m, i (i)}
		<div class="line"><b class="num">{marks[i]}</b><div class="rail small"><i style="left: {x(m)}%"></i>{#if got[i] ?? (i === got.length ? mine : null)}<i class="you" style="left: {x((got[i] ?? mine)!)}%"></i>{/if}</div></div>
	{/each}
	<p class="soft tip">White: the note. Colour: yours.</p>
{:else}
	<p class="state">Note {at + 1} of {p.notes.length}</p>
	<button class="btn plain target" class:hearing onclick={() => hear(p.notes[at])}><Icon name="sound" size={24} /> {hearing ? 'Listen…' : 'Hear the note again'}</button>
	<p class="soft tip">Now find it. Hold and slide:</p>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="rail" bind:this={el} onpointerdown={(e) => { if (live) { el!.setPointerCapture(e.pointerId); slide(e); } }} onpointermove={(e) => held && slide(e)}>
		{#if mine !== null}<i class="you" style="left: {x(mine)}%"></i>{/if}
		<span class="low">low</span><span class="high">high</span>
	</div>
	<div class="fine">
		<button class="btn plain" onclick={() => nudge(-0.12)} disabled={!live}>A touch lower</button>
		<button class="btn plain" onclick={() => nudge(0.12)} disabled={!live}>A touch higher</button>
	</div>
{/if}

<style>
	.state { text-align: center; font-size: 22px; font-weight: 800; padding: 10px 0 14px; }
	.target { align-self: center; min-height: 76px; padding: 0 30px 4px; }
	.target.hearing { color: var(--key); }
	.tip { text-align: center; font-size: 15px; padding: 18px 0 10px; }
	.rail { position: relative; flex: 1; min-height: 130px; max-height: 210px; border-radius: 24px; background: linear-gradient(90deg, var(--panel), color-mix(in srgb, var(--key) 42%, var(--panel))); touch-action: none; cursor: ew-resize; user-select: none; }
	.rail i { position: absolute; top: 8px; bottom: 8px; width: 10px; margin-left: -5px; border-radius: 5px; background: var(--ink); }
	.rail i.you { background: var(--key); }
	.rail.small { flex: 1; min-height: 34px; height: 34px; border-radius: 10px; }
	.rail.small i { top: 4px; bottom: 18px; }
	.rail.small i.you { top: 18px; bottom: 4px; }
	.low, .high { position: absolute; bottom: 10px; left: 16px; font-size: 14px; color: var(--soft); pointer-events: none; }
	.high { left: auto; right: 16px; color: var(--ink); }
	.fine { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; }
	.fine .btn { min-height: 46px; font-size: 15px; padding: 0 8px 3px; }
	.line { display: flex; align-items: center; gap: 12px; padding: 10px 14px; margin-bottom: 8px; border-radius: 14px; background: var(--panel); }
	.line b { width: 40px; }
</style>
