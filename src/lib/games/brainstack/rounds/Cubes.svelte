<!-- Stacked cubes seen from a corner: how many are there? -->
<script lang="ts">
	import Keypad from './Keypad.svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set }: RoundProps = $props();
	let typed = $state('');
	const A = 22, B = 12.5, C = 25;
	/** Every cube, back to front. */
	const cubes = $derived.by(() => {
		const out: { x: number; y: number; t: string; h: number }[] = [];
		for (let d = 0; d < p.n * 2 - 1; d++) for (let r = 0; r < p.n; r++) {
			const c = d - r;
			if (c < 0 || c >= p.n) continue;
			for (let k = 0; k < p.h[r * p.n + c]; k++) out.push({ x: (c - r) * A, y: (c + r) * B - k * C, t: `${r}${c}${k}`, h: k });
		}
		return out;
	});
	const TOP = ['#a98be8', '#b99cf5', '#c9afff', '#d9c5ff', '#e9dcff'], LEFT = ['#6f4fc0', '#7d5bd2', '#8c69e2', '#9b79f0', '#ab8bfa'], RIGHT = ['#4f349a', '#5c3fae', '#694bc0', '#7658d0', '#8467de'];
</script>

<svg viewBox="-96 -90 192 206" aria-label="Stacks of cubes">
	{#each Array(p.n * p.n) as _, i (i)}
		{@const x = ((i % p.n) - Math.floor(i / p.n)) * A}{@const y = ((i % p.n) + Math.floor(i / p.n)) * B + C}
		<path d="M{x} {y - B}l{A} {B}l{-A} {B}l{-A} {-B}z" class="floor" />
	{/each}
	{#each cubes as q (q.t)}
		<g stroke="#15161a" stroke-width="1.4" stroke-linejoin="round">
			<path d="M{q.x} {q.y - B}l{A} {B}l{-A} {B}l{-A} {-B}z" fill={TOP[q.h]} />
			<path d="M{q.x - A} {q.y}l{A} {B}v{C}l{-A} {-B}z" fill={LEFT[q.h]} />
			<path d="M{q.x + A} {q.y}l{-A} {B}v{C}l{A} {-B}z" fill={RIGHT[q.h]} />
		</g>
	{/each}
</svg>
{#if result}<p class="t"><b class="num">{result.best}</b> cubes</p>{:else}<Keypad {live} bind:typed max={2} onchange={() => set(typed, !!typed)} />{/if}

<style>
	svg { flex: 1 1 200px; min-height: 160px; width: 100%; max-height: 400px; }
	.floor { fill: none; stroke: var(--quiet); stroke-width: 0.8; }
	.t { text-align: center; font-size: 22px; }
	.t b { font-size: 40px; }
</style>
