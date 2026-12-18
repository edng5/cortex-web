<!-- Put the cards in order: drag them, or use the arrow keys. -->
<script lang="ts">
	import { onMount } from 'svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, sfx }: RoundProps = $props();
	// svelte-ignore state_referenced_locally
	let order = $state<string[]>([...p.items]);
	onMount(() => set(order, true));
	let rows = $state<HTMLElement>();
	/** The card in hand: how far it's moved, and `z`, how much the screen is scaled. */
	let held = $state<{ item: string; y: number; from: number; h: number; z: number } | null>(null);

	function down(e: PointerEvent, item: string) {
		if (!live || result) return;
		const el = e.currentTarget as HTMLElement;
		el.setPointerCapture(e.pointerId);
		const z = el.getBoundingClientRect().height / el.offsetHeight || 1;
		held = { item, y: 0, from: e.clientY / z, h: el.offsetHeight + 8, z };
		sfx('tap');
	}
	function move(e: PointerEvent) {
		if (!held) return;
		held.y = e.clientY / held.z - held.from;
		const i = order.indexOf(held.item);
		const to = Math.max(0, Math.min(order.length - 1, i + Math.round(held.y / held.h)));
		if (to === i) return;
		shift(held.item, to);
		held.from += (to - i) * held.h;
		held.y = e.clientY / held.z - held.from;
	}
	function shift(item: string, to: number) {
		const next = order.filter((x) => x !== item);
		next.splice(to, 0, item);
		order = next;
		set(order, true);
		sfx('tick2');
	}
	const up = () => (held = null);
	function key(e: KeyboardEvent, item: string) {
		const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
		if (!d || !live) return;
		e.preventDefault();
		const to = order.indexOf(item) + d;
		if (to < 0 || to >= order.length) return;
		shift(item, to);
		queueMicrotask(() => (rows?.children[to] as HTMLElement)?.focus());
	}
	const truth = $derived((result?.reveal as { order: string[] } | undefined)?.order);
</script>

<p class="ask">{p.q}</p>
<p class="end soft">{p.lo}</p>
<div class="rows" bind:this={rows} role="list">
	{#each truth ?? order as item, i (item)}
		{@const was = order.indexOf(item)}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
		<div class="row" class:held={held?.item === item} class:right={truth && was === i} class:wrong={truth && was !== i} style={held?.item === item ? `transform: translateY(${held.y}px) scale(1.03)` : ''} role="listitem" tabindex={live ? 0 : -1}
			onpointerdown={(e) => down(e, item)} onpointermove={move} onpointerup={up} onpointercancel={up} onkeydown={(e) => key(e, item)} aria-label="{item}, place {i + 1} of {order.length}. Arrow keys move it.">
			<span class="grip" aria-hidden="true">{truth ? i + 1 : '⠿'}</span>
			<span class="t">{item}</span>
			{#if truth && was !== i}<span class="was">you had {was + 1}</span>{/if}
		</div>
	{/each}
</div>
<p class="end soft">{p.hi}</p>

<style>
	.ask { font-size: 22px; font-weight: 700; padding: 4px 0 8px; }
	.end { font-size: 14px; font-weight: 600; padding: 2px 4px; }
	.rows { display: grid; gap: 8px; }
	.row { display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 8px 16px 8px 12px; border-radius: 14px; background: var(--panel-2); box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.16); font-weight: 650; cursor: grab; touch-action: none; user-select: none; transition: transform 0.12s ease; }
	.row.held { position: relative; z-index: 2; background: var(--key); color: var(--dark); cursor: grabbing; transition: none; }
	.grip { width: 22px; text-align: center; color: var(--soft); }
	.held .grip { color: inherit; }
	.right { background: var(--good); color: var(--dark); cursor: default; }
	.right .grip, .wrong .grip { color: inherit; }
	.wrong { cursor: default; }
	.was { margin-left: auto; font-size: 14px; font-weight: 500; color: var(--soft); }
</style>
