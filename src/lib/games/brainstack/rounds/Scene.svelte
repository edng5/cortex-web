<!-- A drawn scene: stick figures, emoji, words, boxes and lines on a sheet of paper. -->
<script lang="ts">
	import type { Bit } from '../types';

	let { bits }: { bits: Bit[] } = $props();
	const MOUTH: Record<string, string> = { smile: 'M-3 2.4Q0 5 3 2.4', sad: 'M-3 4Q0 1.600 3 4', flat: 'M-2.600 3H2.600', smirk: 'M-2.400 3.200Q1 4 3 1.800' };
</script>

<svg viewBox="0 0 200 130" role="img" aria-label="A stick-figure drawing of the meme">
	{#each bits as b, i (i)}
		{#if b.k === 'r'}
			<rect x={b.x} y={b.y} width={b.w} height={b.h} rx={b.r ?? 0} fill={b.c} />
		{:else if b.k === 'l'}
			<path d={b.d} fill="none" stroke={b.c ?? '#15161a'} stroke-width={b.w} stroke-linecap="round" stroke-linejoin="round" />
		{:else if b.k === 't'}
			<text x={b.x} y={b.y} font-size={b.s} fill={b.c ?? '#15161a'} class="say">{b.t}</text>
		{:else if b.k === 'e'}
			<text font-size={b.s} class="emoji" transform="translate({b.x} {b.y}) rotate({b.rot ?? 0}) scale({b.flip ? -1 : 1} 1)">{b.t}</text>
		{:else}
			{@const a = b.a ?? [-10, 18, 10, 18]}
			{@const l = b.l ?? [-7, 26, 7, 26]}
			<g transform="translate({b.x} {b.y}) rotate({b.rot ?? 0}) scale({b.s ?? 1})" class:light={b.light}>
				{#if b.hair === 1}<path d="M-8.500 -2Q-9 -10 0 -10Q9 -10 8.500 -2L9.500 8Q7 9 6 5L-6 5Q-7 9 -9.500 8Z" fill="#6b4427" />{/if}
				<path class="limb" d="M0 12L{a[0]} {12 + a[1]}M0 12L{a[2]} {12 + a[3]}M0 30L{l[0]} {30 + l[1]}M0 30L{l[2]} {30 + l[3]}" />
				{#if b.dress}<path d="M-4 8H4L11 36H-11Z" fill={b.dress} stroke="#15161a" stroke-width="1.6" stroke-linejoin="round" />{:else if b.c}<path class="limb" style="stroke: {b.c}; stroke-width: 8" d="M0 12V27" />{:else}<path class="limb" d="M0 7V30" />{/if}
				<circle r="7.500" fill="#fff" stroke="#15161a" stroke-width="2" />
				{#if b.hair === 2}<path d="M-7.500 -2Q-8 -11 1 -10Q8 -10 7.500 -3Q2 -6 -7.500 -2Z" fill="#c0602a" />{/if}
				{#if b.face !== 'none'}
					<g transform="translate({(b.look ?? 0) * 2.6} 0)">
						{#if b.glasses}<path d="M-5.500 -2.500H-0.800V0.500H-5.500ZM0.800 -2.500H5.500V0.500H0.800ZM-0.800 -1.500H0.800" fill="#15161a" stroke="#15161a" />{:else}<circle cx="-2.500" cy="-1.200" r="1" /><circle cx="2.500" cy="-1.200" r="1" />{/if}
						{#if b.face === 'shout' || b.face === 'sing'}<ellipse cy="3.400" rx="2.600" ry="2.800" fill="#8a2a2a" />{:else if b.face === 'shock' || b.face === 'whistle'}<circle cy="3.400" r="1.500" fill="none" stroke="#15161a" stroke-width="1.2" />{:else}<path d={MOUTH[b.face ?? 'flat']} fill="none" stroke="#15161a" stroke-width="1.300" stroke-linecap="round" />{/if}
					</g>
				{/if}
			</g>
		{/if}
	{/each}
</svg>

<style>
	svg { display: block; width: 100%; height: 100%; background: #f6f2e6; }
	.limb { fill: none; stroke: #15161a; stroke-width: 2.6; stroke-linecap: round; }
	.light .limb { stroke: #f5f6f8; }
	.say { font-family: Inter, system-ui, sans-serif; font-weight: 800; text-anchor: middle; }
	.emoji { text-anchor: middle; dominant-baseline: central; }
</style>
