<!-- Turn the arrow to point from one city to another, the shortest way over the globe. -->
<script lang="ts">
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, sfx }: RoundProps = $props();
	let deg = $state(0);
	let touched = $state(false);
	let el = $state<SVGSVGElement>();
	let held = false;
	function aim(e: PointerEvent) {
		if (!live || !held) return;
		const r = el!.getBoundingClientRect();
		deg = (Math.round((Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)) * 180) / Math.PI) + 360) % 360;
		touched = true;
		set(deg, true);
	}
	function key(e: KeyboardEvent) {
		const d = { ArrowLeft: -5, ArrowRight: 5 }[e.key];
		if (!d || !live) return;
		e.preventDefault();
		deg = (deg + d + 360) % 360;
		touched = true;
		set(deg, true);
	}
	const real = $derived((result?.reveal as { deg: number } | undefined)?.deg);
</script>

<svelte:window onkeydown={key} onpointerup={() => { if (held) sfx('move'); held = false; }} />

<p class="ask">You’re in <b>{p.from}</b>.<br />Point at <b>{p.to}</b>.</p>
<!-- svelte-ignore a11y_no_static_element_interactions -->
<svg bind:this={el} viewBox="-100 -100 200 200" onpointerdown={(e) => { held = true; el!.setPointerCapture(e.pointerId); aim(e); }} onpointermove={aim} aria-label="Compass, pointing at {deg} degrees">
	<circle r="95" class="face" />
	<circle r="95" class="rim" />
	{#each Array(24) as _, i (i)}<line x1="0" y1="-88" x2="0" y2={i % 6 ? -82 : -76} transform="rotate({i * 15})" class:main={i % 6 === 0} />{/each}
	{#each ['N', 'E', 'S', 'W'] as c, i (c)}<text x={[0, 64, 0, -64][i]} y={[-58, 6, 71, 6][i]} class:n={i === 0}>{c}</text>{/each}
	{#if real !== undefined}<g transform="rotate({real})"><path d="M0-80L11-54H4V0H-4V-54H-11z" class="real" /></g>{/if}
	<g transform="rotate({deg})" class:idle={!touched}><path d="M0-84L14-50H5V30H-5V-50H-14z" class="needle" /><circle r="10" class="hub" /></g>
</svg>
<p class="soft tip">{result ? '' : touched ? `${deg}°` : 'Drag the arrow round.'}</p>

<style>
	.ask { text-align: center; font-size: 22px; line-height: 1.35; padding: 8px 0; }
	svg { flex: 1 1 220px; min-height: 200px; max-height: 400px; width: 100%; touch-action: none; cursor: grab; }
	.face { fill: var(--panel); }
	.rim { fill: none; stroke: var(--key); stroke-width: 8; }
	line { stroke: var(--quiet); stroke-width: 1.5; }
	line.main { stroke: var(--ink); stroke-width: 3; }
	text { text-anchor: middle; font: 800 18px Inter, system-ui, sans-serif; fill: var(--ink); }
	text.n { fill: var(--key); }
	.needle { fill: var(--bad); stroke: var(--bg); stroke-width: 2; stroke-linejoin: round; }
	.real { fill: var(--good); stroke: var(--bg); stroke-width: 2; stroke-linejoin: round; }
	.idle .needle { opacity: 0.75; }
	.hub { fill: var(--ink); }
	.tip { text-align: center; min-height: 24px; padding: 6px 0; }
</style>
