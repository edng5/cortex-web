<!-- Wait for it… then tap. Red ones are to be left alone. -->
<script lang="ts">
	import { onDestroy } from 'svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	let got = $state<(number | null)[]>([]);
	let view = $state<'ready' | 'wait' | 'go' | 'red' | 'told'>('ready');
	let told = $state('');
	let bad = $state(false);
	let lit = 0, timer: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => clearTimeout(timer));
	$effect(() => {
		if (live && view === 'ready') next();
	});
	function next() {
		clearTimeout(timer);
		if (got.length >= p.goes.length) return submit(got);
		const g = p.goes[got.length];
		view = 'wait';
		timer = setTimeout(() => {
			view = g.red ? 'red' : 'go';
			// Timed from when it's on the screen, not from when it was asked for.
			requestAnimationFrame((t) => (lit = t));
			timer = setTimeout(() => log(null, g.red ? 'Well left' : 'Too slow', !g.red), g.red ? 950 : 1500);
		}, g.wait);
	}
	function log(ms: number | null, say: string, wrong: boolean) {
		clearTimeout(timer);
		got = [...got, ms];
		told = say;
		bad = wrong;
		view = 'told';
		sfx(wrong ? 'miss' : ms === null ? 'tick2' : 'gem');
		set(got, false);
		timer = setTimeout(next, 750);
	}
	function tap(at: number) {
		if (!live || result) return;
		if (view === 'wait') log(-1, 'Too soon', true);
		else if (view === 'go') {
			const ms = Math.max(1, Math.round(at - lit));
			log(ms, `${ms} ms`, false);
		} else if (view === 'red') log(Math.max(100, Math.round(at - lit)), 'That was red', true);
	}
	const marks = $derived((result?.reveal as { marks: number[] } | undefined)?.marks);
</script>

<svelte:window onkeydown={(e) => { if (e.key === ' ' && !e.repeat && live) { e.preventDefault(); tap(e.timeStamp); } }} />

<div class="dots" aria-hidden="true">{#each p.goes as _, i (i)}<i class:done={i < got.length} class:now={i === got.length}></i>{/each}</div>
{#if marks}
	<ol>
		{#each marks as m, i (i)}<li><span class="chip" class:red={p.goes[i].red}></span><span class="what">{p.goes[i].red ? (m ? 'Left alone' : 'Tapped a red one') : got[i] == null ? 'Missed' : got[i]! < 0 ? 'Too soon' : `${got[i]} ms`}</span><b class="num">{m}</b></li>{/each}
	</ol>
{:else}
	<button class="pad {view}" class:bad onpointerdown={(e) => { e.preventDefault(); tap(e.timeStamp); }}>
		{#if view === 'told'}{told}{:else if view === 'go'}Tap!{:else if view === 'red'}Leave it{:else}Wait for it…{/if}
	</button>
{/if}

<style>
	.dots { flex: none; display: flex; gap: 6px; padding: 4px 0 12px; }
	.dots i { flex: 1; height: 8px; border-radius: 4px; background: var(--panel); }
	.dots i.done { background: var(--key); }
	.dots i.now { background: var(--quiet); }
	.pad { flex: 1; min-height: 240px; border: 0; border-radius: 28px; background: var(--panel); color: var(--soft); font-size: 30px; font-weight: 800; touch-action: none; user-select: none; }
	.pad.go { background: var(--good); color: var(--dark); font-size: 54px; }
	.pad.red { background: #d8322a; color: #fff; }
	.pad.told { color: var(--ink); font-size: 44px; }
	.pad.told.bad { color: var(--bad); font-size: 34px; }
	ol { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; }
	li { display: flex; align-items: center; gap: 12px; padding: 9px 14px; border-radius: 12px; background: var(--panel); }
	.chip { width: 18px; height: 18px; border-radius: 6px; background: var(--good); }
	.chip.red { background: #d8322a; }
	.what { flex: 1; }
</style>
