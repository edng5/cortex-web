<!-- Country to country over land borders, to the far one. -->
<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '../Icon.svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	type C = [string, string[], string[], [number, number]];
	// svelte-ignore state_referenced_locally
	const byName = new Map<string, C>((p.map as C[]).map((c) => [c[0], c]));
	let trip = $state<string[]>([]);
	let typed = $state('');
	let note = $state('');
	let box = $state<HTMLInputElement>();
	onMount(() => box?.focus({ preventScroll: true }));
	const at = $derived(trip[trip.length - 1] ?? p.from);
	const plain = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f’'`.]/g, '').toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^the /, '');
	const matches = $derived.by(() => {
		const t = plain(typed);
		if (t.length < 2) return [];
		return (p.map as C[]).filter((c) => c[2].some((f) => f.startsWith(t)) || plain(c[0]).startsWith(t)).map((c) => c[0]).slice(0, 4);
	});
	function go(name: string | undefined) {
		if (!live) return;
		typed = '';
		if (name === at) return;
		if (!name || !byName.get(at)![1].includes(name)) {
			note = name ? `${at} doesn’t touch ${name}` : 'No country by that name';
			return sfx('miss');
		}
		trip = [...trip, name];
		note = '';
		sfx('move');
		set(trip, 'part');
		if (name === p.to) submit(trip);
		box?.focus({ preventScroll: true });
	}
	const rv = $derived(result?.reveal as { way: string[] } | undefined);
</script>

<p class="ask">Get from <b>{p.from}</b> to <b>{p.to}</b></p>
<ol class="trip">
	{#each rv ? rv.way : [p.from, ...trip] as c, i (i + c)}<li class:end={c === p.to}>{c}</li>{/each}
	{#if !rv}<li class="goal">{p.to}</li>{/if}
</ol>
{#if !rv}
	<form onsubmit={(e) => { e.preventDefault(); const t = plain(typed); go((p.map as C[]).find((c) => c[2].includes(t) || plain(c[0]) === t)?.[0] ?? matches[0]); }}>
		<input class="field" bind:this={box} bind:value={typed} oninput={() => (note = '')} placeholder="From {at}, go to…" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="next" disabled={!live} />
		{#if trip.length}<button type="button" class="btn plain" onclick={() => ((trip = trip.slice(0, -1)), set(trip, trip.length > 0 && 'part'), sfx('tick2'))} aria-label="Step back"><Icon name="undo" /></button>{/if}
	</form>
	<div class="picks">{#each matches as m (m)}<button type="button" onclick={() => go(m)}>{m}</button>{/each}</div>
	<p class="note" role="status">{note}</p>
{/if}

<style>
	.ask { font-size: 21px; padding: 4px 0 12px; }
	.trip { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 6px; margin: 0 0 14px; padding: 0; list-style: none; }
	.trip li { padding: 8px 14px; border-radius: 12px; background: var(--key); color: var(--dark); font-weight: 700; animation: in 0.2s ease-out; }
	.trip li:not(:first-child)::before { content: '→'; margin-right: 8px; opacity: 0.6; }
	.trip .goal { background: none; color: var(--ink); border: 2px dashed var(--line-strong); }
	form { display: flex; gap: 8px; }
	form .btn { padding: 0 16px 4px; }
	.picks { display: flex; flex-wrap: wrap; gap: 8px; padding-top: 10px; min-height: 52px; }
	.picks button { padding: 9px 14px; border: 0; border-radius: 12px; background: var(--panel-2); font-weight: 650; }
	.note { min-height: 24px; font-weight: 600; }
	@keyframes in { from { transform: translateX(-14px); opacity: 0; } }
</style>
