<!-- Your strengths: the average score in each family, as a shape. `gone`: it spins down to nothing. -->
<script lang="ts">
	import { FAMILIES, FAMILY_IDS, type Family, type Strengths } from './types';

	let { families, versus, gone = false, small = false }: { families: Strengths; /** Someone else's, drawn over it as an outline. */ versus?: Strengths; gone?: boolean; small?: boolean } = $props();
	const spoke = (i: number, v: number) => {
		const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
		return [Math.cos(a) * v, Math.sin(a) * v] as const;
	};
	const ring = (r: number) => FAMILY_IDS.map((_, i) => spoke(i, r).join(',')).join(' ');
	const reach = (f: Family, of = families) => 12 + 68 * ((of[f]?.avg ?? 0) / 100);
	const outline = (of: Strengths) => FAMILY_IDS.map((f, i) => spoke(i, reach(f, of)).join(',')).join(' ');
	const shape = $derived(outline(families));
</script>

<svg class:small viewBox="-146 -104 292 212" role="img" aria-label="Average score in each family{gone ? ': none yet' : ''}">
	{#each [80, 57, 34] as r (r)}<polygon points={ring(r)} class="web" />{/each}
	<g class:gone>
		<polygon points={shape} class="mine" />
		{#each FAMILY_IDS as f, i (f)}{@const [x, y] = spoke(i, reach(f))}<circle cx={x} cy={y} r="6" fill="var(--{f})" />{/each}
	</g>
	{#if versus}<polygon points={outline(versus)} class="versus" />{/if}
	{#each FAMILY_IDS as f, i (f)}{@const [x, y] = spoke(i, 94)}<text {x} y={y + 4} text-anchor={Math.abs(x) < 5 ? 'middle' : x > 0 ? 'start' : 'end'} dx={x > 5 ? -10 : x < -5 ? 10 : 0}>{FAMILIES[f].name.split(' ')[0]} {gone ? '–' : (families[f]?.avg ?? '–')}</text>{/each}
</svg>

<style>
	svg { display: block; width: 100%; max-height: 290px; }
	.small { max-height: 210px; }
	.web { fill: none; stroke: var(--quiet); stroke-width: 1; }
	.mine { fill: color-mix(in srgb, var(--eye) 55%, transparent); stroke: var(--eye); stroke-width: 2.5; stroke-linejoin: round; }
	.versus { fill: none; stroke: var(--ink); stroke-width: 2; stroke-dasharray: 5 4; stroke-linejoin: round; opacity: 0.85; }
	text { font: 650 11px Inter, system-ui, sans-serif; fill: var(--ink); }
	g { transition: transform 0.9s cubic-bezier(0.6, -0.3, 0.7, 0.4), opacity 0.25s 0.65s; }
	g.gone { transform: rotate(200deg) scale(0.02); opacity: 0; }
	@media (prefers-reduced-motion: reduce) { g { transition: opacity 0.2s; } }
</style>
