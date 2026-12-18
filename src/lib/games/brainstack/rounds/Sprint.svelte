<!-- Sums against the clock. The tick (or Enter) goes to the next one. -->
<script lang="ts">
	import Keypad from './Keypad.svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	let got = $state<(number | null)[]>([]);
	let typed = $state('');
	const at = $derived(got.length);
	const all = $derived(typed ? [...got, Number(typed)] : got);
	function next() {
		if (!live) return;
		got = [...got, typed ? Number(typed) : null];
		typed = '';
		sfx('tap');
		set(got, 'part');
		if (got.length >= p.items.length) submit(got);
	}
	const rv = $derived(result?.reveal as { a: number[]; got: (number | null)[] } | undefined);
</script>

{#if rv}
	<ol class="review num">
		{#each rv.a as a, i (i)}<li class:ok={rv.got[i] === a}>{p.items[i]} = <b>{a}</b>{#if rv.got[i] !== a}<span class="soft">you: {rv.got[i] ?? 'skipped'}</span>{/if}</li>{/each}
	</ol>
{:else}
	<p class="done">{at} done</p>
	{#key at}<p class="sum num">{p.items[Math.min(at, p.items.length - 1)]}</p>{/key}
	<Keypad {live} bind:typed max={4} onchange={() => set(all, all.length > 0 && 'part')} onenter={next} />
{/if}

<style>
	.done { text-align: center; font-weight: 700; color: var(--soft); }
	.sum { text-align: center; font-size: clamp(46px, 15cqw, 72px); font-weight: 800; letter-spacing: -0.02em; padding: 8px 0 10px; animation: in 0.15s ease-out; }
	.review { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 6px; font-size: 16px; }
	.review li { padding: 8px 12px; border-radius: 10px; background: color-mix(in srgb, var(--bad) 45%, var(--panel)); }
	.review .ok { background: color-mix(in srgb, var(--good) 45%, var(--panel)); }
	.review .soft { font-size: 13px; margin-left: 6px; color: var(--ink); }
	@keyframes in { from { transform: translateX(18px); opacity: 0; } }
</style>
