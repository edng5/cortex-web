<!-- Type one answer: a question, a hit in emoji, three words to link, a word to rhyme, a silhouette or a country's outline. -->
<script lang="ts">
	import { onMount } from 'svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, left, set, submit, check }: RoundProps = $props();
	let typed = $state('');
	let box = $state<HTMLInputElement>();
	onMount(() => box?.focus({ preventScroll: true }));
	$effect(() => {
		if (live) box?.focus({ preventScroll: true });
	});
	const r = $derived(result?.reveal as { top?: { a: string; n: number }[]; others?: string[]; links?: string[] } | undefined);
	const most = $derived(Math.max(1, ...(r?.top ?? []).map((x) => x.n)));
	/** Silhouettes start close up and pull back over the first two thirds of the clock. */
	const zoom = $derived(result || p.zoom === undefined ? 1 : 1 + 3.2 * Math.max(0, (left - 0.33) / 0.67) ** 1.5);
	const ORIGIN = ['32% 38%', '66% 38%', '38% 62%', '62% 60%'];
</script>

{#if p.d}
	<div class="picture" class:shape={p.zoom !== undefined}>
		<svg viewBox="0 0 {p.w} {p.h}" style="transform: scale({zoom}); transform-origin: {ORIGIN[p.zoom ?? 0]}" role="img" aria-label={p.place}>
			{#if p.zoom !== undefined}<!-- eslint-disable-next-line svelte/no-at-html-tags -- our own drawings -->{@html p.d}{:else}<path d={p.d} />{/if}
		</svg>
	</div>
{:else if p.emoji}
	<p class="emoji" aria-label="Song title in emoji">{p.q}</p>
{:else if p.words}
	<div class="words">{#each p.words as w (w)}<span class:done={!!result}>{w}</span>{/each}</div>
{:else if p.rhyme}
	<p class="rhyme"><span class="soft">rhymes with</span>{p.q}</p>
{:else}
	<p class="ask">{p.q}</p>
{/if}
{#if p.twist}<p class="twist">{p.twist}</p>{/if}
{#if p.clue && !result}<p class="twist clue" class:there={left < 0.55}>{left < 0.55 ? p.clue : 'A clue turns up halfway'}</p>{/if}

{#if !result}
	<form onsubmit={(e) => { e.preventDefault(); if (typed.trim()) submit(typed); }}>
		<input class="field" bind:this={box} bind:value={typed} oninput={() => set(typed, typed.trim().length > 1)} placeholder={p.place ?? 'Your answer'} maxlength="60" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" disabled={!live} />
		{#if check}<button type="button" class="btn plain" onclick={() => typed.trim() && check.run(typed)}>Check ({check.left})</button>{/if}
	</form>
{:else if r?.top}
	<ol class="crowd">
		{#each r.top as x (x.a)}<li class:you={x.a.toLowerCase() === result.you.toLowerCase()}><i style="width: {(100 * x.n) / most}%"></i><span>{x.a}</span><b class="num">{x.n}%</b></li>{/each}
	</ol>
{:else if r?.others?.length}
	<p class="soft">Also good: {r.others.join(', ')}</p>
{/if}

<style>
	.ask { font-size: 25px; font-weight: 700; line-height: 1.25; letter-spacing: -0.01em; padding: 12px 0 18px; text-wrap: balance; }
	.emoji { font-size: clamp(44px, 15cqw, 76px); text-align: center; padding: 18px 0; letter-spacing: 0.08em; }
	.rhyme { display: grid; justify-items: center; font-size: 46px; font-weight: 800; letter-spacing: 0.03em; padding: 14px 0 20px; }
	.rhyme .soft { font-size: 16px; font-weight: 500; letter-spacing: 0; }
	.twist { align-self: flex-start; margin: -6px 0 16px; padding: 6px 14px; border-radius: 999px; background: var(--key); color: var(--dark); font-weight: 700; }
	.clue:not(.there) { background: var(--panel-2); color: var(--soft); font-weight: 600; }
	.words { display: flex; flex-direction: column; gap: 8px; padding: 8px 0 18px; }
	.words span { padding: 12px 18px; border-radius: 16px; background: var(--panel-2); font-size: 22px; font-weight: 700; text-align: center; }
	.words span.done { background: var(--key); color: var(--dark); }
	.picture { flex: 1 1 230px; min-height: 150px; max-height: 360px; margin-bottom: 14px; border-radius: 22px; background: var(--key); overflow: hidden; display: grid; place-items: center; padding: 18px; }
	.picture svg { width: 100%; height: 100%; max-height: 324px; fill: var(--dark); transition: transform 0.15s linear; }
	form { display: flex; gap: 10px; }
	.crowd { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; }
	.crowd li { position: relative; display: flex; justify-content: space-between; padding: 8px 12px; border-radius: 10px; background: var(--panel); overflow: hidden; }
	.crowd i { position: absolute; left: 0; bottom: 0; height: 4px; background: var(--quiet); }
	.crowd span, .crowd b { position: relative; }
	.crowd .you i { background: var(--key); }
	.crowd .you { font-weight: 700; }
</style>
