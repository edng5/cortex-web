<!-- From one word to another, changing a letter at a time. -->
<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '../Icon.svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	let steps = $state<string[]>([]);
	let typed = $state('');
	let note = $state('');
	let box = $state<HTMLInputElement>();
	onMount(() => box?.focus({ preventScroll: true }));
	// svelte-ignore state_referenced_locally
	const known = new Set((p.words as string).match(/.{4}/g));
	const at = $derived(steps[steps.length - 1] ?? p.from);
	const off = (a: string, b: string) => [...a].filter((c, i) => c !== b[i]).length;
	function add(e: SubmitEvent) {
		e.preventDefault();
		const w = typed.trim().toLowerCase();
		if (!live || w.length !== 4) return;
		if (off(w, at) !== 1) note = `Change exactly one letter of ${at.toUpperCase()}`;
		else if (!known.has(w)) note = `${w.toUpperCase()} isn’t in the dictionary`;
		else if (steps.includes(w)) note = 'You’ve used that one';
		else {
			steps = [...steps, w];
			typed = note = '';
			sfx('move');
			set(steps, 'part');
			if (w === p.to) submit(steps);
			return;
		}
		sfx('miss');
	}
	const way = $derived((result?.reveal as { way: string[] } | undefined)?.way);
</script>

{#snippet rung(w: string, prev: string | null, kind: string)}
	<div class="rung {kind}">{#each w.toUpperCase() as c, i (i)}<span class:hot={w[i] === p.to[i]} class:new={prev && prev[i] !== w[i]}>{c}</span>{/each}</div>
{/snippet}

<div class="ladder">
	{#each way ?? [p.from, ...steps] as w, i (i + w)}{@render rung(w, i ? (way ?? [p.from, ...steps])[i - 1] : null, i ? '' : 'end')}{/each}
	{#if !result}
		<form onsubmit={add}>
			<input class="field" bind:this={box} bind:value={typed} oninput={() => (note = '')} maxlength="4" placeholder="Next word" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="next" disabled={!live} />
			<button class="btn" aria-label="Add this word"><Icon name="plus" /></button>
			{#if steps.length}<button type="button" class="btn plain" onclick={() => ((steps = steps.slice(0, -1)), set(steps, steps.length > 0 && 'part'), sfx('tick2'))} aria-label="Take back"><Icon name="undo" /></button>{/if}
		</form>
		<p class="note" role="status">{note}</p>
		{@render rung(p.to, null, 'goal')}
	{/if}
</div>

<style>
	.ladder { display: grid; justify-items: center; gap: 6px; padding-top: 6px; }
	.rung { display: flex; gap: 5px; animation: in 0.2s ease-out; }
	.rung span { width: 46px; height: 46px; display: grid; place-items: center; border-radius: 12px; background: var(--panel-2); font-size: 24px; font-weight: 800; }
	.rung .hot { background: var(--key); color: var(--dark); }
	.rung .new { outline: 3px solid var(--ink); outline-offset: -3px; }
	.goal span, .goal .hot { background: none; border: 3px solid var(--key); color: var(--ink); }
	form { display: flex; gap: 8px; width: min(100%, 320px); margin-top: 6px; }
	.field { text-transform: uppercase; letter-spacing: 0.2em; text-align: center; font-weight: 800; }
	.field::placeholder { text-transform: none; letter-spacing: 0; }
	form .btn { padding: 0 16px 4px; }
	.note { min-height: 22px; font-size: 14px; font-weight: 600; }
	@keyframes in { from { transform: translateY(-10px); opacity: 0; } }
</style>
