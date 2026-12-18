<!-- Walk from the corner, one square at a time, picking up the most gems before the steps run out. -->
<script lang="ts">
	import Icon from '../Icon.svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, sfx }: RoundProps = $props();
	let way = $state<number[]>([0]);
	const at = $derived(way[way.length - 1]);
	const steps = $derived(p.steps - way.length + 1);
	const sum = $derived(way.reduce((a, i) => a + p.g[i], 0));
	const near = (a: number, b: number) => Math.abs((a % p.n) - (b % p.n)) + Math.abs(Math.floor(a / p.n) - Math.floor(b / p.n)) === 1;
	const best = $derived((result?.reveal as { path: number[] } | undefined)?.path);
	function step(i: number) {
		if (!live) return;
		if (i === way[way.length - 2]) way = way.slice(0, -1);
		else if (steps > 0 && near(i, at) && !way.includes(i)) way = [...way, i];
		else return;
		sfx(p.g[i] ? 'gem' : 'tick2');
		set(way, steps === 0 || (way.length > 1 && 'part'));
	}
	function key(e: KeyboardEvent) {
		const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -p.n, ArrowDown: p.n }[e.key as 'ArrowLeft'];
		if (!d || !live) return;
		e.preventDefault();
		if (near(at, at + d)) step(at + d);
	}
	const points = (w: number[]) => w.map((i) => `${(i % p.n) * 20 + 10},${Math.floor(i / p.n) * 20 + 10}`).join(' ');
</script>

<svelte:window onkeydown={key} />

<div class="bar"><b class="num">{sum} gems</b><span class="num">{steps} step{steps === 1 ? '' : 's'} left</span></div>
<div class="board" style="--n: {p.n}">
	<svg viewBox="0 0 {p.n * 20} {p.n * 20}" aria-hidden="true">
		{#if best}<polyline class="best" points={points(best)} />{/if}
		<polyline points={points(way)} />
	</svg>
	{#each p.g as v, i (i)}
		<button class:been={way.includes(i)} class:at={i === at} class:can={live && steps > 0 && near(i, at) && !way.includes(i)} onclick={() => step(i)} aria-label="Row {Math.floor(i / p.n) + 1}, column {(i % p.n) + 1}: {v} gems">
			{#if i === 0}<Icon name="home" size={22} />{:else if v}<span class="gem v{v >= 9 ? 9 : v >= 4 ? 4 : 1}">{v}</span>{/if}
		</button>
	{/each}
</div>
{#if best}<p class="soft tip">The dashed line is the best route.</p>{:else}<p class="soft tip">Tap the next square. Tap the one before to step back.</p>{/if}

<style>
	.bar { display: flex; justify-content: space-between; width: min(100%, 390px); margin: 0 auto; padding: 2px 4px 8px; font-weight: 650; }
	.board { position: relative; display: grid; grid-template-columns: repeat(var(--n), 1fr); width: min(100%, 390px, 52cqh); margin: 0 auto 10px; border-radius: 20px; background: var(--panel); overflow: hidden; }
	svg { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 1; pointer-events: none; }
	polyline { fill: none; stroke: var(--ink); stroke-width: 3.4; stroke-linecap: round; stroke-linejoin: round; opacity: 0.75; }
	polyline.best { stroke: var(--knowledge); stroke-width: 2.4; stroke-dasharray: 1 5; opacity: 1; }
	button { position: relative; aspect-ratio: 1; display: grid; place-items: center; border: 1px solid var(--bg); background: none; padding: 0; }
	.can { background: var(--panel-2); }
	.been { background: color-mix(in srgb, var(--key) 45%, var(--panel)); }
	.at { background: var(--key); color: var(--dark); }
	.gem { position: relative; z-index: 2; display: grid; place-items: center; width: 62%; aspect-ratio: 1; border-radius: 30% 30% 50% 50%; color: var(--dark); font-weight: 800; font-size: clamp(15px, 4.6cqw, 20px); background: var(--sound); }
	.gem.v4 { background: var(--words); width: 72%; }
	.gem.v9 { background: var(--knowledge); width: 84%; }
	.tip { text-align: center; font-size: 14px; }
</style>
