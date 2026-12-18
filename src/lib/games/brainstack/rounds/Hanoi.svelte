<!--
  Tower of Hanoi, with blocks: get them all onto the post with the flag, one at a time, never a wider
  one on a narrower one. Tap a post to pick up its top block, then the post to put it on (or drag it).
-->
<script lang="ts">
	import Icon from '../Icon.svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	const n = $derived((p.at as number[]).length);
	/** Moves made: from which post, to which. */
	let moves = $state<[number, number][]>([]);
	let held = $state<number | null>(null);
	let no = $state(-1);
	let over = $state(false);
	let el = $state<HTMLElement>();
	/** Where each block is (0: the narrowest), after the moves so far. */
	const at = $derived.by(() => {
		const a = [...(p.at as number[])];
		for (const [from, to] of moves) a[a.indexOf(from)] = to;
		return a;
	});
	const top = (post: number) => at.indexOf(post);
	const done = $derived(at.every((x) => x === p.goal));
	const COL = ['--knowledge', '--sound', '--logic', '--eye', '--words', '--speed'];

	function tap(post: number) {
		if (!live || over || result) return;
		no = -1;
		if (held === null) {
			if (top(post) < 0) return;
			held = post;
			return sfx('tap');
		}
		if (held === post) {
			held = null;
			return sfx('tick2');
		}
		const a = top(held), b = top(post);
		if (b >= 0 && b < a) {
			no = post;
			held = null;
			return sfx('miss');
		}
		// Straight back where it came from: that's taking the last move back.
		const last = moves[moves.length - 1];
		moves = last && last[0] === post && last[1] === held ? moves.slice(0, -1) : [...moves, [held, post]];
		held = null;
		sfx('lock');
		set(moves, moves.length > 0 && 'part');
		if (done) {
			over = true;
			sfx('good');
			setTimeout(() => submit(moves), 500);
		}
	}
	function undo() {
		if (!live || over || !moves.length) return;
		held = null;
		moves = moves.slice(0, -1);
		sfx('tick2');
		set(moves, moves.length > 0 && 'part');
	}
	// Dragging: down on one post, up on another.
	let from = -1;
	const post = (e: PointerEvent) => {
		const b = el!.getBoundingClientRect();
		return Math.max(0, Math.min(2, Math.floor(((e.clientX - b.left) / b.width) * 3)));
	};
	function down(e: PointerEvent) {
		el!.setPointerCapture(e.pointerId);
		from = post(e);
		tap(from);
	}
	function up(e: PointerEvent) {
		const to = post(e);
		if (from >= 0 && to !== from && held === from) tap(to);
		from = -1;
	}
	function key(e: KeyboardEvent) {
		const k = Number(e.key) - 1;
		if (!(k >= 0 && k < 3) || e.repeat) return;
		e.preventDefault();
		tap(k);
	}
	const r = $derived(result?.reveal as { min: number; first: [number, number][] } | undefined);
	const NAME = ['left', 'middle', 'right'];
	/** Each block's place: which post, how high, and lifted if it's the one picked up. */
	const spots = $derived(at.map((x, i) => ({ x, h: at.filter((y, j) => y === x && j > i).length, up: held === x && top(x) === i })));
</script>

<svelte:window onkeydown={key} />

<div class="bar"><b class="num">{moves.length} move{moves.length === 1 ? '' : 's'}</b><span class="soft">{r ? `${r.min} was possible` : ''}</span>{#if !r}<button class="round-btn" onclick={undo} disabled={!moves.length} aria-label="Take back the last move"><Icon name="undo" /></button>{/if}</div>
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="yard" bind:this={el} onpointerdown={down} onpointerup={up} onpointercancel={() => (from = -1)} style="--n: {n}">
	{#each [0, 1, 2] as k (k)}
		<div class="post" class:goal={k === p.goal} class:held={held === k} class:no={no === k} style="left: {k * 33.333}%">
			<i></i>
			{#if k === p.goal}<svg class="flag" viewBox="0 0 20 26" aria-hidden="true"><path d="M3 25V2L17 7L3 12" /></svg>{/if}
		</div>
	{/each}
	{#each spots as s, i (i)}
		<span class="block" class:up={s.up} style="left: {s.x * 33.333 + 16.666}%; bottom: calc({s.up ? 'var(--lift)' : `${s.h} * var(--high) + var(--base)`}); width: {12 + (18 * i) / Math.max(1, n - 1)}%; --c: var({COL[i % 6]})"></span>
	{/each}
	<div class="ground"></div>
	{#each [0, 1, 2] as k (k)}<button class="sr" onclick={(e) => e.detail === 0 && tap(k)} aria-label="The {NAME[k]} post{k === p.goal ? ', with the flag' : ''}: {at.filter((x) => x === k).length} blocks"></button>{/each}
</div>
<p class="soft tip">{#if r}{r.first.length ? `The quickest way starts: ${r.first.map(([a, b]) => `${NAME[a]} to ${NAME[b]}`).join(', ')}.` : ''}{:else if no >= 0}A wider block can’t go on a narrower one.{:else if held !== null}Now tap where it goes.{:else}Tap a post to pick up its top block, or drag it across.{/if}</p>

<style>
	.bar { display: flex; align-items: center; gap: 14px; width: min(100%, 420px); margin: 0 auto 8px; font-size: 18px; }
	.bar .soft { flex: 1; font-size: 15px; }
	.bar button:disabled { opacity: 0.4; }
	.yard { --high: calc(62% / (var(--n) + 0.4)); --base: 5.5%; --lift: 84%; position: relative; flex: 1; min-height: 240px; max-height: 380px; width: min(100%, 420px); margin: 0 auto; border-radius: 20px; background: var(--panel); overflow: hidden; touch-action: none; cursor: pointer; user-select: none; }
	.post { position: absolute; top: 0; bottom: 0; width: 33.333%; border-radius: 16px; transition: background 0.15s; }
	.post i { position: absolute; left: calc(50% - 5px); bottom: 5%; width: 10px; height: 70%; border-radius: 5px 5px 0 0; background: var(--quiet); }
	.post.goal i { background: color-mix(in srgb, var(--good) 55%, var(--quiet)); }
	.post.held { background: color-mix(in srgb, var(--key) 14%, transparent); }
	.post.no { background: color-mix(in srgb, var(--bad) 24%, transparent); }
	.flag { position: absolute; left: calc(50% - 4px); bottom: 74%; width: 24px; height: 30px; fill: var(--good); stroke: var(--good); stroke-width: 2.4; stroke-linejoin: round; stroke-linecap: round; }
	.block { position: absolute; height: calc(var(--high) - 4px); translate: -50% 0; border-radius: 9px; background: var(--c); box-shadow: inset 0 4px 0 rgba(255, 255, 255, 0.28), inset 0 -5px 0 rgba(0, 0, 0, 0.16); pointer-events: none; transition: left 0.18s ease-out, bottom 0.18s ease-out; }
	.block.up { box-shadow: inset 0 4px 0 rgba(255, 255, 255, 0.28), inset 0 -5px 0 rgba(0, 0, 0, 0.16), 0 0 0 3px var(--ink); }
	.ground { position: absolute; left: 3%; right: 3%; bottom: 2.4%; height: 3%; border-radius: 6px; background: var(--quiet); }
	.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; opacity: 0; pointer-events: none; }
	.tip { text-align: center; font-size: 14px; padding-top: 10px; min-height: 2.6em; }
</style>
