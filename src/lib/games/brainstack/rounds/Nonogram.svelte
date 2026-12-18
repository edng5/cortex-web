<!-- Fill in the picture the run lengths describe. Tap or drag to fill; tap again for a cross. -->
<script lang="ts">
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	// svelte-ignore state_referenced_locally
	let g = $state<number[]>(Array(p.n * p.n).fill(0));
	const runs = (a: number[]) => a.join('').replace(/2/g, '0').split(/0+/).filter(Boolean).map((x) => x.length);
	const line = (a: number[], want: number[]) => runs(a).join() === want.join();
	const rowOk = $derived(p.rows.map((w: number[], y: number) => line(g.slice(y * p.n, y * p.n + p.n), w)));
	const colOk = $derived(p.cols.map((w: number[], x: number) => line(Array.from({ length: p.n }, (_, y) => g[y * p.n + x]), w)));
	const truth = $derived((result?.reveal as { g: number[] } | undefined)?.g);
	let paint: number | null = null;
	function put(i: number, v: number) {
		if (!live || g[i] === v) return;
		g[i] = v;
		sfx('tick2');
		set(g.map((x) => (x === 1 ? 1 : 0)), g.includes(1) && 'part');
	}
	function down(e: PointerEvent, i: number) {
		if (!live) return;
		(e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
		paint = g[i] === 0 ? 1 : g[i] === 1 ? 2 : 0;
		put(i, paint);
	}
	function over(e: PointerEvent) {
		if (paint === null) return;
		const i = Number((document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.dataset.i ?? -1);
		if (i >= 0) put(i, paint);
	}
	function up() {
		if (paint === null) return;
		paint = null;
		if (rowOk.every(Boolean) && colOk.every(Boolean)) submit(g.map((x) => (x === 1 ? 1 : 0)));
	}
</script>

<svelte:window onpointerup={up} onpointermove={over} />

<div class="wrap" style="--n: {p.n}">
	<span></span>
	{#each p.cols as c, x (x)}<span class="clue col num" class:ok={!result && colOk[x]}>{#each c as v, k (k)}<b>{v}</b>{/each}</span>{/each}
	{#each p.rows as row, y (y)}
		<span class="clue row num" class:ok={!result && rowOk[y]}>{#each row as v, k (k)}<b>{v}</b>{/each}</span>
		{#each Array(p.n) as _, x (x)}
			{@const i = y * p.n + x}
			<button data-i={i} class:on={truth ? truth[i] : g[i] === 1} class:x={!truth && g[i] === 2} class:miss={truth && !!truth[i] !== (g[i] === 1)} onpointerdown={(e) => down(e, i)} onkeydown={(e) => e.key === ' ' && (e.preventDefault(), put(i, (g[i] + 1) % 3), up())} aria-label="Row {y + 1}, column {x + 1}: {g[i] === 1 ? 'filled' : 'empty'}"></button>
		{/each}
	{/each}
</div>
{#if !result}<p class="soft tip">Tap to fill, tap again to cross out. Drag to do several.</p>{/if}

<style>
	.wrap { display: grid; grid-template-columns: 62px repeat(var(--n), 1fr); gap: 4px; width: min(100%, 440px, 62cqh); margin: 4px auto 0; touch-action: none; user-select: none; }
	.clue { display: flex; gap: 5px; font-size: 17px; color: var(--ink); }
	.clue b { font-weight: 750; }
	.col { flex-direction: column; align-items: center; justify-content: flex-end; line-height: 1.15; padding-bottom: 4px; gap: 0; }
	.row { align-items: center; justify-content: flex-end; padding-right: 6px; }
	.ok { color: var(--soft); opacity: 0.55; }
	button { aspect-ratio: 1; border: 0; border-radius: 9px; background: var(--panel-2); padding: 0; position: relative; touch-action: none; }
	button.on { background: var(--key); box-shadow: inset 0 4px 0 rgba(255, 255, 255, 0.25), inset 0 -4px 0 rgba(0, 0, 0, 0.14); }
	button.x::after { content: '✕'; position: absolute; inset: 0; display: grid; place-items: center; color: var(--soft); font-size: 18px; }
	button.miss { outline: 3px solid var(--bad); outline-offset: -3px; }
	.tip { text-align: center; font-size: 14px; padding-top: 12px; }
</style>
