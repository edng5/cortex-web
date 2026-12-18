<!-- Put a sign in each gap so the sum comes out right, working left to right. -->
<script lang="ts">
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	const OPS = ['+', '−', '×', '÷'];
	// svelte-ignore state_referenced_locally
	let got = $state<string[]>(Array(p.nums.length - 1).fill(''));
	let at = $state(0);
	const run = $derived.by(() => {
		let v: number | null = p.nums[0];
		const out: (number | null)[] = [];
		for (let i = 0; i < got.length; i++) {
			const b = p.nums[i + 1], o = got[i];
			v = v === null || !o ? null : o === '+' ? v + b : o === '−' ? v - b : o === '×' ? v * b : v % b === 0 ? v / b : null;
			out.push(v);
		}
		return out;
	});
	const total = $derived(run[run.length - 1]);
	function put(o: string) {
		if (!live) return;
		got[at] = o;
		sfx('tap');
		const full = got.every(Boolean);
		set([...got], full);
		if (full && total === p.total) return submit([...got]);
		const next = got.findIndex((x) => !x);
		at = next >= 0 ? next : (at + 1) % got.length;
	}
	function key(e: KeyboardEvent) {
		const o = { '+': '+', '-': '−', '*': '×', x: '×', '/': '÷' }[e.key];
		if (o) {
			e.preventDefault();
			put(o);
		} else if (e.key === 'ArrowLeft') at = Math.max(0, at - 1);
		else if (e.key === 'ArrowRight') at = Math.min(got.length - 1, at + 1);
	}
</script>

<svelte:window onkeydown={key} />

<div class="sum num">
	{#each p.nums as n, i (i)}
		{#if i}<button class="gap" class:at={live && at === i - 1} class:set={got[i - 1]} onclick={() => (at = i - 1)} aria-label="Gap {i}: {got[i - 1] || 'empty'}">{got[i - 1]}</button>{/if}
		<b>{n}</b>
	{/each}
</div>
<p class="total num"><span class="soft">=</span> <b>{p.total}</b></p>
{#if !result}
	<p class="soft now num">{total === null || total === undefined ? (got.every(Boolean) ? 'That doesn’t divide evenly' : ' ') : `You have ${total}`}</p>
	<div class="ops">{#each OPS as o (o)}<button onclick={() => put(o)}>{o}</button>{/each}</div>
{:else}
	<p class="right num">{result.best}</p>
{/if}

<style>
	.sum { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; padding: 24px 0 8px; font-size: clamp(26px, 8cqw, 40px); }
	.gap { width: 1.35em; height: 1.35em; display: grid; place-items: center; padding: 0; border: 3px dashed var(--quiet); border-radius: 14px; background: none; font-weight: 800; }
	.gap.set { border-style: solid; border-color: transparent; background: var(--key); color: var(--dark); }
	.gap.at { border: 3px solid var(--ink); }
	.total { text-align: center; font-size: 34px; }
	.now { text-align: center; padding: 10px 0 14px; min-height: 46px; }
	.ops { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
	.ops button { height: 66px; border: 0; border-radius: 18px; background: var(--panel-2); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.18); font-size: 32px; font-weight: 800; }
	.ops button:active { transform: translateY(2px); }
	.right { text-align: center; padding: 14px; font-size: 22px; font-weight: 750; }
</style>
