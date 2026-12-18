<!-- The 3×3 sliding puzzle: tap a tile beside the gap (or use the arrow keys). -->
<script lang="ts">
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	// svelte-ignore state_referenced_locally
	let g = $state<number[]>([...p.start]);
	let moves = $state<number[]>([]);
	const gap = $derived(g.indexOf(0));
	const near = (a: number, b: number) => Math.abs((a % 3) - (b % 3)) + Math.abs(Math.floor(a / 3) - Math.floor(b / 3)) === 1;
	function slide(i: number) {
		if (!live || !near(i, gap)) return;
		const v = g[i];
		g[gap] = v;
		g[i] = 0;
		moves = [...moves, v];
		sfx('tick2');
		set(moves, 'part');
		if (g.join('') === '123456780') submit(moves);
	}
	function key(e: KeyboardEvent) {
		const d = { ArrowLeft: 1, ArrowRight: -1, ArrowUp: 3, ArrowDown: -3 }[e.key];
		if (!d || !live) return;
		e.preventDefault();
		const i = gap + d;
		if (i >= 0 && i < 9) slide(i);
	}
</script>

<svelte:window onkeydown={key} />

<div class="board">
	{#each [1, 2, 3, 4, 5, 6, 7, 8] as v (v)}
		{@const i = g.indexOf(v)}
		<button class:home={i === v - 1} style="--x: {i % 3}; --y: {Math.floor(i / 3)}" onclick={() => slide(i)} disabled={!live} aria-label="Tile {v}">{v}</button>
	{/each}
</div>
<p class="num count">{moves.length} move{moves.length === 1 ? '' : 's'}{result ? ` · best is ${result.best}` : ''}</p>

<style>
	.board { position: relative; width: min(100%, 370px, 54cqh); aspect-ratio: 1; margin: 8px auto 12px; border-radius: 26px; background: var(--panel); }
	button { position: absolute; left: calc(2.5% + var(--x) * 32%); top: calc(2.5% + var(--y) * 32%); width: 31%; height: 31%; border: 0; border-radius: 20px; background: var(--panel-2); box-shadow: inset 0 -6px 0 rgba(0, 0, 0, 0.18); font-size: clamp(30px, 10cqw, 44px); font-weight: 800; transition: left 0.12s ease, top 0.12s ease; }
	/* In its place. */
	button.home { background: var(--key); color: var(--dark); }
	button:disabled { cursor: default; }
	.count { text-align: center; font-weight: 700; }
</style>
