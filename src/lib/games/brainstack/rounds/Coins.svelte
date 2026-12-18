<!-- Pay exactly, from an odd set of coins, using as few as possible. -->
<script lang="ts">
	import Icon from '../Icon.svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, sfx }: RoundProps = $props();
	let got = $state<number[]>([]);
	const total = $derived(got.reduce((a, b) => a + b, 0));
	function add(c: number) {
		if (!live || got.length >= 40) return;
		got = [...got, c];
		sfx('gem');
		set(got, total === p.price);
	}
	function drop(i: number) {
		if (!live) return;
		got = got.filter((_, k) => k !== i);
		sfx('tick2');
		set(got, total === p.price);
	}
	/** Bigger coins are deeper in colour. */
	const col = (c: number) => `color-mix(in srgb, var(--key) ${40 + 15 * p.set.indexOf(c)}%, #ffffff)`;
</script>

<p class="price"><span class="soft">Pay</span> <b class="num">{p.price}</b></p>
<div class="tray">
	{#each got as c, i (i)}<button class="coin small num" style="--c: {col(c)}" onclick={() => drop(i)} aria-label="Take back {c}">{c}</button>{/each}
	{#if !got.length}<span class="soft">Tap coins to pay</span>{/if}
</div>
<p class="sum num" class:over={total > p.price} class:exact={total === p.price}>{total === p.price ? `Exact, with ${got.length} coin${got.length === 1 ? '' : 's'}` : total > p.price ? `${total - p.price} too much` : `${p.price - total} to go`}</p>
{#if !result}
	<div class="set">{#each p.set as c (c)}<button class="coin num" style="--c: {col(c)}" onclick={() => add(c)}>{c}</button>{/each}</div>
	{#if got.length}<button class="btn plain clear" onclick={() => ((got = []), set([], false), sfx('tick2'))}><Icon name="undo" /> Start over</button>{/if}
{:else}<p class="best">{result.best}</p>{/if}

<style>
	.price { text-align: center; font-size: 22px; }
	.price b { font-size: 54px; line-height: 1; margin-left: 6px; }
	.tray { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px; min-height: 92px; margin: 12px 0 6px; padding: 12px; border-radius: 20px; background: var(--panel); }
	.sum { text-align: center; font-size: 19px; font-weight: 700; padding: 4px 0 12px; }
	.exact { color: var(--ink); }
	.set { display: flex; justify-content: center; gap: 10px; }
	.coin { flex: 0 1 78px; aspect-ratio: 1; display: grid; place-items: center; padding: 0; border: 0; border-radius: 50%; background: var(--c); color: var(--dark); box-shadow: inset 0 0 0 5px rgba(255, 255, 255, 0.35), inset 0 -6px 0 4px rgba(0, 0, 0, 0.12); font-size: 24px; font-weight: 800; }
	.coin:active { transform: scale(0.94); }
	.coin.small { flex: none; width: 46px; font-size: 16px; box-shadow: inset 0 0 0 3px rgba(255, 255, 255, 0.35); animation: in 0.16s ease-out; }
	.clear { align-self: center; margin-top: 14px; min-height: 44px; padding: 0 16px 3px; font-size: 15px; }
	.best { text-align: center; font-size: 20px; font-weight: 700; }
	@keyframes in { from { transform: translateY(26px) scale(1.4); opacity: 0; } }
</style>
