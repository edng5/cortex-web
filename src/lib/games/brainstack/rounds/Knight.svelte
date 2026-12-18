<!-- A knight's route past enemy pieces, or (Capstone) counting a queen's moves. -->
<script lang="ts">
	import Icon from '../Icon.svelte';
	import Board from './Board.svelte';
	import Keypad from './Keypad.svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	let way = $state<number[]>([]);
	let typed = $state('');
	let hit = $state<number | null>(null);
	const at = $derived(way.length ? way[way.length - 1] : (p.from as number));
	const hops = (s: number) => [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]].map(([r, c]) => [(s >> 3) + r, (s & 7) + c]).filter(([r, c]) => r >= 0 && r < 8 && c >= 0 && c < 8).map(([r, c]) => r * 8 + c);
	const board = $derived.by(() => {
		const b = Array(64).fill('.');
		for (const [s, c] of Object.entries(p.pieces as Record<string, string>)) b[+s] = c;
		b[p.mode === 'count' ? p.from : at] = p.mode === 'count' ? 'Q' : 'N';
		return b as string[];
	});
	const rv = $derived(result?.reveal as { way?: number[]; to?: number[] } | undefined);
	const marks = $derived.by(() => {
		const out: Record<number, string> = {};
		if (p.mode === 'count') for (const s of rv?.to ?? []) out[s] = 'good';
		else {
			if (hit !== null || result) for (const s of p.bad) out[s] = 'seen';
			for (const s of rv?.way ?? []) out[s] = 'path';
			if (at !== p.to) out[p.to] = 'star';
		}
		return out;
	});
	function pick(s: number) {
		if (!live || p.mode === 'count' || at === p.to || !hops(at).includes(s) || s in p.pieces) return;
		if (p.bad.includes(s)) {
			hit = s;
			sfx('miss');
			setTimeout(() => (hit = null), 900);
			return;
		}
		way = [...way, s];
		sfx('move');
		set(way, 'part');
		if (s === p.to) submit(way);
	}
</script>

<Board {board} {marks} dots={live && p.mode !== 'count' && at !== p.to ? hops(at).filter((s) => !(s in p.pieces)) : []} onpick={pick} size={p.mode === 'count' ? '42cqh' : '56cqh'} />
{#if !result}
	{#if p.mode === 'count'}
		<Keypad {live} bind:typed onchange={() => set(typed, !!typed)} />
	{:else}
		<p class="tip" class:warn={hit !== null}>{hit !== null ? 'That square is attacked. Try another.' : `${way.length} move${way.length === 1 ? '' : 's'}`}</p>
		{#if way.length}<button class="btn plain again" onclick={() => ((way = way.slice(0, -1)), set(way, way.length > 0 && 'part'), sfx('tick2'))}><Icon name="undo" /> Take back</button>{/if}
	{/if}
{/if}

<style>
	.tip { text-align: center; font-weight: 650; padding: 4px 0 8px; }
	.warn { color: var(--ink); }
	.again { align-self: center; min-height: 44px; padding: 0 18px 3px; font-size: 15px; }
</style>
