<!--
  Quick questions one after another, marked together at the end. Each can come with something to look
  at or listen to: a picture, a country's shape, a drawn scene, a few lines of code, a tune, a sound.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '../Icon.svelte';
	import Scene from './Scene.svelte';
	import { type Playing, loadClip, playClip, playNotes } from '../listen';
	import type { Bit, Note } from '../types';
	import type { RoundProps } from './round';

	interface Item { q?: string; options: string[]; tag?: string; big?: string; emoji?: string; pic?: string; photo?: boolean; shape?: { w: number; h: number; d: string }; scene?: Bit[]; code?: string; clip?: string; notes?: Note[]; plain?: boolean; long?: boolean; name?: string }
	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	const items = $derived(p.items as Item[]);
	let got = $state<number[]>([]);
	const at = $derived(Math.min(got.length, items.length - 1));
	const it = $derived(items[at]);
	const heard = $derived(!!(it.clip || it.notes));
	const art = $derived(!!(it.big || it.emoji || it.pic || it.shape || it.scene || it.code || heard));
	/** Two across when there's something above them and they're short. */
	const pairs = $derived(art && it.options.length === 4 && it.options.every((o) => o.length <= 26));

	function pick(k: number) {
		if (!live || got.length >= items.length) return;
		hush();
		got = [...got, k];
		sfx('tap');
		set(got, 'part');
		if (got.length === items.length) submit(got);
	}
	function key(e: KeyboardEvent) {
		if (!live || result) return;
		const two = it.options.length === 2;
		const n = two && e.key === 'ArrowLeft' ? 0 : two && e.key === 'ArrowRight' ? 1 : Number(e.key) - 1;
		if (e.key === ' ' && heard) {
			e.preventDefault();
			void listen();
		} else if (n >= 0 && n < it.options.length) {
			e.preventDefault();
			pick(n);
		}
	}

	// ── Listening ──
	let playing = $state(false);
	let now: Playing | null = null;
	let over: ReturnType<typeof setTimeout> | undefined;
	let turn = 0;
	function hush() {
		turn++;
		now?.stop();
		now = null;
		playing = false;
		clearTimeout(over);
	}
	async function listen() {
		hush();
		const mine = turn, x = it;
		playing = true;
		const p = x.clip ? await playClip(x.clip).catch(() => null) : playNotes(x.notes!, x.plain);
		if (mine !== turn) return p?.stop();
		now = p;
		over = setTimeout(() => (playing = false), p?.ms || 0);
	}
	$effect(() => {
		// It plays by itself when the question comes up.
		if (live && !result && at >= 0 && heard) void listen();
		if (result) hush();
	});
	onMount(() => {
		for (const x of items) if (x.clip) void loadClip(x.clip);
		return hush;
	});

	const r = $derived(result?.reveal as { right: number[]; got: (number | null)[]; info?: (string | undefined)[] } | undefined);
</script>

<svelte:window onkeydown={key} />

