<!-- Combine the numbers two at a time to reach the target. -->
<script lang="ts">
	import Icon from '../Icon.svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	type Op = '+' | '−' | '×' | '÷';
	const OPS: Op[] = ['+', '−', '×', '÷'];
	let steps = $state<[number, Op, number][]>([]);
	let a = $state<number | null>(null);
	let op = $state<Op | null>(null);
	let shake = $state(false);
	const calc = (x: number, o: Op, y: number) => (o === '+' ? x + y : o === '−' ? x - y : o === '×' ? x * y : y && x % y === 0 ? x / y : null);
	const tiles = $derived.by(() => {
		const t: (number | null)[] = [...p.nums];
		for (const [i, o, j] of steps) {
			const v = calc(t[i]!, o, t[j]!);
			t[i] = t[j] = null;
			t.push(v);
		}
		return t;
	});
	const closest = $derived(tiles.slice(6).filter((v) => v !== null).sort((x, y) => Math.abs(x! - p.target) - Math.abs(y! - p.target))[0] ?? null);
	function tap(i: number) {
		if (!live || tiles[i] === null) return;
		if (a === null || !op) {
			a = a === i ? null : i;
			return sfx('tap');
		}
		if (a === i) return;
		const v = calc(tiles[a]!, op, tiles[i]!);
		if (v === null || v < 0) {
			shake = true;
			setTimeout(() => (shake = false), 400);
			return sfx('miss');
		}
		steps = [...steps, [a, op, i]];
		op = null;
		a = p.nums.length + steps.length - 1;
		sfx('move');
		set(steps, 'part');
		if (v === p.target) submit(steps);
	}
	function back() {
		if (steps.length) steps = steps.slice(0, -1);
		a = op = null;
		set(steps, steps.length > 0 && 'part');
		sfx('tick2');
	}
	const rv = $derived(result?.reveal as { steps: string[] } | undefined);
</script>

<p class="goal"><span class="soft">Make</span><b class="num">{p.target}</b></p>
{#if rv}
	<ol class="how">{#each rv.steps as s (s)}<li class="num">{s}</li>{/each}</ol>
{:else}
	<div class="tiles" class:shake>
		{#each tiles as v, i (i)}{#if v !== null}<button class="num" class:on={a === i} class:made={i >= p.nums.length} onclick={() => tap(i)}>{v}</button>{/if}{/each}
	</div>
	<div class="ops">
		{#each OPS as o (o)}<button class:on={op === o} onclick={() => { if (a !== null && live) { op = o; sfx('tap'); } }} aria-label={{ '+': 'plus', '−': 'minus', '×': 'times', '÷': 'divided by' }[o]}>{o}</button>{/each}
		<button class="undo" onclick={back} aria-label="Undo"><Icon name="undo" size={24} /></button>
	</div>
	<p class="soft tip">{a === null ? 'Tap a number, then a sign, then another number.' : op ? `${tiles[a]} ${op} …` : closest !== null ? `Closest so far: ${closest}` : 'Now a sign.'}</p>
{/if}

<style>
	.goal { display: flex; align-items: baseline; justify-content: center; gap: 12px; padding: 4px 0 12px; }
	.goal b { font-size: 58px; line-height: 1; letter-spacing: -0.03em; }
	.tiles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
	.tiles button { height: 68px; border: 0; border-radius: 18px; background: var(--panel-2); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.18); font-size: 27px; font-weight: 800; }
	.tiles .made { box-shadow: inset 0 0 0 3px var(--key); animation: in 0.2s ease-out; }
	.tiles .on { background: var(--key); color: var(--dark); }
	.ops { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin-top: 14px; }
	.ops button { height: 56px; display: grid; place-items: center; border: 0; border-radius: 16px; background: var(--panel-2); color: var(--key); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.18); font-size: 28px; font-weight: 800; }
	.ops .on { background: var(--key); color: var(--dark); }
	.ops .undo { color: var(--ink); }
	.tip { text-align: center; padding-top: 12px; }
	.how { margin: 0; padding: 0; list-style: none; display: grid; gap: 8px; justify-items: center; font-size: 22px; font-weight: 700; }
	.how li { padding: 8px 20px; border-radius: 12px; background: var(--panel); }
	.shake { animation: shake 0.35s; }
	@keyframes shake { 25% { transform: translateX(-7px); } 75% { transform: translateX(7px); } }
	@keyframes in { from { transform: scale(0.6); } }
</style>
