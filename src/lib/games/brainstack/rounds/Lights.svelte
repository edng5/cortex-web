<!-- Turn every light off: a tap flips that light and the ones touching it. -->
<script lang="ts">
	import Icon from '../Icon.svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	let taps = $state<number[]>([]);
	const flip = (m: number, i: number) => {
		for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
			const x = (i % 4) + dx, y = (i >> 2) + dy;
			if (x >= 0 && x < 4 && y >= 0 && y < 4) m ^= 1 << (y * 4 + x);
		}
		return m;
	};
	const on = $derived(taps.reduce(flip, p.on as number));
	const best = $derived((result?.reveal as { taps: number[] } | undefined)?.taps);
	function tap(i: number) {
		if (!live) return;
		taps = [...taps, i];
		sfx('tap');
		set(taps, 'part');
		if (!taps.reduce(flip, p.on as number)) submit(taps);
	}
	const back = (n: number) => {
		taps = taps.slice(0, n);
		sfx('tick2');
		set(taps, taps.length > 0 && 'part');
	};
</script>

<div class="board">
	{#each Array(16) as _, i (i)}
		<button class:on={(best ? p.on : on) & (1 << i)} class:best={best?.includes(i)} onclick={() => tap(i)} aria-label="Row {(i >> 2) + 1}, column {(i % 4) + 1}: {on & (1 << i) ? 'on' : 'off'}">{best?.includes(i) ? 'tap' : ''}</button>
	{/each}
</div>
{#if best}
	<p class="soft tip">The quickest way: tap the marked lights, in any order.</p>
{:else}
	<div class="tools">
		<span class="num">{taps.length} tap{taps.length === 1 ? '' : 's'}</span>
		<button class="btn plain" onclick={() => back(taps.length - 1)}><Icon name="undo" /> Undo</button>
		<button class="btn plain" onclick={() => back(0)}>Start over</button>
	</div>
{/if}

<style>
	.board { display: grid; grid-template-columns: repeat(4, 1fr); gap: 9px; width: min(100%, 390px, 52cqh); margin: 8px auto 14px; padding: 14px; border-radius: 26px; background: var(--panel); }
	.board button { aspect-ratio: 1; border: 0; border-radius: 20px; background: var(--panel-2); box-shadow: inset 0 4px 0 rgba(0, 0, 0, 0.18); color: var(--dark); font-size: 15px; font-weight: 800; transition: background 0.12s ease, transform 0.08s ease; }
	.board button.on { background: var(--knowledge); box-shadow: inset 0 5px 0 rgba(255, 255, 255, 0.4), 0 0 22px -2px var(--knowledge); }
	.board button:active { transform: scale(0.95); }
	.board .best { outline: 4px solid var(--ink); outline-offset: -4px; color: var(--ink); }
	.board .best.on { color: var(--dark); }
	.tools { display: flex; align-items: center; justify-content: center; gap: 10px; font-weight: 700; }
	.tools span { min-width: 70px; }
	.tools .btn { min-height: 44px; padding: 0 16px 3px; font-size: 15px; }
	.tip { text-align: center; }
</style>
