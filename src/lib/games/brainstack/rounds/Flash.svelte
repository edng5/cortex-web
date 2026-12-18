<!-- A pattern for three seconds, then rebuild it from memory. -->
<script lang="ts">
	import { onMount } from 'svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, sfx }: RoundProps = $props();
	let got = $state<number[]>([]);
	let showing = $state(true);
	onMount(() => {
		const h = setTimeout(() => {
			showing = false;
			sfx('go');
		}, p.show);
		return () => clearTimeout(h);
	});
	const rv = $derived(result?.reveal as { on: number[]; got: number[] } | undefined);
	function tap(i: number) {
		if (!live || showing) return;
		got = got.includes(i) ? got.filter((x) => x !== i) : [...got, i];
		sfx('tap');
		set(got, got.length >= p.on.length || (got.length > 0 && 'part'));
	}
</script>

<p class="say">{rv ? 'The pattern' : showing ? 'Remember this' : `Now rebuild it: ${got.length} of ${p.on.length}`}</p>
<div class="grid" style="--n: {p.n}">
	{#each Array(p.n * p.n) as _, i (i)}
		<button class:on={rv ? rv.on.includes(i) : showing ? p.on.includes(i) : got.includes(i)} class:wrong={rv && rv.got.includes(i) && !rv.on.includes(i)} class:missed={rv && !rv.got.includes(i) && rv.on.includes(i)} onclick={() => tap(i)} aria-label="Row {Math.floor(i / p.n) + 1}, column {(i % p.n) + 1}"></button>
	{/each}
</div>

<style>
	.say { text-align: center; font-size: 20px; font-weight: 700; padding: 6px 0 10px; }
	.grid { display: grid; grid-template-columns: repeat(var(--n), 1fr); gap: 8px; width: min(100%, 400px, 58cqh); margin: 0 auto; padding: 12px; border-radius: 24px; background: var(--panel); }
	button { aspect-ratio: 1; border: 0; border-radius: 16px; background: var(--panel-2); transition: background 0.12s ease; }
	button.on { background: var(--key); box-shadow: inset 0 5px 0 rgba(255, 255, 255, 0.3), inset 0 -5px 0 rgba(0, 0, 0, 0.14); }
	button.missed { background: none; box-shadow: inset 0 0 0 4px var(--key); }
	button.wrong { background: var(--bad); }
</style>
