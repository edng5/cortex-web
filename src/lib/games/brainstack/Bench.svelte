<!-- While developing: try any kind of round, as often as you like. Nothing counts. -->
<script lang="ts">
	import Icon from './Icon.svelte';
	import { FAMILIES, FAMILY_IDS, ROUNDS, type RoundId, info } from './types';

	let { onpick, onhome }: { onpick: (id: RoundId, seed: string) => void; onhome: () => void } = $props();
	const all = Object.keys(ROUNDS) as RoundId[];
	const seed = () => String(Math.floor(Math.random() * 1e9));
</script>

<div class="scroll">
	<div class="column">
		<header><button class="round-btn" onclick={onhome} aria-label="Back to today"><Icon name="back" /></button><div><h2>Try any round</h2><p class="soft small">A fresh puzzle every time. Nothing counts, and this page only exists while developing.</p></div></header>
		{#each FAMILY_IDS as f (f)}
			<section>
				<h3>{FAMILIES[f].name}</h3>
				<div class="list">{#each all.filter((id) => info(id).family === f) as id (id)}<button style="background: var(--{f})" onclick={() => onpick(id, seed())}>{info(id).name}{info(id).capstone ? ' ★' : ''}</button>{/each}</div>
			</section>
		{/each}
		<p class="soft small">★ Capstones. Cards here are for trying too: none of yours are used.</p>
	</div>
</div>

<style>
	header { display: flex; gap: 12px; align-items: center; padding-top: 14px; }
	.list { display: flex; flex-wrap: wrap; gap: 8px; }
	.list button { padding: 10px 14px; border: 0; border-radius: 12px; color: var(--dark); font-size: 15px; font-weight: 650; }
</style>
