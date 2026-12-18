<!--
  Code Word: guesses pile up from the bottom, like everything here. A full block is a letter in its
  place, a ringed one is in the word but somewhere else, and a flat one isn't in it. (The shapes say
  it as well as the colours.)
-->
<script lang="ts">
	import Icon from '../Icon.svelte';
	import { ApiError } from '../api';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, steps, step, act, set, submit, sfx }: RoundProps = $props();
	interface Guess { w: string; m: number[] }
	const got = $derived(steps as Guess[]);
	let typed = $state('');
	let note = $state('');
	let busy = $state(false);
	let shake = $state(false);
	const KIND = ['no', 'near', 'yes'];
	const KEYS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
	/** The best that's known of each letter. */
	const known = $derived.by(() => {
		const out: Record<string, number> = { [p.letter]: 2 };
		for (const g of got) [...g.w.toUpperCase()].forEach((c, i) => (out[c] = Math.max(out[c] ?? 0, g.m[i])));
		return out;
	});
	// Guesses kept by the server (after a refresh) count as a start.
	$effect(() => {
		if (got.length && !result) set(got.map((g) => g.w), 'part');
	});
	$effect(() => {
		act(live && typed.length === p.n ? { label: 'Guess', run: () => void send() } : null);
	});
	function put(c: string) {
		if (!live || busy || typed.length >= p.n) return;
		typed += c;
		note = '';
		sfx('tap');
	}
	function rub() {
		if (!live || busy) return;
		typed = typed.slice(0, -1);
		note = '';
		sfx('tick2');
	}
	function no(why: string) {
		note = why;
		shake = true;
		setTimeout(() => (shake = false), 350);
		sfx('miss');
	}
	async function send() {
		if (!live || busy) return;
		if (typed.length < p.n) return no(`${p.n} letters, please`);
		busy = true;
		try {
			const g = (await step(typed)) as Guess;
			typed = '';
			const done = g.m.every((v) => v === 2);
			sfx(done ? 'perfect' : g.m.some((v) => v === 2) ? 'gem' : 'move');
			if (done || got.length >= p.tries) setTimeout(() => submit(got.map((x) => x.w)), 650);
		} catch (err) {
			no(err instanceof ApiError ? err.message : 'Couldn’t check that. Try again.');
		}
		busy = false;
	}
	function key(e: KeyboardEvent) {
		if (!live || e.ctrlKey || e.metaKey || e.altKey) return;
		if (/^[a-z]$/i.test(e.key)) put(e.key.toUpperCase());
		else if (e.key === 'Backspace') rub();
		else if (e.key === 'Enter') {
			e.preventDefault();
			void send();
		}
	}
</script>

<svelte:window onkeydown={key} />

<div class="rows">
	{#each Array(p.tries) as _, k (k)}
		{@const row = p.tries - 1 - k}
		{@const g = got[row]}
		{@const now = !result && row === got.length}
		<div class="row" class:now class:shake={now && shake} aria-label={g ? `Guess ${row + 1}: ${[...g.w].map((c, i) => `${c} ${['not in it', 'elsewhere', 'right'][g.m[i]]}`).join(', ')}` : undefined}>
			{#each Array(p.n) as _, i (i)}
				{#if g}<span class="tile {KIND[g.m[i]]}" style="--i: {i}">{g.w[i].toUpperCase()}</span>
				{:else if now}<span class="tile open" class:free={!typed[i] && i === p.at}>{typed[i] ?? (i === p.at ? p.letter : '')}</span>
				{:else}<span class="tile later"></span>{/if}
			{/each}
		</div>
	{/each}
</div>
{#if !result}
	<p class="note" role="status">{note}</p>
	<div class="keys">
		{#each KEYS as line, n (line)}
			<div>
				{#if n === 2}<button class="wide go" class:ready={typed.length === p.n} onpointerdown={send} tabindex="-1" aria-label="Guess"><Icon name="check" size={22} /></button>{/if}
				{#each line as c (c)}<button class={known[c] === undefined ? '' : KIND[known[c]]} onpointerdown={() => put(c)} tabindex="-1">{c}</button>{/each}
				{#if n === 2}<button class="wide" onpointerdown={rub} tabindex="-1" aria-label="Delete"><Icon name="erase" size={22} /></button>{/if}
			</div>
		{/each}
	</div>
{:else}
	<p class="word">It was <b>{result.best}</b></p>
{/if}

<style>
	.rows { display: grid; gap: 5px; width: min(100%, 290px, 44cqh); margin: 2px auto 0; }
	.row { display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; }
	.tile { aspect-ratio: 1.12; display: grid; place-items: center; border-radius: 12px; font-size: clamp(20px, 6.4cqw, 27px); font-weight: 800; }
	.later { background: var(--panel); opacity: 0.55; }
	.open { border: 2px dashed var(--quiet); }
	.now .open:not(:empty):not(.free) { border: 2px solid var(--soft); }
	.free { color: var(--key); opacity: 0.6; }
	.yes { background: var(--key); color: var(--dark); box-shadow: inset 0 4px 0 rgba(255, 255, 255, 0.28), inset 0 -4px 0 rgba(0, 0, 0, 0.14); }
	.near { background: var(--panel-2); box-shadow: inset 0 0 0 3px var(--key); }
	.no { background: var(--panel-2); color: var(--soft); }
	.row .yes, .row .near, .row .no { animation: set 0.3s both; animation-delay: calc(var(--i, 0) * 0.07s); }
	.shake { animation: shake 0.33s; }
	.note { min-height: 26px; padding: 3px 0; text-align: center; font-size: 14px; font-weight: 650; }
	.keys { display: grid; gap: 6px; width: 100%; }
	.keys div { display: flex; justify-content: center; gap: 4px; }
	.keys button { flex: 1 1 0; max-width: 40px; height: 44px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 9px; background: var(--quiet); font-size: 16px; font-weight: 750; touch-action: manipulation; }
	.keys button:active { transform: translateY(2px); }
	.keys .yes { background: var(--key); color: var(--dark); }
	.keys .near { background: var(--panel-2); }
	.keys .no { background: var(--panel); color: var(--soft); opacity: 0.55; }
	.keys .wide { flex: 1.5 1 0; max-width: 62px; background: var(--panel-2); }
	.keys .go.ready { background: var(--key); color: var(--dark); }
	.word { padding-top: 14px; text-align: center; font-size: 20px; }
	.word b { color: var(--key); letter-spacing: 0.06em; }
	@keyframes set { from { transform: translateY(-16px); opacity: 0; } }
	@keyframes shake { 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }
</style>
