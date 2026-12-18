<!-- Three numbers (or years) to guess; each is marked on how close it is. -->
<script lang="ts">
	import { onMount } from 'svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	const years = $derived(p.lo !== undefined);
	let typed = $state<string[]>(['', '', '']);
	let boxes: HTMLInputElement[] = $state([]);
	onMount(() => boxes[0]?.focus({ preventScroll: true }));
	const send = () => set(typed.map((x) => (x.trim() ? x.replace(/[^\d.-]/g, '') : null)), typed.every((x) => x.trim()) || (typed.some((x) => x.trim()) && 'part'));
	const r = $derived((result?.reveal as { items: { q: string; a: number; got: number | null; mark: number; unit?: string }[] } | undefined)?.items);
	function key(e: KeyboardEvent, i: number) {
		if (e.key !== 'Enter') return;
		e.preventDefault();
		if (i >= p.items.length - 1) return void (typed.some((x) => x.trim()) && submit());
		sfx('tap');
		boxes[i + 1]?.focus();
	}
	const say = (n: number) => (years ? String(n) : n.toLocaleString('en-US'));
</script>

{#if p.q}<p class="ask">{p.q}</p>{/if}
<div class="list">
	{#each p.items as it, i (i)}
		<div class="item">
			<label for="n{i}">{it.q}{#if it.by}<span class="soft"> {it.by}</span>{/if}</label>
			{#if r}
				<div class="truth">
					<b class="num">{say(r[i].a)}{it.unit ? ` ${it.unit}` : ''}</b>
					<span class="soft num">you said {r[i].got === null ? 'nothing' : say(r[i].got!)}</span>
					<i class="mark num" style="--v: {r[i].mark}%">{r[i].mark}</i>
				</div>
			{:else}
				<div class="entry">
					<input id="n{i}" class="field num" bind:this={boxes[i]} bind:value={typed[i]} oninput={send} onkeydown={(e) => key(e, i)} inputmode="decimal" maxlength="12" autocomplete="off" placeholder={years ? 'Year' : '?'} disabled={!live} />
					{#if it.unit}<span class="soft unit">{it.unit}</span>{/if}
				</div>
			{/if}
		</div>
	{/each}
</div>
{#if p.credit}<p class="soft credit">{p.credit}</p>{/if}

<style>
	.ask { font-size: 22px; font-weight: 700; padding: 4px 0 12px; }
	.list { display: grid; gap: 12px; }
	.item { display: grid; gap: 8px; padding: 14px 16px; border-radius: 18px; background: var(--panel); }
	label { font-weight: 600; line-height: 1.35; }
	label .soft { font-weight: 500; }
	.entry { display: flex; align-items: center; gap: 10px; }
	.entry .field { height: 46px; max-width: 190px; }
	.unit { font-size: 15px; }
	.truth { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
	.truth b { font-size: 22px; }
	.mark { margin-left: auto; min-width: 48px; padding: 4px 10px; border-radius: 10px; font-style: normal; font-weight: 800; text-align: center; color: var(--dark); background: color-mix(in oklab, var(--good) var(--v), var(--bad)); }
	.credit { margin-top: 10px; font-size: 13px; }
</style>
