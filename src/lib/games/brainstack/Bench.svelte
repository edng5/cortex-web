<!-- Try any kind of round, as often as you like: for members, and while developing. Nothing counts. -->
<script lang="ts">
	import Icon from './Icon.svelte';
	import { FAMILIES, FAMILY_IDS, ROUNDS, type RoundId, info } from './types';

	let { dev, finished, onpick, onhome }: { dev: boolean; /** Today's stack is done. */ finished: boolean; onpick: (id: RoundId, seed: string) => void; onhome: () => void } = $props();
	const all = (Object.keys(ROUNDS) as RoundId[]).filter((id) => !info(id).retired);
	/** Their questions are the stack's own, so they wait (the server says so too). */
	const shut = (id: RoundId) => !dev && (id === 'news' || (id === 'onthisday' && !finished));
	const seed = () => String(Math.floor(Math.random() * 1e9));
</script>

<div class="scroll">
	<div class="column">
		<header><button class="round-btn" onclick={onhome} aria-label={dev ? 'Back to today' : 'Back to your page'}><Icon name="back" /></button><div><h2>Try any round</h2><p class="soft small">A fresh puzzle every time. Nothing counts.</p></div></header>
		{#each FAMILY_IDS as f (f)}
			<section>
				<h3>{FAMILIES[f].name}</h3>
				<div class="list">{#each all.filter((id) => info(id).family === f) as id (id)}<button style="background: var(--{f})" disabled={shut(id)} onclick={() => onpick(id, seed())}>{info(id).name}{info(id).capstone ? ' ★' : ''}</button>{/each}</div>
			</section>
		{/each}
		<p class="soft small">★ Capstones. Cards here are for trying too: none of yours are used.{#if !dev} This Week stays in the daily stack{finished ? '' : ', and On This Day opens once you’ve finished today’s'}, so nobody sees the answers early.{/if}</p>
	</div>
</div>

<style>
	header { display: flex; gap: 12px; align-items: center; padding-top: 14px; }
	.list { display: flex; flex-wrap: wrap; gap: 8px; }
	.list button:disabled { opacity: 0.35; }
	.list button { padding: 10px 14px; border: 0; border-radius: 12px; color: var(--dark); font-size: 15px; font-weight: 650; }
</style>
