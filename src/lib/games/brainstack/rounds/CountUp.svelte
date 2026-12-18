<!-- 1 to 20, all over the place. Tap them in order. -->
<script lang="ts">
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	let done = $state(0);
	let wrong = $state(0);
	let off = $state(-1);
	function hit(n: number) {
		if (!live || result || n <= done) return;
		if (n === done + 1) {
			done = n;
			off = -1;
			sfx('tap');
		} else {
			wrong++;
			off = n;
			sfx('miss');
		}
		set([done, wrong], false);
		if (done === p.cells.length) submit([done, wrong]);
	}
</script>

<p class="next">{#if done < p.cells.length}<span class="soft">Next</span> <b class="num">{done + 1}</b>{:else}<b>All twenty</b>{/if}</p>
<div class="grid">
	{#each p.cells as n (n)}<button class="num" class:gone={n <= done} class:off={off === n} onpointerdown={(e) => { e.preventDefault(); hit(n); }} onclick={(e) => e.detail === 0 && hit(n)}>{n}</button>{/each}
</div>

<style>
	.next { text-align: center; font-size: 18px; padding-bottom: 8px; }
	.next b { font-size: 34px; }
	.grid { flex: 1; min-height: 300px; max-height: 460px; display: grid; grid-template-columns: repeat(4, 1fr); grid-auto-rows: 1fr; gap: 8px; width: min(100%, 420px); margin: 0 auto; }
	button { border: 0; border-radius: 16px; background: var(--panel-2); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.18); font-size: 26px; font-weight: 800; touch-action: none; user-select: none; }
	button.gone { background: var(--key); color: var(--dark); opacity: 0.28; box-shadow: none; }
	button.off { background: var(--bad); color: var(--dark); }
</style>
