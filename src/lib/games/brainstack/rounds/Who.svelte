<!-- Four people, two things each: choose from the clues. -->
<script lang="ts">
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, sfx }: RoundProps = $props();
	let got = $state<string[][]>([['', ''], ['', ''], ['', ''], ['', '']]);
	let struck = $state<number[]>([]);
	const right = $derived((result?.reveal as { right: string[][] } | undefined)?.right);
	function pick(i: number, k: number, v: string) {
		if (!live) return;
		// One each: taking something from someone else leaves them without.
		got.forEach((x, j) => { if (j !== i && x[k] === v) x[k] = ''; });
		got[i][k] = got[i][k] === v ? '' : v;
		sfx('tap');
		set(got.map((x) => [...x]), got.every((x) => x[0] && x[1]) || (got.some((x) => x[0] || x[1]) && 'part'));
	}
</script>

<ol class="clues">
	{#each p.clues as c, i (c)}<li><button class:struck={struck.includes(i)} onclick={() => (struck = struck.includes(i) ? struck.filter((x) => x !== i) : [...struck, i])}>{c}</button></li>{/each}
</ol>
<div class="grid">
	{#each p.people as who, i (who)}
		<b class="who">{who}</b>
		{#each p.sets as s, k (s.name)}
			<div class="pills" role="group" aria-label="{who}: {s.name}">
				{#if right}
					<span class="pill" class:good={got[i][k] === right[i][k]} class:bad={got[i][k] !== right[i][k]}>{right[i][k]}</span>
				{:else}
					{#each s.items as v (v)}<button class="pill" class:on={got[i][k] === v} class:gone={got[i][k] !== v && got.some((x) => x[k] === v)} onclick={() => pick(i, k, v)}>{v}</button>{/each}
				{/if}
			</div>
		{/each}
	{/each}
</div>

<style>
	.clues { margin: 0 0 12px; padding: 12px 14px 12px 32px; border-radius: 16px; background: var(--panel); display: grid; gap: 5px; font-size: 15px; }
	.clues button { padding: 0; border: 0; background: none; text-align: left; }
	.clues .struck { text-decoration: line-through; color: var(--soft); }
	.grid { display: grid; grid-template-columns: auto 1fr; gap: 6px 12px; align-items: center; }
	.who { grid-row: span 2; font-size: 16px; align-self: center; }
	.pills { display: flex; gap: 5px; flex-wrap: wrap; }
	.pills:nth-of-type(even) { margin-bottom: 6px; }
	.pill { padding: 6px 11px; border: 0; border-radius: 10px; background: var(--panel-2); font-size: 14px; font-weight: 600; }
	.pill.on { background: var(--key); color: var(--dark); }
	.pill.gone { opacity: 0.42; }
	.good { background: var(--good); color: var(--dark); }
	.bad { background: var(--bad); color: var(--dark); }
</style>
