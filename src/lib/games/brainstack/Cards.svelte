<!-- Your power-up cards, on the home screen: what you're holding, what each one does, and when more come.
     A Fresh Start is used right here; the rest are played in a round. -->
<script lang="ts">
	import CardFace from './CardFace.svelte';
	import NextPack from './NextPack.svelte';
	import Radar from './Radar.svelte';
	import { ApiError, buzz, get, post } from './api';
	import { CARDS, type Card, type CardId, type Family, HAND_MAX } from './types';

	let { hand, used, nextPack, skew, sfx, onfresh }: {
		hand: Card[];
		/** Today's one card has been played. */
		used: boolean;
		/** When the next pack arrives, or null if one's here to open. */
		nextPack: number | null;
		skew: number;
		sfx: (n: string) => void;
		/** A card was used here, so the hand has changed. */
		onfresh: () => void;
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

	// ── Fresh Start: your graph as it is, then gone ──
	type Families = Partial<Record<Family, { avg: number; n: number }>>;
	let step = $state<'' | 'ask' | 'busy' | 'done'>('');
	let families = $state<Families>({});
	let problem = $state('');
	const blank = $derived(!Object.keys(families).length);
	async function ask() {
		sfx('tap');
		problem = '';
		try {
			families = (await get<{ families: Families }>('profile')).families;
			step = 'ask';
		} catch (err) {
			problem = err instanceof ApiError ? err.message : 'Couldn’t load your graph. Try again.';
		}
	}
	async function wipe() {
		step = 'busy';
		problem = '';
		try {
			await post('fresh', {});
			step = 'done';
			sfx('flip4');
			buzz([30, 40, 30, 40, 80]);
		} catch (err) {
			problem = err instanceof ApiError ? err.message : 'Something went wrong. Try again.';
			step = 'ask';
		}
	}
	function close() {
		const changed = step === 'done';
		step = '';
		picked = null;
		sfx('tap');
		if (changed) onfresh();
	}
</script>

<section class="panel" class:fresh={step}>
	{#if step}
		<h3>{step === 'done' ? 'A fresh start' : blank ? 'Nothing to wipe yet' : 'Wipe your strengths graph?'}</h3>
		<Radar {families} gone={step === 'done' || blank} small />
		<p class="small soft" role="status">
			{#if problem}{problem}
			{:else if step === 'done'}Your graph is blank. It fills in again from your next round.
			{:else if blank}Your graph is blank already, so hang on to this card for later.
			{:else}Every family goes back to blank, and you can’t undo it. Your points, streak, badges and leaderboard places all stay.{/if}
		</p>
		<div class="pair">
			{#if step === 'done' || blank}<button class="btn" onclick={close}>{step === 'done' ? 'Done' : 'Keep it'}</button>
			{:else}
				<button class="btn" onclick={wipe} disabled={step === 'busy'}>Wipe it</button>
				<button class="btn plain" onclick={close} disabled={step === 'busy'}>Not now</button>
			{/if}
		</div>
	{:else}
		<h3>Your cards <span class="soft num">{hand.filter((c) => CARDS[c.kind].when !== 'menu').length} of {HAND_MAX}</span></h3>
		{#if kinds.length}
			<div class="row" bind:clientWidth={wide}>
				{#each kinds as k (k.kind)}
					<button class="one" class:on={picked === k.kind} onclick={() => pick(k.kind)} aria-pressed={picked === k.kind} aria-label="{CARDS[k.kind].name}{k.n > 1 ? `, ${k.n} of them` : ''}">
						<CardFace kind={k.kind} {size} />
						{#if k.n > 1}<span class="n num">×{k.n}</span>{/if}
					</button>
				{/each}
			</div>
			<p class="small" role="status">
				{#if problem}{problem}
				{:else if shown}<b>{CARDS[shown.kind].name}.</b> <span class="soft">{CARDS[shown.kind].text}{CARDS[shown.kind].when === 'menu' ? ' It’s used here, not in a round.' : ''}</span>
				{:else if used}<span class="soft">You’ve played today’s card. The rest keep for another day.</span>
				{:else}<span class="soft">Tap a card to see what it does. You can play one a day, before or during a round.</span>{/if}
			</p>
			{#if shown && CARDS[shown.kind].when === 'menu'}<button class="btn wide use" onclick={ask}>Use it</button>{/if}
		{:else}
			<p class="small soft">None in hand just now. There are more in every weekly pack.</p>
		{/if}
		{#if nextPack !== null}<NextPack at={nextPack} {skew} />{/if}
	{/if}
</section>

<style>
	section { padding: 14px 16px; }
	h3 { display: flex; justify-content: space-between; margin: 0 0 10px; }
	h3 span { font-weight: 500; }
	.fresh { display: grid; gap: 10px; text-align: center; }
	.fresh h3 { justify-content: center; margin: 0; }
	.fresh p { min-height: 4.2em; text-wrap: balance; }
	.pair { display: flex; gap: 10px; }
	.pair .btn { flex: 1; }
	.pair .plain { --c: var(--quiet); }
	.row { display: flex; gap: 8px; margin-bottom: 10px; }
	.one { position: relative; flex: none; padding: 0; border: 0; border-radius: 8px; background: none; transition: transform 0.15s cubic-bezier(0.2, 0.9, 0.3, 1.3); }
	.one:hover { transform: translateY(-3px); }
	.one.on { transform: translateY(-5px); }
	.one.on :global(.card) { outline: 3px solid var(--ink); outline-offset: -1px; }
	.n { position: absolute; right: -5px; bottom: -4px; padding: 1px 6px; border-radius: 999px; background: var(--ink); color: var(--bg); font-size: 12px; font-weight: 800; }
	/* (Room for two lines, so picking a card doesn't move what's below.) */
	.row + p { min-height: 2.8em; }
	.use { margin-top: 10px; }
	p + :global(.wait), .use + :global(.wait) { margin-top: 12px; }
</style>
