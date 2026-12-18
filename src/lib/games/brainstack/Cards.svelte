<!-- Your power-up cards, on the home screen: what you're holding, what each one does, and when more come. -->
<script lang="ts">
	import CardFace from './CardFace.svelte';
	import NextPack from './NextPack.svelte';
	import { CARDS, type Card, type CardId, HAND_MAX } from './types';

	let { hand, used, nextPack, skew, sfx }: {
		hand: Card[];
		/** Today's one card has been played. */
		used: boolean;
		/** When the next pack arrives, or null if one's here to open. */
		nextPack: number | null;
		skew: number;
		sfx: (n: string) => void;
	} = $props();

	/** One of each kind, with how many. */
	const kinds = $derived([...new Set(hand.map((c) => c.kind))].map((kind) => ({ kind, n: hand.filter((c) => c.kind === kind).length })));
	let wide = $state(300);
	const size = $derived(Math.min(54, Math.floor((wide - 8 * (kinds.length - 1)) / Math.max(1, kinds.length))));
	let picked = $state<CardId | null>(null);
	const shown = $derived(kinds.find((k) => k.kind === picked) ?? null);
	function pick(k: CardId) {
		picked = picked === k ? null : k;
		sfx('flip1');
	}
</script>

<section class="panel">
	<h3>Your cards <span class="soft num">{hand.length} of {HAND_MAX}</span></h3>
	{#if kinds.length}
		<div class="row" bind:clientWidth={wide}>
			{#each kinds as k (k.kind)}
				<button class:on={picked === k.kind} onclick={() => pick(k.kind)} aria-pressed={picked === k.kind} aria-label="{CARDS[k.kind].name}{k.n > 1 ? `, ${k.n} of them` : ''}">
					<CardFace kind={k.kind} {size} />
					{#if k.n > 1}<span class="n num">×{k.n}</span>{/if}
				</button>
			{/each}
		</div>
		<p class="small" role="status">
			{#if shown}<b>{CARDS[shown.kind].name}.</b> <span class="soft">{CARDS[shown.kind].text}</span>
			{:else if used}<span class="soft">You’ve played today’s card. The rest keep for another day.</span>
			{:else}<span class="soft">Tap a card to see what it does. You can play one a day, before or during a round.</span>{/if}
		</p>
	{:else}
		<p class="small soft">None in hand just now. There are more in every weekly pack.</p>
	{/if}
	{#if nextPack !== null}<NextPack at={nextPack} {skew} />{/if}
</section>

<style>
	section { padding: 14px 16px; }
	h3 { display: flex; justify-content: space-between; margin: 0 0 10px; }
	h3 span { font-weight: 500; }
	.row { display: flex; gap: 8px; margin-bottom: 10px; }
	button { position: relative; flex: none; padding: 0; border: 0; border-radius: 8px; background: none; transition: transform 0.15s cubic-bezier(0.2, 0.9, 0.3, 1.3); }
	button:hover { transform: translateY(-3px); }
	button.on { transform: translateY(-5px); }
	button.on :global(.card) { outline: 3px solid var(--ink); outline-offset: -1px; }
	.n { position: absolute; right: -5px; bottom: -4px; padding: 1px 6px; border-radius: 999px; background: var(--ink); color: var(--bg); font-size: 12px; font-weight: 800; }
	/* (Room for two lines, so picking a card doesn't move what's below.) */
	.row + p { min-height: 2.8em; }
	p + :global(.wait) { margin-top: 12px; }
</style>
