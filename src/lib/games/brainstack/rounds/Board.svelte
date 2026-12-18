<!-- A chess board to tap: pieces as letters on 64 squares, with marks the rounds put on it. -->
<script lang="ts">
	let { board, flip = false, marks = {}, dots = [], onpick, size = '56cqh' }: {
		board: string[]; flip?: boolean; marks?: Record<number, string>; dots?: number[]; onpick?: (sq: number) => void; size?: string;
	} = $props();
	const GLYPH: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
	const NAME: Record<string, string> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
	const order = $derived(Array.from({ length: 64 }, (_, i) => (flip ? 63 - i : i)));
	const sq = (i: number) => 'abcdefgh'[i & 7] + (8 - (i >> 3));
</script>

<div class="board" style="--size: {size}">
	{#each order as s (s)}
		{@const c = board[s]}
		<button class:dark={((s >> 3) + (s & 7)) % 2 === 1} class={marks[s] ?? ''} class:dot={dots.includes(s)} class:take={dots.includes(s) && c !== '.'} onclick={() => onpick?.(s)} aria-label="{sq(s)}{c !== '.' ? `, ${c === c.toUpperCase() ? 'white' : 'black'} ${NAME[c.toLowerCase()]}` : ''}">
			{#if c !== '.'}<span class="piece" class:white={c === c.toUpperCase()}>{GLYPH[c.toLowerCase()]}&#xFE0E;</span>{/if}
		</button>
	{/each}
</div>

<style>
	.board { display: grid; grid-template-columns: repeat(8, 1fr); width: min(100%, 460px, var(--size)); margin: 4px auto 8px; border-radius: 14px; overflow: hidden; user-select: none; }
	button { position: relative; aspect-ratio: 1; display: grid; place-items: center; padding: 0; border: 0; background: #ced1d9; overflow: hidden; }
	button.dark { background: #7c818e; }
	.piece { font-family: 'Segoe UI Symbol', 'Apple Symbols', 'Noto Sans Symbols 2', 'DejaVu Sans', sans-serif; font-size: min(11cqw, 52px, calc(var(--size) * 0.112)); line-height: 1; color: #15161a; -webkit-text-stroke: 1px #f5f6f8; paint-order: stroke fill; }
	.piece.white { color: #fff; -webkit-text-stroke: 3px #15161a; }
	button.from { background: color-mix(in srgb, var(--key) 45%, #ced1d9); }
	button.dark.from { background: color-mix(in srgb, var(--key) 55%, #7c818e); }
	button.to, button.dark.to { background: var(--key); }
	button.good, button.dark.good { background: #37d688; }
	button.best { box-shadow: inset 0 0 0 4px #37d688; }
	button.star::before { content: '★'; position: absolute; font-size: min(9cqw, 40px); color: var(--knowledge); -webkit-text-stroke: 1.5px #15161a; paint-order: stroke fill; }
	button.seen { background: #f3aaa0; }
	button.dark.seen { background: #cf6f63; }
	button.path { box-shadow: inset 0 0 0 4px var(--knowledge); }
	button.dot::after { content: ''; position: absolute; width: 30%; aspect-ratio: 1; border-radius: 50%; background: rgba(0, 0, 0, 0.45); }
	button.take::after { width: 88%; background: none; border: 4px solid rgba(0, 0, 0, 0.5); }
</style>
