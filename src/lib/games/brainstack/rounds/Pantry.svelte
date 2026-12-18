<!-- What goes in the dish? A shelf of ingredients, and a set number to pick. Three dishes. -->
<script lang="ts">
	import type { RoundProps } from './round';

	interface Dish { q: string; emoji: string; from: string; pick: number; shelf: [name: string, emoji: string][] }
	let { puzzle: p, result, live, set, act, submit, sfx }: RoundProps = $props();
	const dishes = $derived(p.items as Dish[]);
	let done = $state<number[][]>([]);
	let on = $state<number[]>([]);
	let full = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;
	const at = $derived(Math.min(done.length, dishes.length - 1));
	const d = $derived(dishes[at]);
	function tap(k: number) {
		if (!live) return;
		if (!on.includes(k) && on.length >= d.pick) {
			// The pot's full: take something out first.
			full = true;
			clearTimeout(timer);
			timer = setTimeout(() => (full = false), 500);
			return sfx('miss');
		}
		on = on.includes(k) ? on.filter((x) => x !== k) : [...on, k];
		sfx('tap');
		set([...done, on], 'part');
	}
	function next() {
		const all = [...done, on];
		sfx('lock');
		if (all.length === dishes.length) return submit(all);
		done = all;
		on = [];
	}
	$effect(() => {
		act(live && on.length === d.pick ? { label: at === dishes.length - 1 ? 'Serve it' : 'Next dish', run: next } : null);
	});
	const right = $derived((result?.reveal as { right: number[][] } | undefined)?.right);
	const yours = $derived([...done, on]);
</script>

{#if right}
	{#each dishes as x, i (i)}
		<section>
			<h3><span class="em">{x.emoji}</span> {x.q}</h3>
			<div class="chips">
				{#each right[i] as k (k)}<span class:ok={yours[i]?.includes(k)}>{x.shelf[k][1]} {x.shelf[k][0]}</span>{/each}
				{#each (yours[i] ?? []).filter((k) => !right[i].includes(k)) as k (k)}<span class="no">{x.shelf[k][1]} {x.shelf[k][0]}</span>{/each}
			</div>
		</section>
	{/each}
	<p class="soft tip">Green: you had it. Grey: you missed it. Struck out: not in there.</p>
{:else}
	<div class="dots" aria-hidden="true">{#each dishes as _, i (i)}<i class:done={i < done.length} class:now={i === done.length}></i>{/each}</div>
	{#key at}
		<div class="dish">
			<span class="em big" aria-hidden="true">{d.emoji}</span>
			<div><h3>{d.q}</h3><p class="soft small">From {d.from}</p></div>
			<b class="count num" class:full>{on.length}/{d.pick}</b>
		</div>
		<div class="shelf">
			{#each d.shelf as [name, emoji], k (name)}<button class:on={on.includes(k)} onclick={() => tap(k)} aria-pressed={on.includes(k)} disabled={!live}><span class="em" aria-hidden="true">{emoji}</span><span class="name">{name}</span></button>{/each}
		</div>
	{/key}
{/if}

<style>
	.dots { display: flex; gap: 6px; padding: 4px 0 10px; }
	.dots i { flex: 1; height: 8px; border-radius: 4px; background: var(--panel); }
	.dots i.done { background: var(--key); }
	.dots i.now { background: var(--quiet); }
	h3 { margin: 0; font-size: 20px; line-height: 1.2; }
	.em { font-family: 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif; font-weight: 400; }
	.dish { display: flex; align-items: center; gap: 12px; padding-bottom: 12px; animation: in 0.2s ease-out; }
	.dish div { flex: 1; min-width: 0; }
	.big { font-size: 42px; line-height: 1; }
	.count { flex: none; padding: 6px 12px; border-radius: 12px; background: var(--panel-2); font-size: 18px; }
	.count.full { background: var(--bad); color: var(--dark); animation: shake 0.3s; }
	.shelf { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; animation: in 0.2s ease-out; }
	.shelf button { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; min-height: clamp(66px, 11.5cqh, 92px); padding: 6px 4px 9px; border: 0; border-radius: 16px; background: var(--panel-2); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.18); font-size: 14px; font-weight: 650; line-height: 1.1; text-align: center; }
	.shelf .em { font-size: 25px; line-height: 1.1; }
	.shelf button.on { background: var(--key); color: var(--dark); }
	.shelf button:active { transform: translateY(2px); }
	section { padding: 10px 12px 12px; margin-bottom: 8px; border-radius: 16px; background: var(--panel); }
	section h3 { font-size: 17px; padding-bottom: 8px; }
	.chips { display: flex; flex-wrap: wrap; gap: 6px; }
	.chips span { padding: 4px 9px; border-radius: 9px; background: var(--quiet); font-size: 13px; font-weight: 600; }
	.chips .ok { background: var(--good); color: var(--dark); }
	.chips .no { background: none; box-shadow: inset 0 0 0 1.5px var(--bad); text-decoration: line-through; }
	.tip { font-size: 13px; text-align: center; padding-top: 4px; }
	@keyframes in { from { transform: translateX(22px); opacity: 0; } }
	@keyframes shake { 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
</style>
