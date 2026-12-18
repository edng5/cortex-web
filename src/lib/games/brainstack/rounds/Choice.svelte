<!-- Shapes on a grid: pick the one that's the same turned, or the odd one out. -->
<script lang="ts">
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	let got = $state<number[]>([]);
	const at = $derived(Math.min(got.length, p.items.length - 1));
	function pick(k: number) {
		if (!live || got.length >= p.items.length) return;
		got = [...got, k];
		sfx('tap');
		set(got, 'part');
		if (got.length === p.items.length) submit(got);
	}
	const rv = $derived(result?.reveal as { right: number[]; got: (number | null)[] } | undefined);
	const list = $derived<number[]>(rv ? p.items.map((_: unknown, i: number) => i) : [at]);
</script>

{#snippet shape(cells: [number, number][], c: string)}
	{@const w = Math.max(...cells.map((x) => x[0])) + 1}{@const h = Math.max(...cells.map((x) => x[1])) + 1}
	<svg viewBox="{(w - 4.4) / 2} {(h - 4.4) / 2} 4.4 4.4" aria-hidden="true">{#each cells as [x, y] (`${x},${y}`)}<rect x={x + 0.04} y={y + 0.04} width="0.92" height="0.92" rx="0.2" fill={c} />{/each}</svg>
{/snippet}

<svelte:window onkeydown={(e) => { if (live && !result && /^[1-9]$/.test(e.key) && +e.key <= p.items[at].options.length) pick(+e.key - 1); }} />

{#if !rv}<div class="dots" aria-hidden="true">{#each p.items as _, i (i)}<i class:done={i < got.length} class:now={i === got.length}></i>{/each}</div>{/if}
{#each list as i (i)}
	{@const it = p.items[i]}
	<div class="set" class:small={!!rv} class:lone={!it.show}>
		{#if it.show}<div class="show">{@render shape(it.show, 'var(--ink)')}</div>{/if}
		<div class="options n{it.options.length}">
			{#each it.options as o, k (k)}
				<button class:right={rv && rv.right[i] === k} class:wrong={rv && rv.got[i] === k && rv.right[i] !== k} onclick={() => pick(k)} disabled={!live} aria-label="Shape {k + 1}">{@render shape(o, rv ? 'var(--ink)' : 'var(--key)')}</button>
			{/each}
		</div>
	</div>
{/each}

<style>
	.dots { display: flex; gap: 6px; padding: 4px 0 12px; }
	.dots i { flex: 1; height: 8px; border-radius: 4px; background: var(--panel); }
	.dots i.done { background: var(--key); }
	.dots i.now { background: var(--quiet); }
	.set { display: grid; gap: 14px; justify-items: center; animation: in 0.2s ease-out; }
	.show { width: min(38cqw, 170px); border-radius: 24px; background: var(--panel); padding: 10px; }
	.options { display: grid; gap: 10px; width: min(100%, 420px); grid-template-columns: repeat(4, 1fr); }
	.options.n4 { grid-template-columns: 1fr 1fr; width: min(100%, 330px, 46cqh); }
	.options.n6, .options.n9 { grid-template-columns: repeat(3, 1fr); width: min(100%, 400px, 56cqh); }
	.options.n12 { width: min(100%, 440px, 60cqh); }
	button { padding: 8%; border: 0; border-radius: 20px; background: var(--panel-2); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.18); }
	button:active { transform: translateY(2px); }
	svg { display: block; width: 100%; }
	.small { grid-template-columns: auto 1fr; align-items: center; margin-bottom: 10px; }
	.small.lone { grid-template-columns: 1fr; }
	.small .show { width: 62px; border-radius: 12px; padding: 4px; }
	.small .options { display: flex; flex-wrap: wrap; width: 100%; gap: 6px; }
	.small button { width: 50px; padding: 4px; border-radius: 10px; background: var(--panel-2); }
	.small button.right { background: var(--good); }
	.small button.wrong { background: var(--bad); }
	@keyframes in { from { transform: translateX(22px); opacity: 0; } }
</style>
