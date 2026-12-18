<!--
  Draw a route: a loop through every stop (shorter is better), or a way across a map where each road
  has a price. Drag from stop to stop, or tap them one by one; go back over a stop to undo it.
-->
<script lang="ts">
	import Icon from '../Icon.svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, sfx }: RoundProps = $props();
	type Pt = [number, number];
	const pts = $derived(p.pts as Pt[]);
	const roads = $derived(p.edges as [number, number, number][] | undefined);
	let way = $state<number[]>([0]);
	let finger = $state<Pt | null>(null);
	let el = $state<SVGSVGElement>();
	const at = $derived(way[way.length - 1]);
	const gap = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
	const road = (a: number, b: number) => roads?.find(([x, y]) => (x === a && y === b) || (x === b && y === a));
	const done = $derived(roads ? at === p.end : way.length === pts.length);
	const total = $derived(way.slice(1).reduce((s, v, i) => s + (roads ? (road(way[i], v)?.[2] ?? 0) : gap(pts[way[i]], pts[v])), 0) + (!roads && done ? gap(pts[at], pts[0]) : 0));
	const best = $derived((result?.reveal as { best: number[] } | undefined)?.best);

	function go(i: number) {
		if (!live || i === at) return;
		if (i === way[way.length - 2]) way = way.slice(0, -1);
		else if (!done && !way.includes(i) && (!roads || road(at, i))) way = [...way, i];
		else return;
		sfx(way.length && done ? 'good' : 'tick2');
		set(way, done || (way.length > 1 && 'part'));
	}
	function spot(e: PointerEvent): Pt {
		const b = el!.getBoundingClientRect();
		return [((e.clientX - b.left) / b.width) * 100, ((e.clientY - b.top) / b.height) * 100];
	}
	const under = (a: Pt, r: number) => {
		let k = -1, d = r;
		pts.forEach((q, i) => {
			if (gap(a, q) < d) { d = gap(a, q); k = i; }
		});
		return k;
	};
	function down(e: PointerEvent) {
		if (!live) return;
		el!.setPointerCapture(e.pointerId);
		finger = spot(e);
		const i = under(finger, 9);
		if (i >= 0) go(i);
	}
	function move(e: PointerEvent) {
		if (!finger || !live) return;
		finger = spot(e);
		const i = under(finger, 5.5);
		if (i >= 0) go(i);
	}
	const line = (w: number[], close: boolean) => [...w, ...(close ? [w[0]] : [])].map((i) => pts[i].join(',')).join(' ');
</script>

<div class="bar">
	<b class="num">{roads ? `Cost ${total}` : `Length ${Math.round(total)}`}</b>
	<span class="soft">{roads ? (done ? 'You’re across' : 'From the house to the flag') : `${way.length} of ${pts.length} stops`}</span>
	<button class="round-btn" onclick={() => way.length > 1 && go(way[way.length - 2])} aria-label="Undo the last stop"><Icon name="undo" /></button>
</div>
<!-- svelte-ignore a11y_no_static_element_interactions -->
<svg bind:this={el} viewBox="-2 -2 104 104" onpointerdown={down} onpointermove={move} onpointerup={() => (finger = null)} onpointercancel={() => (finger = null)} aria-label={roads ? 'A map of roads with prices' : 'Stops to visit'}>
	{#each roads ?? [] as [a, b] (`${a}-${b}`)}<line class="road" x1={pts[a][0]} y1={pts[a][1]} x2={pts[b][0]} y2={pts[b][1]} />{/each}
	{#if best}<polyline class="best" points={line(best, !roads)} />{/if}
	<polyline class="way" points={line(way, !roads && done)} />
	{#if finger && !done && !roads}<line class="pull" x1={pts[at][0]} y1={pts[at][1]} x2={finger[0]} y2={finger[1]} />{/if}
	{#each roads ?? [] as [a, b, w] (`${a}-${b}`)}
		<g transform="translate({pts[a][0] * 0.5 + pts[b][0] * 0.5} {pts[a][1] * 0.5 + pts[b][1] * 0.5})"><circle class="price" r="3.600" /><text class="cost">{w}</text></g>
	{/each}
	{#each pts as [x, y], i (i)}
		<g transform="translate({x} {y})" class="stop" class:been={way.includes(i)} class:at={i === at && !result} class:can={live && !done && !!roads && !!road(at, i) && !way.includes(i)}>
			<circle r={i === 0 || i === p.end ? 5.4 : roads ? 3.4 : 4.2} />
			{#if i === 0}<path d="M-2.800 0L0 -2.600L2.800 0M-2 -0.400V2.500H2V-0.400" />{:else if i === p.end}<path d="M-1.600 3V-3L2.400 -1.400L-1.600 0.300" />{/if}
		</g>
	{/each}
</svg>
<p class="soft tip">{best ? 'The dashed line is the best there is.' : roads ? 'Drag along the roads. Go back over a stop to undo it.' : 'Drag through every stop. It closes the loop by itself.'}</p>

<style>
	.bar { display: flex; align-items: center; gap: 14px; width: min(100%, 420px); margin: 0 auto 8px; font-size: 18px; }
	.bar .soft { flex: 1; font-size: 15px; }
	svg { width: min(100%, 420px, 62cqh); aspect-ratio: 1; margin: 0 auto; border-radius: 20px; background: var(--panel); touch-action: none; cursor: pointer; }
	.road { stroke: var(--quiet); stroke-width: 1.4; stroke-linecap: round; }
	.way { fill: none; stroke: var(--key); stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
	.best { fill: none; stroke: var(--ink); stroke-width: 0.9; stroke-dasharray: 0.1 2.4; stroke-linecap: round; }
	.pull { stroke: var(--key); stroke-width: 1.4; stroke-dasharray: 0.1 2.6; stroke-linecap: round; }
	.price { fill: var(--panel); }
	.cost { font-size: 5px; font-weight: 800; fill: var(--ink); text-anchor: middle; dominant-baseline: central; }
	.stop circle { fill: var(--panel-2); stroke: var(--ink); stroke-width: 0.9; }
	.stop path { fill: none; stroke: var(--ink); stroke-width: 1; stroke-linejoin: round; stroke-linecap: round; }
	.been circle { fill: var(--key); }
	.been path { stroke: var(--dark); }
	.can circle { stroke: var(--key); stroke-width: 1.4; }
	.at circle { animation: here 1s ease-in-out infinite alternate; }
	.tip { text-align: center; font-size: 14px; padding-top: 10px; }
	@keyframes here { to { stroke-width: 2.2; } }
</style>
