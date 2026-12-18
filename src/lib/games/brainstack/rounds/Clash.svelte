<!-- The word says one colour, the ink is another: tap the ink. -->
<script lang="ts">
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	let got = $state<number[]>([]);
	const INK: Record<string, string> = { red: '#ff5340', blue: '#3b94ff', green: '#2bcf7d', yellow: '#ffc933', purple: '#b07aff' };
	const at = $derived(Math.min(got.length, p.items.length - 1));
	function pick(k: number) {
		if (!live || got.length >= p.items.length) return;
		got = [...got, k];
		sfx('tap');
		set(got, 'part');
		if (got.length === p.items.length) submit(got);
	}
</script>

<svelte:window onkeydown={(e) => { if (/^[1-5]$/.test(e.key)) pick(+e.key - 1); }} />

<p class="soft count num">{got.length} done</p>
{#key at}<p class="word" style="color: {INK[p.items[at].ink]}">{p.items[at].w}</p>{/key}
{#if !result}
	<div class="inks">{#each p.inks as c, k (c)}<button style="background: {INK[c]}" onpointerdown={() => pick(k)} aria-label={c}></button>{/each}</div>
	<p class="soft tip">Tap the colour you see, not the one you read.</p>
{/if}

<style>
	.count { text-align: center; font-weight: 650; }
	.word { flex: 1; min-height: 140px; max-height: 260px; display: grid; place-items: center; margin: 8px 0 18px; border-radius: 28px; background: var(--panel); font-size: clamp(52px, 17cqw, 92px); font-weight: 850; letter-spacing: -0.02em; animation: in 0.12s ease-out; }
	.inks { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; }
	.inks button { aspect-ratio: 0.95; max-height: 96px; width: 100%; border: 0; border-radius: 22px; box-shadow: inset 0 6px 0 rgba(255, 255, 255, 0.3), inset 0 -6px 0 rgba(0, 0, 0, 0.14); touch-action: manipulation; }
	.inks button:active { transform: scale(0.94); }
	.tip { text-align: center; font-size: 14px; padding-top: 14px; }
	@keyframes in { from { transform: scale(0.86); } }
</style>
