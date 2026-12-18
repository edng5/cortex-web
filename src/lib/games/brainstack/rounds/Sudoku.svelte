<!-- A 6×6 sudoku: tap a square, then a number (or type it). -->
<script lang="ts">
	import Icon from '../Icon.svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	// svelte-ignore state_referenced_locally
	let g = $state<number[]>([...p.grid]);
	// svelte-ignore state_referenced_locally
	let at = $state<number>(p.grid.indexOf(0));
	const box = (i: number) => Math.floor(Math.floor(i / 6) / 2) * 2 + Math.floor((i % 6) / 3);
	const sees = (a: number, b: number) => Math.floor(a / 6) === Math.floor(b / 6) || a % 6 === b % 6 || box(a) === box(b);
	const clash = $derived(g.map((v, i) => !!v && g.some((w, j) => j !== i && w === v && sees(i, j))));
	const full = $derived((result?.reveal as { full: number[] } | undefined)?.full);
	function put(v: number) {
		if (!live || p.grid[at]) return;
		g[at] = g[at] === v ? 0 : v;
		sfx('tap');
		const done = g.every(Boolean);
		set([...g], done || 'part');
		if (done && !g.some((x, i) => g.some((y, j) => j !== i && x === y && sees(i, j)))) submit([...g]);
	}
	function key(e: KeyboardEvent) {
		if (!live) return;
		const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -6, ArrowDown: 6 }[e.key];
		if (d) {
			e.preventDefault();
			at = (at + d + 36) % 36;
		} else if (/^[1-6]$/.test(e.key)) put(+e.key);
		else if (['Backspace', 'Delete', '0'].includes(e.key)) put(g[at]);
	}
</script>

<svelte:window onkeydown={key} />

<div class="board" role="grid" aria-label="Sudoku">
	{#each g as v, i (i)}
		{@const shown = full ? full[i] : v}
		<button class:given={p.grid[i]} class:at={!result && i === at} class:same={!result && v && v === g[at]} class:sees={!result && i !== at && sees(i, at)} class:clash={!result && clash[i] && !p.grid[i]} class:wrong={full && !p.grid[i] && v !== full[i]} class:right={full && !p.grid[i] && v === full[i]}
			class:rb={i % 6 === 2} class:bb={[1, 3].includes(Math.floor(i / 6))} onclick={() => ((at = i), sfx('tap'))} aria-label="Row {Math.floor(i / 6) + 1}, column {(i % 6) + 1}: {shown || 'empty'}">{shown || ''}</button>
	{/each}
</div>
{#if !result}
	<div class="keys">
		{#each [1, 2, 3, 4, 5, 6] as n (n)}<button onclick={() => put(n)}>{n}</button>{/each}
		<button onclick={() => put(g[at])} aria-label="Clear"><Icon name="erase" size={22} /></button>
	</div>
{/if}

<style>
	.board { flex: 0 1 auto; display: grid; grid-template-columns: repeat(6, 1fr); width: min(100%, 400px, 54cqh); margin: 4px auto 12px; border-radius: 16px; overflow: hidden; background: var(--quiet); gap: 2px; padding: 3px; }
	.board button { aspect-ratio: 1; border: 0; border-radius: 5px; background: var(--panel); font-size: clamp(19px, 5.6cqw, 27px); font-weight: 650; color: var(--key); }
	.board .given { background: var(--panel-2); color: var(--ink); font-weight: 750; }
	.board .sees { background: color-mix(in srgb, var(--key) 22%, var(--panel)); }
	.board .same { background: color-mix(in srgb, var(--key) 48%, var(--panel)); }
	.board .at { background: var(--key); color: var(--dark) !important; }
	.board .clash { background: var(--bad); color: var(--dark) !important; }
	.board .right { background: var(--good); color: var(--dark) !important; }
	.board .wrong { background: var(--bad); color: var(--dark) !important; }
	.rb { margin-right: 4px; }
	.bb { margin-bottom: 4px; }
	.keys { display: flex; gap: 6px; width: min(100%, 440px); margin: 0 auto; }
	.keys button { flex: 1; height: 54px; display: grid; place-items: center; border: 0; border-radius: 14px; background: var(--panel-2); box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.18); font-size: 22px; font-weight: 750; }
	.keys button:active { transform: translateY(2px); }
</style>
