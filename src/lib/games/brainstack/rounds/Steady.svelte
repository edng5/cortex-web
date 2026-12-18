<!-- A block slides over the stack; tap to drop it. Whatever hangs over the edge is lost, and a miss loses the block. -->
<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	const N = $derived(p.floors.length);
	let floors = $state<{ x: number; w: number; neat?: boolean }[]>([{ x: 50, w: untrack(() => p.w) }]);
	let bits = $state<{ x: number; w: number; y: number; id: number; left: boolean }[]>([]);
	let x = $state(0);
	let over = $state(false);
	/** Blocks dropped so far, landed or not. */
	let gone = $state(0);
	let born = 0, frame = 0;
	const drops: number[] = [];
	const top = $derived(floors[floors.length - 1]);
	const LIFT = 10;
	const COLS = ['--knowledge', '--logic', '--speed', '--words', '--eye', '--sound'];
	/** Where the block is at a moment: back and forth, from one side or the other. */
	function where(t: number) {
		const f = p.floors[Math.min(gone, N - 1)], lo = top.w * 0.1, span = 100 - 2 * lo;
		const run = ((Math.max(0, t - born) / 1000) * f.speed) % (2 * span), a = run < span ? run : 2 * span - run;
		return lo + (f.from > 0 ? a : span - a);
	}
	function loop(t: number) {
		if (!live || over) return;
		x = where(t);
		frame = requestAnimationFrame(loop);
	}
	$effect(() => {
		if (live && !over) {
			born ||= performance.now();
			frame = requestAnimationFrame(loop);
			return () => cancelAnimationFrame(frame);
		}
	});
	onDestroy(() => cancelAnimationFrame(frame));
	/** `t`: when it was tapped, which is a touch before it's dealt with. */
	function drop(t: number) {
		if (!live || over || result || !born || t - born < 120) return;
		const v = Math.round(Math.max(0, Math.min(100, where(t))) * 100) / 100, off = Math.abs(v - top.x), y = floors.length;
		drops.push(v);
		gone++;
		if (off >= top.w) {
			bits = [...bits, { x: v, w: top.w, y, id: gone, left: v < top.x }];
			sfx('miss');
		} else if (off <= 1.4) {
			floors = [...floors, { ...top, neat: true }];
			sfx('gem');
		} else {
			const w = top.w - off, nx = (v + top.x) / 2, left = v < top.x;
			bits = [...bits, { x: left ? nx - w / 2 - off / 2 : nx + w / 2 + off / 2, w: off, y, id: gone, left }];
			floors = [...floors, { x: nx, w }];
			sfx('lock');
		}
		born = performance.now();
		set([...drops], false);
		if (gone >= N) finish();
	}
	function finish() {
		over = true;
		set([...drops], false);
		setTimeout(() => submit([...drops]), 650);
	}
	function key(e: KeyboardEvent) {
		if (e.key !== ' ' || e.repeat) return;
		e.preventDefault();
		drop(e.timeStamp);
	}
</script>

<svelte:window onkeydown={key} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="yard" onpointerdown={(e) => { e.preventDefault(); drop(e.timeStamp); }}>
	<p class="num count"><b>{floors.length - 1}</b><span class="soft"> high · {N - gone} left</span></p>
	<div class="tower">
		{#each floors as f, i (i)}<i class:neat={f.neat} style="left: {f.x - f.w / 2}%; width: {f.w}%; bottom: {i * (100 / LIFT) * 0.86}%; background: var({COLS[i % 6]})"></i>{/each}
		{#each bits as b (b.id)}<i class="bit" class:left={b.left} style="left: {b.x - b.w / 2}%; width: {b.w}%; bottom: {b.y * (100 / LIFT) * 0.86}%; background: var({COLS[b.y % 6]})"></i>{/each}
		{#if !over && !result}<i class="mover" style="left: {x - top.w / 2}%; width: {top.w}%; bottom: {floors.length * (100 / LIFT) * 0.86}%; background: var({COLS[floors.length % 6]})"></i>{/if}
	</div>
</div>
{#if !result}<p class="soft tip">Tap anywhere (or press space) to drop it.</p>{/if}

<style>
	.yard { position: relative; flex: 1; min-height: 280px; width: min(100%, 420px); margin: 0 auto; border-radius: 20px; background: var(--panel); overflow: hidden; touch-action: none; cursor: pointer; user-select: none; }
	.count { position: absolute; top: 10px; left: 16px; font-size: 16px; }
	.count b { font-size: 30px; }
	.tower { position: absolute; inset: 60px 0 0; }
	i { position: absolute; height: 8%; border-radius: 7px; box-shadow: inset 0 4px 0 rgba(255, 255, 255, 0.25), inset 0 -4px 0 rgba(0, 0, 0, 0.16); }
	.neat { animation: neat 0.35s ease-out; }
	.bit { animation: fall 0.8s cubic-bezier(0.5, 0, 0.9, 0.6) forwards; --way: 1; }
	.bit.left { --way: -1; }
	.tip { text-align: center; font-size: 14px; padding-top: 8px; }
	@keyframes neat { 0% { box-shadow: 0 0 0 6px var(--ink); } }
	@keyframes fall { to { transform: translate(calc(var(--way) * 40px), 420px) rotate(calc(var(--way) * 70deg)); opacity: 0; } }
</style>
