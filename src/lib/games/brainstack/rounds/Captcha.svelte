<!-- Bent letters to type, and squares with something in them to tap: two of each, turn about. -->
<script lang="ts">
	import Icon from '../Icon.svelte';
	import type { RoundProps } from './round';

	interface Read { kind: 'read'; w: number; h: number; n: number; ink: { d: string; w: number }[]; lines: string[]; dots: number[][] }
	interface Find { kind: 'find'; what: string; pics: string[] }
	let { puzzle: p, result, live, set, act, submit, sfx }: RoundProps = $props();
	const steps = $derived(p.steps as (Read | Find)[]);
	let done = $state<(string | number[])[]>([]);
	let typed = $state('');
	let on = $state<number[]>([]);
	let box = $state<HTMLInputElement>();
	const at = $derived(Math.min(done.length, steps.length - 1));
	const now = $derived(steps[at]);
	const mine = $derived<string | number[]>(now.kind === 'read' ? typed : on);
	$effect(() => {
		if (live && now.kind === 'read') box?.focus({ preventScroll: true });
	});
	function tap(k: number) {
		if (!live) return;
		on = on.includes(k) ? on.filter((x) => x !== k) : [...on, k];
		sfx('tap');
		set([...done, on], 'part');
	}
	function type() {
		typed = typed.toUpperCase().replace(/[^A-Z]/g, '').slice(0, (now as Read).n);
		set([...done, typed], 'part');
	}
	function next() {
		if (!live || !mine.length) return;
		const all = [...done, mine];
		sfx('lock');
		if (all.length === steps.length) return submit(all);
		done = all;
		typed = '';
		on = [];
	}
	$effect(() => {
		act(live && mine.length ? { label: at === steps.length - 1 ? 'Verify' : 'Next', run: next } : null);
	});
	const rv = $derived(result?.reveal as { marks: number[]; want: (string | number[])[]; credits: { by: string; lic: string; page: string }[] } | undefined);
	const yours = $derived<(string | number[] | undefined)[]>([...done, ...(mine.length ? [mine] : [])]);
</script>

