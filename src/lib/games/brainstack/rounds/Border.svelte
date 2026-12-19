<!-- Country to country over land borders, to the far one: six to pick from at every stop. -->
<script lang="ts">
	import Icon from '../Icon.svelte';
	import { type Touching, hopper, walk } from '../border';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	// svelte-ignore state_referenced_locally
	const way = hopper(p.map as Touching[], p.from, p.to);
	let picks = $state<string[]>([]);
	/** Wrong picks so far, with the stop each was made at. */
	let missed = $state<string[]>([]);
	let note = $state('');
	const { trip, wrong } = $derived(walk(picks, p.from, p.to, way.touches));
	const at = $derived(trip[trip.length - 1]);
	const offer = $derived(way.offer(at, trip));

	function pick(c: string) {
		const here = at;
		if (!live || here === p.to || missed.includes(`${here}|${c}`)) return;
		picks = [...picks, c];
		set(picks, 'part');
		if (way.touches(here, c)) {
			note = '';
			sfx('move');
			if (c === p.to) submit(picks);
		} else {
			missed = [...missed, `${here}|${c}`];
			note = `${here} doesn’t touch ${c}`;
			sfx('miss');
		}
	}
	function back() {
		if (!live || trip.length < 2) return;
		picks = [...picks, ''];
		note = '';
		sfx('tick2');
		set(picks, trip.length > 1 && 'part');
	}
	function key(e: KeyboardEvent) {
		if (!live || result) return;
		const n = Number(e.key) - 1;
		if (n >= 0 && n < offer.length) pick(offer[n]);
		else if (e.key === 'Backspace') back();
	}
	const rv = $derived(result?.reveal as { way: string[] } | undefined);
</script>

<svelte:window onkeydown={key} />

<p class="ask">Get from <b>{p.from}</b> to <b>{p.to}</b></p>
<ol class="trip">
	{#each rv ? rv.way : trip as c, i (i + c)}<li class:end={c === p.to}>{c}</li>{/each}
	{#if !rv && at !== p.to}<li class="goal">{p.to}</li>{/if}
</ol>
{#if !rv}
	<div class="line">
		<p class="lead" role="status">{#if note}<span class="no">{note}</span>{:else if offer.length}Which one touches <b>{at}</b>?{:else}Nowhere new to go from <b>{at}</b>. Step back.{/if}</p>
		{#if trip.length > 1}<button type="button" class="btn plain" onclick={back} disabled={!live} aria-label="Step back"><Icon name="undo" /></button>{/if}
	</div>
	{#key at}
		<div class="options">
			{#each offer as c (c)}{@const no = missed.includes(`${at}|${c}`)}<button type="button" class="opt" class:no onclick={() => pick(c)} disabled={!live || no}>{c}</button>{/each}
		</div>
	{/key}
	{#if wrong}<p class="soft tally">{wrong} wrong {wrong === 1 ? 'pick' : 'picks'}: 10 points off each</p>{/if}
{/if}

<style>
	.ask { font-size: 21px; padding: 4px 0 12px; }
	.trip { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 6px; margin: 0 0 14px; padding: 0; list-style: none; }
	.trip li { padding: 8px 14px; border-radius: 12px; background: var(--key); color: var(--dark); font-weight: 700; animation: in 0.2s ease-out; }
	.trip li:not(:first-child)::before { content: '→'; margin-right: 8px; opacity: 0.6; }
	.trip .goal { background: none; color: var(--ink); border: 2px dashed var(--line-strong); }
	.line { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 50px; padding-bottom: 10px; }
	.line .btn { flex: none; min-height: 44px; padding: 0 16px 4px; }
	.lead { font-size: 17px; line-height: 1.3; }
	.no { font-weight: 700; color: var(--bad); }
	.options { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; animation: in 0.2s ease-out both; }
	.opt { min-height: 60px; padding: 8px 10px 11px; border: 2px solid color-mix(in srgb, var(--key) 55%, var(--panel-2)); border-radius: 18px; background: var(--panel-2); font-size: 17px; font-weight: 750; line-height: 1.15; overflow-wrap: anywhere; transition: transform 0.08s ease; }
	.opt:hover { border-color: var(--key); }
	.opt:active { transform: translateY(2px); background: var(--key); color: var(--dark); }
	.opt.no { border-color: var(--bad); background: none; color: var(--bad); text-decoration: line-through; opacity: 0.75; }
	.tally { padding-top: 10px; font-size: 14px; }
	/* Short screens: the same, a little closer together. */
	@container (max-height: 640px) {
		.ask { font-size: 18px; padding-bottom: 8px; }
		.trip { gap: 6px 5px; margin-bottom: 8px; }
		.trip li { padding: 5px 10px; font-size: 14.5px; }
		.line { min-height: 46px; padding-bottom: 6px; }
		.options { gap: 8px; }
		.opt { min-height: 48px; padding: 6px 8px 9px; font-size: 16px; }
	}
	@keyframes in { from { transform: translateX(-14px); opacity: 0; } }
</style>
