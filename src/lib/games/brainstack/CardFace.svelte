<!-- A power-up card. Rarer cards have more going on: a foil edge, then a moving shine. -->
<script lang="ts">
	import Icon from './Icon.svelte';
	import Logo from './Logo.svelte';
	import { CARDS, type CardId } from './types';

	let { kind, size = 130, back = false }: { kind: CardId; size?: number; back?: boolean } = $props();
	const c = $derived(CARDS[kind]);
	const COL: Record<CardId, string> = { time: 'logic', double: 'knowledge', second: 'sound', shield: 'speed', hint: 'words', peek: 'eye', pass: 'gold', fresh: 'prism' };
	const RARE = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', epic: 'Very rare', legend: 'Super rare' };
</script>

<span class="card {c.rarity} c-{COL[kind]}" class:back style="--w: {size}px">
	{#if back}
		<Logo word={false} size={size * 0.5} />
	{:else}
		<!-- In the corner, so it shows which card it is when only its top does. -->
		<span class="index"><Icon name={kind} size={size * 0.27} /></span>
		<!-- (A middling card has no room for the big picture as well as the words.) -->
		{#if size < 90 || size >= 120}<span class="art"><Icon name={kind} size={size * 0.42} /></span>{:else}<span class="gap"></span>{/if}
		{#if size >= 90}
			<b>{c.name}</b>
			<span class="text">{c.text}</span>
			<span class="rarity">{RARE[c.rarity]}</span>
		{/if}
	{/if}
</span>

<style>
	.card { --c: var(--logic); position: relative; display: flex; flex-direction: column; align-items: center; gap: calc(var(--w) * 0.035); width: var(--w); height: calc(var(--w) * 1.5); padding: calc(var(--w) * 0.07); border-radius: calc(var(--w) * 0.12); background: var(--c); color: #15161a; text-align: center; overflow: hidden; box-shadow: inset 0 0 0 calc(var(--w) * 0.025) rgba(255, 255, 255, 0.55); }
	.c-knowledge { --c: #ffbe2e; }
	.c-logic { --c: #45a3ff; }
	.c-speed { --c: #ff6f5e; }
	.c-words { --c: #ff7dc0; }
	.c-eye { --c: #b98aff; }
	.c-sound { --c: #37d688; }
	.c-gold { --c: linear-gradient(135deg, #ffbe2e, #ff6f5e 30%, #ff7dc0 50%, #b98aff 68%, #45a3ff 84%, #37d688); }
	/* The rarest is the dark one, with every colour round its edge. */
	.c-prism:not(.back) { border: calc(var(--w) * 0.045) solid transparent; padding: calc(var(--w) * 0.025); background: radial-gradient(circle at 50% 42%, #3a3350, #17181d 72%) padding-box, conic-gradient(from 20deg, #ffbe2e, #ff6f5e, #ff7dc0, #b98aff, #45a3ff, #37d688, #ffbe2e) border-box; color: #fff; box-shadow: 0 0 calc(var(--w) * 0.12) rgba(185, 138, 255, 0.55); }
	.c-prism .index { background: rgba(255, 255, 255, 0.16); }
	.c-prism .art { background: rgba(255, 255, 255, 0.1); }
	.index { align-self: flex-start; display: grid; place-items: center; flex: none; width: calc(var(--w) * 0.4); height: calc(var(--w) * 0.4); margin: calc(var(--w) * -0.02) 0 0 calc(var(--w) * -0.02); border-radius: calc(var(--w) * 0.1); background: rgba(255, 255, 255, 0.72); }
	.gap { flex: 1; }
	.art { display: grid; place-items: center; width: 100%; flex: 1; min-height: 0; border-radius: calc(var(--w) * 0.08); background: rgba(255, 255, 255, 0.34); }
	b { font-size: calc(var(--w) * 0.115); line-height: 1.1; font-weight: 800; }
	.text { font-size: max(10px, calc(var(--w) * 0.077)); line-height: 1.22; font-weight: 550; }
	.rarity { font-size: max(9px, calc(var(--w) * 0.066)); font-weight: 750; opacity: 0.75; }
	.back { justify-content: center; background: var(--panel-2); box-shadow: inset 0 0 0 calc(var(--w) * 0.03) var(--quiet); }
	.rare:not(.back)::after, .epic:not(.back)::after, .legend:not(.back)::after { content: ''; position: absolute; inset: -40%; background: linear-gradient(115deg, transparent 42%, rgba(255, 255, 255, 0.65) 50%, transparent 58%); animation: shine 2.6s ease-in-out infinite; pointer-events: none; }
	.epic:not(.back) { box-shadow: inset 0 0 0 calc(var(--w) * 0.03) #fff; }
	@keyframes shine { from { transform: translateX(-60%); } 60%, to { transform: translateX(60%); } }
</style>
