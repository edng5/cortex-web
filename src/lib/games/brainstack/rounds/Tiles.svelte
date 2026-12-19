<!-- Four lanes of keys coming down. Only the bottom one counts: each right hit plays the next note. -->
<script lang="ts">
	import { ping } from '../listen';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	let at = $state(0);
	let wrong = $state(-1);
	let missed = $state(0);
	/** Each tap: the key, and when (its pace is part of the score). */
	const taps: [number, number][] = [];
	const r = $derived(result?.reveal as { at: number; wrong: number; parts: { name: string; got: number; of: number; say: string }[] } | undefined);
	const seen = $derived(p.rows.slice(Math.max(0, at - 1), at + 6).map((lane: number, i: number) => ({ lane, i: Math.max(0, at - 1) + i })));
	function hit(k: number) {
		if (!live || result || at >= p.rows.length) return;
		taps.push([k, Math.round(performance.now())]);
		if (k === p.rows[at]) {
			ping(p.notes[at]);
			at++;
			wrong = -1;
		} else {
			missed++;
			sfx('miss');
			wrong = k;
		}
		set([...taps], false);
		if (at >= p.rows.length) submit([...taps]);
	}
	function key(e: KeyboardEvent) {
		const k = Math.max('dfjk'.indexOf(e.key.toLowerCase()), '1234'.indexOf(e.key));
		if (k < 0 || e.key.length > 1 || e.repeat) return;
		e.preventDefault();
		hit(k);
	}
</script>

<svelte:window onkeydown={key} />

{#if r?.parts}
	<ul class="parts">
		{#each r.parts as x (x.name)}<li><b>{x.name}</b><span class="soft">{x.say}</span><i><u style="width: {(100 * x.got) / x.of}%"></u></i><span class="num">{x.got} / {x.of}</span></li>{/each}
	</ul>
	<p class="soft small tune">You were playing {p.name}.</p>
{:else}<p class="count num"><b>{at}</b> <span class="soft">{at === 1 ? 'key' : 'keys'}{missed ? ` · ${missed} missed` : ''}</span></p>{/if}
<div class="lanes" class:small={!!r}>
	{#each seen as { lane, i } (i)}
		<i class="tile" class:next={i === at} class:gone={i < at} style="left: {lane * 25}%; bottom: {(i - at) * 20}%"></i>
	{/each}
	{#each [0, 1, 2, 3] as k (k)}
		<button class:wrong={wrong === k} onpointerdown={(e) => { e.preventDefault(); hit(k); }} aria-label="Lane {k + 1}"><span class="cap">{'DFJK'[k]}</span></button>
	{/each}
</div>

<style>
	.parts { width: min(100%, 400px); margin: 0 auto 6px; padding: 0; list-style: none; display: grid; gap: 6px; }
	.parts li { display: grid; grid-template-columns: 82px 1fr 1fr 58px; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 12px; background: var(--panel); font-size: 14px; }
	.parts i { height: 8px; border-radius: 4px; background: var(--panel-2); overflow: hidden; }
	.parts u { display: block; height: 100%; background: var(--key); }
	.parts .num { text-align: right; font-weight: 750; }
	.tune { text-align: center; padding-bottom: 8px; }
	.count { text-align: center; font-size: 18px; padding-bottom: 8px; }
	.count b { font-size: 34px; }
	.lanes { position: relative; flex: 1; min-height: 260px; display: grid; grid-template-columns: repeat(4, 1fr); width: min(100%, 400px); margin: 0 auto; border-radius: 20px; background: var(--panel); overflow: hidden; touch-action: none; user-select: none; }
	.lanes.small { min-height: 120px; }
	.tile { position: absolute; width: calc(25% - 8px); height: calc(20% - 8px); margin: 4px; border-radius: 12px; background: color-mix(in srgb, var(--key) 45%, var(--panel-2)); transition: bottom 0.09s linear; }
	.tile.next { background: var(--key); box-shadow: inset 0 -5px 0 rgba(0, 0, 0, 0.18); }
	.tile.gone { opacity: 0.25; }
	button { position: relative; z-index: 1; display: flex; align-items: flex-end; justify-content: center; padding: 0 0 8px; border: 0; border-left: 1px solid var(--line); background: none; touch-action: none; }
	button:first-of-type { border: 0; }
	button.wrong { background: color-mix(in srgb, var(--bad) 45%, transparent); }
	.cap { font-size: 13px; font-weight: 800; color: var(--soft); opacity: 0.8; }
	@media (pointer: coarse) { .cap { display: none; } }
</style>