{#snippet bent(s: Read)}
	<svg class="bent" viewBox="0 0 {s.w} {s.h}" role="img" aria-label="{s.n} bent letters">
		{#each s.dots as [x, y, r], i (i)}<circle cx={x} cy={y} {r} />{/each}
		{#each s.ink as k, i (i)}<path d={k.d} style="stroke-width: {k.w}" />{/each}
		{#each s.lines as d, i (i)}<path class="line" {d} />{/each}
	</svg>
{/snippet}

{#if rv}
	<div class="all">
		{#each steps as s, i (i)}
			<div class="card" class:ok={rv.marks[i] === 100}>
				{#if s.kind === 'read'}{@render bent(s)}<p><b>{rv.want[i]}</b>{#if yours[i] !== rv.want[i]}<span class="soft">&nbsp;you: {yours[i] || 'nothing'}</span>{/if}</p>
				{:else}
					<div class="grid small">{#each s.pics as id, k (id)}<span class:right={(rv.want[i] as number[]).includes(k)} class:wrong={(yours[i] as number[] | undefined)?.includes(k) && !(rv.want[i] as number[]).includes(k)}><img src="/api/brainstack/pic?id={id}" alt="" /></span>{/each}</div>
					<p>{s.what}</p>
				{/if}
			</div>
		{/each}
	</div>
	<details class="soft"><summary>Photo credits</summary>{#each rv.credits as c, i (c.page)}{i ? ', ' : ''}<a href={c.page} target="_blank" rel="noopener noreferrer">{c.by} ({c.lic})</a>{/each}. From Wikimedia Commons, cropped.</details>
{:else}
	<div class="dots" aria-hidden="true">{#each steps as _, i (i)}<i class:done={i < done.length} class:now={i === done.length}></i>{/each}</div>
	{#key at}
		<div class="step">
			{#if now.kind === 'read'}
				<p class="ask">Type the {now.n} letters</p>
				<div class="paper">{@render bent(now)}</div>
				<form onsubmit={(e) => { e.preventDefault(); next(); }}>
					<input class="field" bind:this={box} bind:value={typed} oninput={type} maxlength={now.n} placeholder="{now.n} letters" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="next" disabled={!live} aria-label="The letters you see" />
				</form>
			{:else}
				<p class="ask">Tap every square with <b>{now.what}</b></p>
				<div class="grid">
					{#each now.pics as id, k (id)}<button class:on={on.includes(k)} onclick={() => tap(k)} aria-pressed={on.includes(k)} aria-label="Picture {k + 1}" disabled={!live}><img src="/api/brainstack/pic?id={id}" alt="" draggable="false" />{#if on.includes(k)}<span class="tick"><Icon name="check" size={18} /></span>{/if}</button>{/each}
				</div>
			{/if}
		</div>
	{/key}
	<!-- (Fetched early, so they're there when their turn comes.) -->
	{#each steps.slice(at + 1) as s, i (i)}{#if s.kind === 'find'}{#each s.pics as id (id)}<img class="ahead" src="/api/brainstack/pic?id={id}" alt="" />{/each}{/if}{/each}
{/if}

<style>
	.dots { display: flex; gap: 6px; padding: 4px 0 12px; }
	.dots i { flex: 1; height: 8px; border-radius: 4px; background: var(--panel); }
	.dots i.done { background: var(--key); }
	.dots i.now { background: var(--quiet); }
	.step { display: grid; gap: 14px; animation: in 0.2s ease-out; }
	.ask { font-size: 21px; font-weight: 650; text-align: center; }
	.ask b { color: var(--key); }
	.paper { border-radius: 18px; overflow: hidden; width: min(100%, 440px); margin: 0 auto; }
	.bent { display: block; width: 100%; background: linear-gradient(120deg, #f3efe6, #dfe6ee 55%, #eee3ea); }
	.bent path { fill: none; stroke: #2b3350; stroke-linecap: round; stroke-linejoin: round; }
	.bent path.line { stroke: #6c5aa8; stroke-width: 2; opacity: 0.75; }
	.bent circle { fill: #8a93b5; opacity: 0.7; }
	form { width: min(100%, 440px); margin: 0 auto; }
	.field { width: 100%; text-align: center; font-size: 26px; font-weight: 750; letter-spacing: 0.22em; text-transform: uppercase; }
	.field::placeholder { font-size: 17px; font-weight: 500; letter-spacing: 0; text-transform: none; }
	.grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; width: min(100%, 420px, 62cqh); margin: 0 auto; }
	.grid button { position: relative; padding: 0; border: 0; border-radius: 12px; overflow: hidden; background: var(--panel-2); aspect-ratio: 1; }
	.grid img { display: block; width: 100%; height: 100%; object-fit: cover; transition: transform 0.12s; }
	.grid button.on { background: var(--key); }
	.grid button.on img { transform: scale(0.82); border-radius: 10px; }
	.tick { position: absolute; top: 5px; left: 5px; display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: var(--key); color: var(--dark); }
	.ahead { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
	.all { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; align-items: start; }
	.card { border-radius: 16px; padding: 8px; background: var(--panel); border: 2px solid var(--bad); font-size: 14px; }
	.card.ok { border-color: var(--good); }
	.card .bent { border-radius: 10px; }
	.card p { padding-top: 6px; text-align: center; }
	.grid.small { gap: 3px; width: 100%; }
	.grid.small span { border-radius: 7px; overflow: hidden; aspect-ratio: 1; opacity: 0.45; }
	.grid.small .right { opacity: 1; box-shadow: 0 0 0 2px var(--good); }
	.grid.small .wrong { opacity: 1; box-shadow: 0 0 0 2px var(--bad); }
	details { padding: 10px 2px 4px; font-size: 12px; line-height: 1.5; }
	details a { color: inherit; }
	@keyframes in { from { transform: translateX(22px); opacity: 0; } }
</style>
