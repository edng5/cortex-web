<!-- What's each symbol worth? Then one last sum. -->
<script lang="ts">
	import Keypad from './Keypad.svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set }: RoundProps = $props();
	let typed = $state('');
	const D: Record<string, [string, string]> = {
		star: ['M12 2.5l2.9 6.1 6.7.8-5 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-5-4.6 6.7-.8z', '#ffbe2e'], moon: ['M14.5 2.5a9.7 9.7 0 1 0 7 14.2A8.3 8.3 0 0 1 14.5 2.5z', '#b98aff'], drop: ['M12 2c4 5 6.5 8.3 6.5 12a6.5 6.5 0 0 1-13 0C5.5 10.3 8 7 12 2z', '#45a3ff'],
		leaf: ['M20.5 3.5C10 3 4 8 4 14.5c0 1.5.3 2.8.9 4L3 21l1.5 1 2-2.5c1.2.6 2.5 1 4 1 7 0 10.5-7 10-17z', '#37d688'], bolt: ['M13.5 2L4.5 13.5h6L9 22l10-12.5h-6.5z', '#ff7a4d'], heart: ['M12 21C4.5 15 2.5 11.5 2.5 8.3A5 5 0 0 1 12 6.3a5 5 0 0 1 9.5 2C21.5 11.5 19.5 15 12 21z', '#ff7dc0']
	};
	const vals = $derived((result?.reveal as { vals: Record<string, number> } | undefined)?.vals);
</script>

{#snippet row(t: string[], v: string)}
	<div class="row num">{#each t as x, i (i)}{#if D[x]}<span class="sym"><svg viewBox="0 0 24 24" role="img" aria-label={x}><path d={D[x][0]} fill={D[x][1]} /></svg>{#if vals}<b>{vals[x]}</b>{/if}</span>{:else}<span>{x}</span>{/if}{/each}<span>=</span><b>{v}</b></div>
{/snippet}

<div class="rows">
	{#each p.rows as r, i (i)}{@render row(r.t, String(r.v))}{/each}
	<div class="ask">{@render row(p.ask, result ? result.best : '?')}</div>
</div>
{#if !result}<Keypad {live} bind:typed max={4} onchange={() => set(typed, !!typed)} />{/if}

<style>
	.rows { display: grid; gap: 6px; padding: 4px 0 12px; }
	.row { display: flex; align-items: center; justify-content: center; gap: 10px; font-size: 26px; font-weight: 750; min-height: 50px; }
	.ask { margin-top: 4px; padding: 6px; border-radius: 18px; background: var(--panel-2); }
	.sym { position: relative; display: grid; place-items: center; }
	svg { width: 42px; height: 42px; }
	.sym b { position: absolute; color: #15161a; font-size: 16px; }
</style>
