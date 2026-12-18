<!-- Place every digit to make the biggest result. -->
<script lang="ts">
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, sfx }: RoundProps = $props();
	const n = $derived(p.digits.length);
	// svelte-ignore state_referenced_locally
	let got = $state<(number | null)[]>(Array(p.digits.length).fill(null));
	/** The expression in parts: digit boxes (their place) and signs. */
	const parts = $derived.by(() => {
		let k = 0;
		return (p.shape as string).split('').filter((c) => c !== ' ').map((c) => (c === '#' ? { box: k++ } : { sign: c }));
	});
	function put(d: number) {
		if (!live) return;
		const was = got.indexOf(d);
		if (was >= 0) got[was] = null;
		else {
			const i = got.indexOf(null);
			if (i < 0) return;
			got[i] = d;
		}
		sfx('tap');
		set([...got], !got.includes(null));
	}
	const value = $derived.by(() => {
		if (got.includes(null)) return null;
		let i = 0;
		const src = (p.shape as string).replace(/#/g, () => String(got[i++])).replace(/×/g, '*').replace(/−/g, '-');
		const t = src.match(/\d+|[+\-*()]/g)!;
		let k = 0;
		const atom = (): number => { if (t[k] === '(') { k++; const v = add(); k++; return v; } return +t[k++]; };
		const mul = (): number => { let v = atom(); while (t[k] === '*') { k++; v *= atom(); } return v; };
		const add = (): number => { let v = mul(); while (t[k] === '+' || t[k] === '-') v = t[k++] === '+' ? v + mul() : v - mul(); return v; };
		return add();
	});
</script>

<div class="sum num">
	{#each parts as x, i (i)}
		{#if 'box' in x}
			<button class="box" class:full={got[x.box!] !== null} class:join={i > 0 && 'box' in parts[i - 1]} onclick={() => { if (live && got[x.box!] !== null) { got[x.box!] = null; set([...got], false); sfx('tick2'); } }} aria-label="Box {x.box! + 1}: {got[x.box!] ?? 'empty'}">{got[x.box!] ?? ''}</button>
		{:else}<span>{x.sign}</span>{/if}
	{/each}
</div>
<p class="value num">{value === null ? ' ' : `= ${value.toLocaleString('en-US')}`}</p>
{#if !result}
	<div class="digits" style="--n: {n}">{#each p.digits as d (d)}<button class="num" class:used={got.includes(d)} onclick={() => put(d)}>{d}</button>{/each}</div>
	<p class="soft tip">Multiplying happens first. Tap a box to empty it.</p>
{:else}
	<p class="best num">{result.best}</p>
{/if}

<style>
	.sum { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 10px; padding: 26px 0 8px; font-size: clamp(26px, 8cqw, 38px); font-weight: 800; }
	.box { width: 1.5em; height: 1.75em; padding: 0; border: 3px dashed var(--quiet); border-radius: 14px; background: none; font-weight: 800; }
	.box.join { margin-left: -6px; }
	.box.full { border-style: solid; border-color: transparent; background: var(--key); color: var(--dark); box-shadow: inset 0 -5px 0 rgba(0, 0, 0, 0.14); }
	.value { text-align: center; font-size: 32px; font-weight: 800; min-height: 48px; }
	.digits { display: grid; grid-template-columns: repeat(var(--n), 1fr); gap: 10px; padding-top: 14px; }
	.digits button { height: 68px; border: 0; border-radius: 18px; background: var(--panel-2); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.18); font-size: 30px; font-weight: 800; }
	.digits .used { opacity: 0.3; }
	.tip { text-align: center; font-size: 14px; padding-top: 14px; }
	.best { text-align: center; font-size: 22px; font-weight: 750; padding: 10px; }
</style>
