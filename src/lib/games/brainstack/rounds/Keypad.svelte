<!-- A number pad, so a phone's keyboard never covers the puzzle. Typing works too. -->
<script lang="ts">
	import Icon from '../Icon.svelte';

	let { live, typed = $bindable(''), onchange, onenter, max = 4 }: { live: boolean; typed?: string; onchange: () => void; onenter?: () => void; max?: number } = $props();
	function put(k: string) {
		if (!live) return;
		typed = k === 'x' ? typed.slice(0, -1) : (typed + k).slice(0, max);
		onchange();
	}
	function key(e: KeyboardEvent) {
		if (/^\d$/.test(e.key)) put(e.key);
		else if (e.key === 'Backspace') put('x');
		else if (e.key === 'Enter' && onenter) {
			e.preventDefault();
			e.stopImmediatePropagation();
			onenter();
		}
	}
</script>

<svelte:window onkeydown={key} />

<output class="num" aria-live="off">{typed || '?'}</output>
<div class="pad">
	{#each ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'] as k (k)}<button onpointerdown={() => put(k)} tabindex="-1">{k}</button>{/each}
	<button onpointerdown={() => put('x')} aria-label="Delete" tabindex="-1"><Icon name="erase" size={22} /></button>
	{#if onenter}<button class="ok" onpointerdown={() => live && onenter?.()} aria-label="Next" tabindex="-1"><Icon name="check" size={24} /></button>{/if}
</div>

<style>
	output { display: block; margin: 2px auto 10px; min-width: 130px; padding: 4px 20px; border-radius: 16px; background: var(--panel); font-size: 34px; font-weight: 800; text-align: center; }
	.pad { display: grid; grid-template-columns: repeat(6, 1fr); gap: 7px; width: min(100%, 430px); margin: 0 auto; }
	button { min-height: 50px; display: grid; place-items: center; border: 0; border-radius: 14px; background: var(--panel-2); box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.18); font-size: 22px; font-weight: 750; touch-action: manipulation; }
	button:active { transform: translateY(2px); }
	.ok { background: var(--key); color: var(--dark); }
</style>
