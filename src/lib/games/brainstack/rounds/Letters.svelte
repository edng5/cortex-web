<!-- Build a word from eight letters: tap them, or type. -->
<script lang="ts">
	import Icon from '../Icon.svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx, check }: RoundProps = $props();
	// svelte-ignore state_referenced_locally
	let order = $state<number[]>(p.letters.split('').map((_: string, i: number) => i));
	let used = $state<number[]>([]);
	const word = $derived(used.map((i) => p.letters[i]).join(''));
	const send = () => set(word, word.length >= p.min);
	function add(i: number) {
		if (!live || used.includes(i)) return;
		used = [...used, i];
		sfx('tap');
		send();
	}
	function drop(k: number) {
		if (!live) return;
		used = used.filter((_, j) => j !== k);
		sfx('tick2');
		send();
	}
	function key(e: KeyboardEvent) {
		if (!live || e.ctrlKey || e.metaKey) return;
		if (e.key === 'Backspace') drop(used.length - 1);
		else if (/^[a-z]$/i.test(e.key)) {
			const i = order.find((x) => !used.includes(x) && p.letters[x] === e.key.toUpperCase());
			if (i !== undefined) add(i);
		}
	}
	const rv = $derived(result?.reveal as { others?: string[] } | undefined);
</script>

<svelte:window onkeydown={key} />

<div class="slots" aria-label="Your word: {word || 'empty'}">
	{#each Array(8) as _, k (k)}
		{#if used[k] !== undefined}<button class="tile" onclick={() => drop(k)}>{p.letters[used[k]]}</button>{:else}<span class="slot"></span>{/if}
	{/each}
</div>
{#if !result}
	<div class="tiles">
		{#each order as i (i)}<button class="tile" class:used={used.includes(i)} onclick={() => add(i)} aria-label={p.letters[i]}>{p.letters[i]}</button>{/each}
	</div>
	<div class="tools">
		<button class="btn plain" onclick={() => ((order = order.map((v) => ({ v, r: Math.random() })).sort((a, b) => a.r - b.r).map((x) => x.v)), sfx('tick2'))}>Shuffle</button>
		<button class="btn plain" onclick={() => ((used = []), send(), sfx('tick2'))} disabled={!used.length}><Icon name="erase" /> Clear</button>
		{#if check}<button class="btn" onclick={() => word && check.run(word)}>Check ({check.left})</button>{/if}
	</div>
{:else if rv?.others?.length}
	<p class="soft others">Also there: {rv.others.join(', ')}</p>
{/if}

<style>
	.slots, .tiles { display: grid; gap: 7px; width: min(100%, 470px); margin: 0 auto; }
	.slots { grid-template-columns: repeat(8, 1fr); padding: 22px 0 26px; }
	.tiles { grid-template-columns: repeat(4, 1fr); gap: 10px; }
	.slot { aspect-ratio: 0.84; border-radius: 12px; border: 3px dashed var(--quiet); }
	.tile { aspect-ratio: 0.84; padding: 0; border: 0; border-radius: 12px; background: var(--key); color: var(--dark); box-shadow: inset 0 4px 0 rgba(255, 255, 255, 0.28), inset 0 -4px 0 rgba(0, 0, 0, 0.14); font-size: clamp(20px, 6cqw, 30px); font-weight: 800; }
	.tiles .tile { background: var(--panel-2); color: var(--ink); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.18); aspect-ratio: 1.35; border-radius: 18px; font-size: 32px; }
	.tiles .tile:active { transform: translateY(2px); }
	.tile.used { opacity: 0.2; }
	.tools { display: flex; justify-content: center; gap: 10px; padding-top: 16px; }
	.tools .btn { min-height: 44px; padding: 0 16px 3px; font-size: 15px; }
	.others { text-align: center; }
</style>
