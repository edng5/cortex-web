<!-- Switches on the left, gates to the right. Tap every gate that comes out on; its wires light up. -->
<script lang="ts">
	import GateKey from './GateKey.svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, sfx }: RoundProps = $props();
	let got = $state<number[]>([]);
	const r = $derived(result?.reveal as { lit: number[]; got: number[] } | undefined);
	const kinds = $derived([...new Set<string>(p.gates.map((g: { kind: string }) => g.kind))]);
	/** Where everything sits, on a page 340 by 330. */
	const spots = $derived.by(() => {
		const out: [number, number][] = p.on.map((_: boolean, i: number) => [24, 45 + i * 80]);
		p.columns.forEach((n: number, c: number) => {
			for (let i = 0; i < n; i++) out.push([118 + c * 94, 165 + (i - (n - 1) / 2) * (n === 2 ? 130 : 104)]);
		});
		return out;
	});
	const on = (i: number) => (i < 4 ? p.on[i] : (r ? r.lit : got).includes(i - 4));
	function tap(i: number) {
		if (!live) return;
		got = got.includes(i) ? got.filter((x) => x !== i) : [...got, i];
		sfx(got.includes(i) ? 'gem' : 'tick2');
		set(got, got.length > 0);
	}
	const wires = $derived(p.gates.flatMap((g: { from: number[] }, i: number) => g.from.map((f, k) => {
		const [x1, y1] = spots[f], [x2, y2] = spots[i + 4], a = x1 + (f < 4 ? 20 : 33), b = x2 - 33, y = y2 + (g.from.length === 2 ? (k ? 11 : -11) : 0), m = (a + b) / 2;
		return { f, d: `M${a} ${y1}C${m} ${y1} ${m} ${y} ${b} ${y}` };
	})));
</script>

<div class="board">
	<svg viewBox="0 0 340 330" aria-hidden="true">
		{#each wires as w, i (i)}<path d={w.d} class:on={on(w.f)} />{/each}
	</svg>
	{#each p.on as v, i (i)}<span class="switch" class:on={v} style="left: {spots[i][0] / 3.4}%; top: {spots[i][1] / 3.3}%">{v ? 'ON' : 'OFF'}</span>{/each}
	{#each p.gates as g, i (i)}
		<button class="gate" class:on={on(i + 4)} class:missed={r && r.lit.includes(i) && !r.got.includes(i)} class:wrong={r && !r.lit.includes(i) && r.got.includes(i)} style="left: {spots[i + 4][0] / 3.4}%; top: {spots[i + 4][1] / 3.3}%" onclick={() => tap(i)} aria-pressed={got.includes(i)}>{g.kind}</button>
	{/each}
</div>
{#if r}<p class="soft tell">The lit gates are the ones that were on. A white edge marks one you missed, a red edge one that was off.</p>
{:else}<p class="soft tell">{got.length ? `${got.length} tapped. Lit wires carry ON to the next gate.` : 'Start with the first column: tap a gate if its wires make it on.'}</p>{/if}
<GateKey {kinds} />

<style>
	.board { position: relative; width: min(100%, 390px, max(264px, 41cqh)); margin: 0 auto; aspect-ratio: 340 / 330; border-radius: 20px; background: var(--panel); }
	svg { position: absolute; inset: 0; width: 100%; height: 100%; }
	path { fill: none; stroke: var(--quiet); stroke-width: 4; stroke-linecap: round; transition: stroke 0.15s; }
	path.on { stroke: var(--knowledge); }
	.switch, .gate { position: absolute; translate: -50% -50%; display: grid; place-items: center; font-weight: 800; }
	.switch { width: 12.5%; height: 11%; border-radius: 12px; background: var(--panel-2); color: var(--soft); font-size: 13px; }
	.switch.on { background: var(--knowledge); color: var(--dark); }
	.gate { width: 19.5%; height: 15.5%; border: 3px solid transparent; border-radius: 16px 26px 26px 16px; background: var(--panel-2); font-size: 16px; }
	.gate:hover { background: var(--quiet); }
	.gate.on { background: var(--knowledge); color: var(--dark); }
	.gate.missed { border-color: var(--ink); }
	.gate.wrong { border-color: var(--bad); }
	.tell { text-align: center; padding: 6px 0 2px; font-size: 13.5px; }
</style>
