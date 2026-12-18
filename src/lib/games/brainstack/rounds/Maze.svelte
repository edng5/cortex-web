<!-- Drag (or use the arrow keys) from the top left to the way out. Backing up rubs out the line. -->
<script lang="ts">
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	const { w, h, open } = $derived(p as { w: number; h: number; open: number[] });
	const end = $derived(w * h - 1);
	let way = $state<number[]>([0]);
	let held = false, el = $state<SVGSVGElement>();
	const at = $derived(way[way.length - 1]);
	const D = $derived([-w, 1, w, -1]);
	function step(to: number) {
		way = to === way[way.length - 2] ? way.slice(0, -1) : [...way, to];
	}
	/** Along the corridors to a cell not too far off, so a quick finger can cut corners. */
	function toward(to: number) {
		const prev = new Map([[at, -1]]);
		let edge = [at];
		for (let k = 0; k < 9 && edge.length && !prev.has(to); k++) {
			const next: number[] = [];
			for (const i of edge) D.forEach((d, n) => {
				if (open[i] & (1 << n) && !prev.has(i + d)) {
					prev.set(i + d, i);
					next.push(i + d);
				}
			});
			edge = next;
		}
		if (!prev.has(to)) return;
		const path = [to];
		while (prev.get(path[0]) !== at) path.unshift(prev.get(path[0])!);
		path.forEach(step);
		after();
	}
	function after() {
		set(way, false);
		if (way[way.length - 1] === end) {
			sfx('good');
			submit(way);
		}
	}
	function move(e: PointerEvent) {
		if (!held || !live) return;
		const b = el!.getBoundingClientRect(), x = Math.floor(((e.clientX - b.left) / b.width) * (w + 0.4) - 0.2), y = Math.floor(((e.clientY - b.top) / b.height) * (h + 0.4) - 0.2);
		if (x < 0 || y < 0 || x >= w || y >= h || y * w + x === at) return;
		toward(y * w + x);
	}
	function key(e: KeyboardEvent) {
		const n = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(e.key);
		if (n < 0 || !live || result) return;
		e.preventDefault();
		if (open[at] & (1 << n)) {
			step(at + D[n]);
			after();
		}
	}
	const walls = $derived.by(() => {
		let d = `M0 0H${w * 10}V${h * 10}H0Z`;
		open.forEach((o, i) => {
			const x = (i % w) * 10, y = Math.floor(i / w) * 10;
			if (!(o & 2) && i % w < w - 1) d += `M${x + 10} ${y}V${y + 10}`;
			if (!(o & 4) && i < w * (h - 1)) d += `M${x} ${y + 10}H${x + 10}`;
		});
		return d;
	});
	const line = (a: number[]) => a.map((i) => `${(i % w) * 10 + 5},${Math.floor(i / w) * 10 + 5}`).join(' ');
	const best = $derived((result?.reveal as { way: number[] } | undefined)?.way);
</script>

<svelte:window onkeydown={key} onpointerup={() => (held = false)} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<svg bind:this={el} viewBox="-2 -2 {w * 10 + 4} {h * 10 + 4}" style="--r: {w / h}" onpointerdown={(e) => { held = true; el!.setPointerCapture(e.pointerId); move(e); }} onpointermove={move} aria-label="A maze, from the top left to the bottom right">
	<rect class="out" x={(w - 1) * 10} y={(h - 1) * 10} width="10" height="10" />
	{#if best}<polyline class="best" points={line(best)} />{/if}
	<polyline class="way" points={line(way)} />
	<path class="walls" d={walls} />
	<path class="flag" d="M{w * 10 - 7} {h * 10 - 2}V{h * 10 - 8}L{w * 10 - 2.6} {h * 10 - 6.4}L{w * 10 - 7} {h * 10 - 4.8}" />
	<circle class="me" cx={(at % w) * 10 + 5} cy={Math.floor(at / w) * 10 + 5} r="3" />
</svg>
<p class="soft tip">{best ? 'The dashed line is the way out.' : 'Drag your dot to the flag, or use the arrow keys.'}</p>

<style>
	svg { width: min(100%, 400px, 64cqh * var(--r)); margin: 0 auto; border-radius: 16px; background: var(--panel); touch-action: none; cursor: pointer; }
	.walls { fill: none; stroke: var(--ink); stroke-width: 1.3; stroke-linecap: round; }
	.way { fill: none; stroke: var(--key); stroke-width: 3.4; stroke-linecap: round; stroke-linejoin: round; opacity: 0.75; }
	.best { fill: none; stroke: var(--ink); stroke-width: 1.2; stroke-dasharray: 0.1 3; stroke-linecap: round; }
	.out { fill: var(--good); opacity: 0.35; }
	.flag { fill: var(--good); stroke: var(--good); stroke-width: 0.9; stroke-linejoin: round; stroke-linecap: round; }
	.me { fill: var(--key); stroke: var(--ink); stroke-width: 1; }
	.tip { text-align: center; font-size: 14px; padding-top: 10px; }
</style>
