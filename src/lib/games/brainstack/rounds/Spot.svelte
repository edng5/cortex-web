<!-- Two pictures, five differences: tap them on either one. -->
<script lang="ts">
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	interface Thing { x: number; y: number; k: string; c: number; s: number; a: number }
	let taps = $state<number[]>([]);
	const COL = ['#ffbe2e', '#45a3ff', '#ff6f5e', '#37d688', '#b98aff', '#ff7dc0'];
	const D: Record<string, string> = {
		circle: 'M-1 0a1 1 0 1 0 2 0a1 1 0 1 0-2 0', square: 'M-.86-.86h1.72v1.72h-1.72z', triangle: 'M0-1.05 1 .78H-1z', star: 'M0-1.1.32-.36 1.05-.3.5.2.68.96 0 .55-.68.96-.5.2-1.05-.3-.32-.36z',
		ring: 'M-1 0a1 1 0 1 0 2 0a1 1 0 1 0-2 0M-.5 0a.5.5 0 1 1 1 0a.5.5 0 1 1-1 0', heart: 'M0 .95C-1.3 0-1.05-.85-.5-.85-.2-.85 0-.6 0-.4 0-.6.2-.85.5-.85 1.05-.85 1.3 0 0 .95z', moon: 'M.35-1A1 1 0 1 0 .95.5 .85.85 0 0 1 .35-1z', cross: 'M-.35-1h.7v.65H1v.7H.35V1h-.7V.35H-1v-.7h.65z', drop: 'M0-1.1C.6-.3.8 0 .8.35a.8.8 0 0 1-1.6 0C-.8 0-.6-.3 0-1.1z'
	};
	const rv = $derived(result?.reveal as { changed: number[]; got: number[] } | undefined);
	const isOff = (i: number) => { const a = p.a[i], b = p.b[i]; return a.k !== b.k || a.c !== b.c || a.s !== b.s; };
	const found = $derived(taps.filter(isOff).length);
	function tap(e: MouseEvent) {
		if (!live) return;
		const r = (e.currentTarget as Element).getBoundingClientRect();
		const x = ((e.clientX - r.left) / r.width) * 100, y = ((e.clientY - r.top) / r.height) * 100;
		let best = -1, d = 13;
		(p.a as Thing[]).forEach((t, i) => { const q = Math.hypot(t.x - x, t.y - y); if (q < d) { d = q; best = i; } });
		if (best < 0 || taps.includes(best)) return;
		taps = [...taps, best];
		sfx(isOff(best) ? 'gem' : 'miss');
		set(taps, 'part');
		if (taps.filter(isOff).length === p.n) submit(taps);
	}
</script>

{#snippet picture(things: Thing[], which: string)}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
	<svg viewBox="0 0 100 100" onclick={tap} role="img" aria-label="Picture {which}">
		{#each things as t, i (i)}{#if t.s}<path d={D[t.k]} fill={COL[t.c]} fill-rule="evenodd" transform="translate({t.x} {t.y}) rotate({t.a % 90 ? 15 : 0}) scale({t.s * 0.56})" />{/if}{/each}
		{#each rv ? rv.changed : taps as i (i)}<circle cx={p.a[i].x} cy={p.a[i].y} r="10.5" class:miss={!isOff(i)} class:late={rv && !rv.got.includes(i)} />{/each}
	</svg>
{/snippet}

<p class="say"><b class="num">{rv ? p.n : found}</b> of {p.n} {rv ? 'changes' : 'found'}</p>
<div class="two">{@render picture(p.a, 'one')}{@render picture(p.b, 'two')}</div>

<style>
	.say { text-align: center; font-size: 18px; font-weight: 650; padding: 4px 0 8px; }
	.two { flex: 1; min-height: 0; display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; align-content: center; }
	svg { width: min(100%, 33.5cqh); flex: 0 1 auto; aspect-ratio: 1; border-radius: 20px; background: var(--panel); cursor: pointer; touch-action: manipulation; }
	@container (min-width: 600px) { svg { width: min(48.5%, 60cqh); } }
	circle { fill: none; stroke: var(--ink); stroke-width: 1.8; }
	circle.miss { stroke: var(--bad); stroke-dasharray: 3 2; }
	circle.late { stroke-dasharray: 4 2.5; }
</style>
