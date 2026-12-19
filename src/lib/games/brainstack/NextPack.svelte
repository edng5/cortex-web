<!-- The wait for the next weekly pack, counted down to the second. (Everyone's arrives on Monday, at 1 am Eastern Time.) -->
<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from './Icon.svelte';

	let { at, skew }: { /** When it arrives, by the server's clock. */ at: number; /** The server's clock minus this one. */ skew: number } = $props();
	let now = $state(Date.now());
	onMount(() => {
		const h = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(h);
	});
	const WEEK = 7 * 86_400_000;
	const left = $derived(Math.max(0, at - now - skew));
	const parts = $derived.by(() => {
		const s = Math.ceil(left / 1000), two = (n: number) => String(n).padStart(2, '0');
		const all: [string, string][] = [[String(Math.floor(s / 86_400)), 'd'], [two(Math.floor(s / 3600) % 24), 'h'], [two(Math.floor(s / 60) % 60), 'm'], [two(s % 60), 's']];
		return s >= 86_400 ? all : all.slice(1);
	});
</script>

<div class="wait" role="timer" aria-label="Next pack in {parts.map(([n, u]) => `${Number(n)}${u}`).join(' ')}">
	<Icon name="cards" size={22} />
	<div class="mid">
		<span>{left ? 'Next pack in' : 'Your next pack is arriving…'}</span>
		<span class="bar"><i style="width: {100 * Math.min(1, Math.max(0, 1 - left / WEEK))}%"></i></span>
	</div>
	{#if left}<b class="num" aria-hidden="true">{#each parts as [n, u] (u)}<span>{n}<small>{u}</small></span>{/each}</b>{/if}
</div>

<style>
	.wait { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 14px; background: var(--panel-2); text-align: left; }
	.wait > :global(svg) { flex: none; color: var(--knowledge); }
	.mid { flex: 1; min-width: 0; display: grid; gap: 6px; font-size: 13.5px; font-weight: 600; white-space: nowrap; }
	.bar { height: 6px; border-radius: 3px; background: var(--quiet); overflow: hidden; }
	.bar i { display: block; height: 100%; border-radius: 3px; background: linear-gradient(90deg, var(--words), var(--eye), var(--logic)); transition: width 1s linear; }
	b { display: flex; gap: 5px; font-size: 16.5px; font-weight: 800; }
	small { margin-left: 1px; font-size: 12px; font-weight: 650; color: var(--soft); }
</style>
