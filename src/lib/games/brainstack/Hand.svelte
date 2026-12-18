<!--
  Your power-up cards, tucked behind the bottom edge with their tops showing. Tap one to lift it out
  and see what it does, then use it.
-->
<script lang="ts">
	import CardFace from './CardFace.svelte';
	import { CARDS, type Card } from './types';

	let { cards, chosen = null, onuse, sfx }: {
		cards: Card[];
		/** Picked to go with the round about to start. */
		chosen?: number | null;
		onuse: (c: Card) => void;
		sfx: (n: string) => void;
	} = $props();
	let up = $state<number | null>(null);
	const SIZE = 62;
	const step = $derived(cards.length > 1 ? Math.min(38, 112 / (cards.length - 1)) : 0);
	const card = $derived(cards.find((c) => c.id === up) ?? null);
	function tap(c: Card) {
		if (up === c.id) return use(c);
		up = c.id;
		sfx('flip1');
	}
	function use(c: Card) {
		up = null;
		onuse(c);
	}
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && (up = null)} />

<div class="hand" style="width: {SIZE + step * (cards.length - 1)}px" role="group" aria-label="Your power-up cards">
	{#each cards as c, i (c.id)}
		<button class:up={up === c.id || chosen === c.id} style="left: {i * step}px; --t: {(i - (cards.length - 1) / 2) * 3}deg; z-index: {i}" onclick={() => tap(c)} aria-label="{CARDS[c.kind].name}: {CARDS[c.kind].text}" aria-expanded={up === c.id}><CardFace kind={c.kind} size={SIZE} /></button>
	{/each}
</div>
{#if card}
	<div class="lift">
		<CardFace kind={card.kind} size={104} />
		<div class="what">
			<b>{CARDS[card.kind].name}</b>
			<p class="soft small">{CARDS[card.kind].text} One card a day.</p>
			<div class="pair">
				<button class="btn" onclick={() => use(card)}>{chosen === card.id ? 'Put it back' : 'Use it'}</button>
				<button class="btn plain" onclick={() => ((up = null), sfx('tap'))}>Not now</button>
			</div>
		</div>
	</div>
{/if}

<style>
	.hand { position: relative; flex: none; align-self: flex-end; height: 58px; margin-bottom: calc(-1 * max(14px, env(safe-area-inset-bottom))); }
	.hand button { position: absolute; top: 0; padding: 0; border: 0; border-radius: 8px; background: none; transform: translateY(4px) rotate(var(--t)); transform-origin: 50% 160%; transition: transform 0.16s cubic-bezier(0.2, 0.9, 0.3, 1.3); filter: drop-shadow(-2px 0 3px rgba(0, 0, 0, 0.45)); }
	.hand button:hover { transform: translateY(-6px) rotate(var(--t)); }
	.hand button.up { transform: translateY(-16px) rotate(var(--t)); }
	.lift { position: absolute; left: 12px; right: 12px; bottom: 88px; z-index: 6; display: flex; align-items: center; gap: 14px; padding: 14px; border-radius: 22px; background: var(--panel-2); box-shadow: 0 10px 34px rgba(0, 0, 0, 0.55); animation: out 0.2s cubic-bezier(0.2, 0.9, 0.3, 1.2) both; }
	.what { flex: 1; min-width: 0; display: grid; gap: 4px; text-align: left; }
	.what b { font-size: 19px; }
	.pair { display: flex; gap: 8px; margin-top: 8px; }
	.pair .btn { flex: 1; min-height: 44px; padding: 0 8px 3px; font-size: 15px; white-space: nowrap; }
	.pair .plain { --c: var(--quiet); }
	@keyframes out { from { transform: translateY(40px) scale(0.92); opacity: 0; } }
</style>