{#if r}
	<ol class="review">
		{#each items as q, i (i)}
			<li class:ok={r.got[i] === r.right[i]}>
				<span class="dot" aria-label={r.got[i] === r.right[i] ? 'right' : 'wrong'}>{r.got[i] === r.right[i] ? '✓' : '✕'}</span>
				{#if q.pic}<img class="mini" class:photo={q.photo} src="/api/brainstack/pic?id={q.pic}" alt="" />{:else if q.emoji}<span class="mini em">{q.emoji}</span>{:else if q.shape}<svg class="mini" viewBox="0 0 {q.shape.w} {q.shape.h}"><path d={q.shape.d} /></svg>{/if}
				<span class="t">
					{#if q.big}{q.big}: {:else if q.q}<span class:code={p.mono}>{q.q.replace('\n', ' ')}</span>{#if p.mono}&nbsp;is{/if}{/if}
					<b>{q.options[r.right[i]]}</b>{#if !art && !q.q && q.options.length === 2}<span class="soft">&nbsp;over {q.options[1 - r.right[i]]}</span>{/if}
					{#if r.info?.[i]}<span class="soft info">{r.info[i]}</span>{/if}
				</span>
			</li>
		{/each}
	</ol>
{:else}
	<div class="dots" aria-hidden="true">{#each items as _, i (i)}<i class:done={i < got.length} class:now={i === got.length}></i>{/each}</div>
	{#key at}
		<div class="q">
			{#if it.tag}<span class="tag">{it.tag}</span>{/if}
			{#if it.pic}<div class="art pic" class:photo={it.photo}><img src="/api/brainstack/pic?id={it.pic}" alt="What to name" draggable="false" /></div>
			{:else if it.shape}<div class="art shape"><svg viewBox="0 0 {it.shape.w} {it.shape.h}"><path d={it.shape.d} /></svg></div>
			{:else if it.scene}<div class="art scene"><Scene bits={it.scene} /></div>
			{:else if it.code}<pre class="art">{it.code}</pre>
			{:else if it.emoji}<p class="emoji">{it.emoji}</p>
			{:else if heard}
				<button class="listen" class:playing onclick={listen} aria-label="Play it again">
					<span class="bars" aria-hidden="true">{#each Array(13) as _, k (k)}<i style="--k: {k}"></i>{/each}</span>
					<span class="again"><Icon name={playing ? 'sound' : 'second'} size={20} /> {playing ? 'Listen…' : 'Play again'}</span>
				</button>
			{/if}
			{#if it.q && p.q}<p class="soft lead">{p.q}</p>{/if}
			{#if it.big}<p class="big" class:wordy={it.big.length > 9}>{it.big}</p>{/if}
			<p class="ask" class:small={art} class:mono={p.mono} class:wordy={(it.q ?? '').length > 110}>{it.q ?? p.q}</p>
			<div class="options" class:two={it.options.length === 2 && !it.long} class:pairs class:long={it.long}>
				{#each it.options as o, k (k)}<button class="opt" onclick={() => pick(k)} disabled={!live}>{o}</button>{/each}
			</div>
		</div>
	{/key}
	{#if items[at + 1]?.pic}<img class="ahead" src="/api/brainstack/pic?id={items[at + 1].pic}" alt="" />{/if}
{/if}
{#if p.credit}<p class="soft credit">{p.credit}</p>{/if}

<style>
	.dots { flex: none; display: flex; gap: 6px; padding: 4px 0 10px; }
	.dots i { flex: 1; height: 8px; border-radius: 4px; background: var(--panel); }
	.dots i.done { background: var(--key); }
	.dots i.now { background: var(--quiet); }
	.q { flex: 1; min-height: 0; display: flex; flex-direction: column; animation: slide 0.2s ease-out both; }
	.tag { align-self: flex-start; margin-bottom: 8px; padding: 4px 12px; border-radius: 999px; background: var(--panel-2); font-size: 14px; font-weight: 650; }
	.lead { font-size: 15px; }
	.ask { font-size: 24px; font-weight: 700; line-height: 1.25; padding: 4px 0 16px; text-wrap: balance; }
	.ask.small { font-size: 18px; padding: 2px 0 12px; }
	.ask.wordy { font-size: 20px; }
	.ask.mono { font-family: ui-monospace, 'Cascadia Code', Consolas, monospace; font-size: 22px; white-space: pre-line; padding: 16px 18px; margin-bottom: 14px; border-radius: 18px; background: var(--panel); }
	.big { font-size: clamp(38px, 13cqw, 60px); font-weight: 800; letter-spacing: -0.01em; line-height: 1.1; text-align: center; padding: 18px 0 14px; overflow-wrap: anywhere; }
	.big.wordy { font-size: 32px; }
	.big ~ .ask { text-align: center; }
	.emoji { font-size: clamp(44px, 15cqw, 72px); text-align: center; padding: 16px 0 12px; letter-spacing: 0.06em; }
	.emoji ~ .ask { text-align: center; }
	.art { flex: 0 1 auto; min-height: 120px; margin: 0 0 12px; border-radius: 20px; overflow: hidden; }
	.pic { display: grid; place-items: center; height: 200px; padding: 26px; background: #f5f6f8; }
	.pic img { max-width: 100%; max-height: 148px; min-height: 60px; object-fit: contain; }
	.pic.photo { padding: 0; height: 240px; }
	.pic.photo img { width: 100%; height: 100%; max-height: none; object-fit: cover; }
	.shape { display: grid; place-items: center; height: 220px; padding: 16px; background: var(--key); }
	.shape svg { width: 100%; height: 188px; fill: var(--dark); }
	.scene { aspect-ratio: 200 / 130; }
	pre { padding: 16px 18px; background: var(--panel); font: 600 16px/1.6 ui-monospace, 'Cascadia Code', Consolas, monospace; white-space: pre-wrap; }
	.listen { display: grid; justify-items: center; gap: 10px; margin-bottom: 12px; padding: 22px 12px 16px; border: 0; border-radius: 20px; background: var(--panel); }
	.listen:hover { background: var(--panel-2); }
	.bars { display: flex; align-items: center; gap: 5px; height: 56px; }
	.bars i { width: 8px; height: 10px; border-radius: 4px; background: var(--quiet); }
	.playing .bars i { background: var(--key); animation: hear 0.7s ease-in-out calc(var(--k) * -0.13s) infinite alternate; }
	.again { display: flex; align-items: center; gap: 6px; font-weight: 650; font-size: 15px; }
	.options { display: grid; gap: 12px; }
	.options.two { flex: 1; grid-template-columns: 1fr 1fr; max-height: 220px; min-height: 120px; }
	.options.pairs { grid-template-columns: 1fr 1fr; gap: 10px; }
	.opt { min-height: 60px; padding: 10px 14px 13px; border: 2px solid color-mix(in srgb, var(--key) 55%, var(--panel-2)); border-radius: 18px; background: var(--panel-2); font-size: 19px; font-weight: 750; line-height: 1.2; transition: transform 0.08s ease; }
	.pairs .opt { font-size: 17px; }
	.long .opt { font-size: 16px; font-weight: 600; line-height: 1.35; text-align: left; padding: 16px; }
	.opt:hover { border-color: var(--key); }
	.opt:active { transform: translateY(2px); background: var(--key); color: var(--dark); }
	.ahead { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
	.review { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; font-size: 15px; }
	.review li { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 12px; background: var(--panel); }
	.dot { flex: none; display: grid; place-items: center; width: 24px; height: 24px; border-radius: 8px; background: var(--bad); color: var(--dark); font-weight: 800; font-size: 14px; }
	.ok .dot { background: var(--good); }
	.mini { flex: none; width: 42px; height: 32px; padding: 4px; border-radius: 6px; background: #f5f6f8; object-fit: contain; }
	.mini.photo { padding: 0; object-fit: cover; }
	svg.mini { background: none; fill: var(--key); padding: 0; }
	.mini.em { width: auto; background: none; font-size: 20px; line-height: 24px; }
	.t { flex: 1; min-width: 0; line-height: 1.35; }
	.t .code { font-family: ui-monospace, Consolas, monospace; font-size: 14px; }
	.info { display: block; font-size: 13.5px; }
	.credit { margin-top: 8px; font-size: 13px; }
	/* Short screens: the same, a little closer together. */
	@container (max-height: 640px) {
		.ask, .ask.wordy { font-size: 19px; padding-bottom: 10px; }
		.options { gap: 8px; }
		.opt { min-height: 48px; padding: 7px 12px 10px; font-size: 17px; }
		.long .opt { font-size: 15px; padding: 10px 14px; }
		.tag { margin-bottom: 4px; }
	}
	@keyframes slide { from { transform: translateX(24px); opacity: 0; } }
	@keyframes hear { to { height: calc(18px + 38px * (0.5 + 0.5 * sin(var(--k) * 1.9))); } }
</style>
