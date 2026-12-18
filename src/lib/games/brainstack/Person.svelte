<!-- Another player's card: their strengths with yours over them, what they've done, and being friends. -->
<script lang="ts">
	import { onMount } from 'svelte';
	import { session } from '$lib/session.svelte';
	import Icon from './Icon.svelte';
	import Radar from './Radar.svelte';
	import Stack from './Stack.svelte';
	import { ApiError, get, post } from './api';
	import { BADGES, type Family, type Person, type Relation, type Today, info } from './types';

	let { id, t, sfx, onclose, onme }: { id: string; t: Today; sfx: (n: string) => void; onclose: () => void; /** To your own page. */ onme: () => void } = $props();
	let p = $state<Person | null>(null);
	let problem = $state('');
	let busy = $state(false);
	let leaving = $state(false);
	let box = $state<HTMLElement>();
	const load = async () => {
		try {
			p = await get<Person>(`person?id=${encodeURIComponent(id)}`);
		} catch (err) {
			problem = err instanceof ApiError ? err.message : 'Couldn’t load their card.';
		}
	};
	onMount(() => {
		box?.focus({ preventScroll: true });
		if (t.me.signedIn) void load();
	});
	async function act(what: 'ask' | 'reply' | 'unfriend', more: object = {}) {
		busy = true;
		problem = '';
		try {
			const r = await post<{ relation: Relation }>(what, { id, ...more });
			sfx(r.relation === 'friend' ? 'good' : 'tap');
			if (what === 'reply') t.me.news = Math.max(0, t.me.news - 1);
			leaving = false;
			// (Becoming friends can open a private card, and leaving can close one.)
			await load();
		} catch (err) {
			problem = err instanceof ApiError ? err.message : 'That didn’t work. Try again.';
		}
		busy = false;
	}
	const tone = (g: string) => ({ A: 'sound', B: 'logic', C: 'knowledge', D: 'speed' })[g[0]];
	const demo = [{ i: 0, base: 100 }, { i: 1, base: 70 }, { i: 2, base: 88 }] as never;
	const DEMO = [{ family: 'knowledge' }, { family: 'logic' }, { family: 'words' }] as { family: Family }[];
	const GEM = ['#9a9ea8', '#7f93b0', '#f1f2f5', '#ffb3d9', '#ffbe2e', '#37d688', '#8ce4ff', '#b5f0ff'];
	const you = $derived(p?.relation === 'you');
	const both = $derived(!!p && !p.private && !you && Object.keys(p.mine).length > 0 && Object.keys(p.families).length > 0);
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onclose()} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="shade" onclick={(e) => e.target === e.currentTarget && onclose()}>
	<div class="sheet" role="dialog" aria-modal="true" aria-label={p?.name ?? 'Player'} tabindex="-1" bind:this={box}>
		<button class="round-btn shut" onclick={onclose} aria-label="Close"><Icon name="close" /></button>
		{#if !t.me.signedIn}
			<h2>See how you compare</h2>
			<p class="soft">Log in to see other players’ cards, add them as friends and cheer them on. It’s free.</p>
			<button class="btn wide" onclick={() => { onclose(); session.loginOpen = true; }}>Log in</button>
		{:else if p}
			<header>
				<Stack lineup={DEMO} results={demo} skin={p.skin} width={64} />
				<div><h2>{p.name}{#if you}<span class="soft">&nbsp;(you)</span>{/if}</h2><p class="soft small">Level {p.level} · <i class="gem" style="background: {GEM[p.tier]}"></i> {p.league} league</p></div>
			</header>
			{#if p.private}
				<p class="closed"><Icon name="lock" size={22} /> Only friends can see {p.name}’s stats.</p>
			{:else}
				<dl>
					<div><dt><Icon name="flame" size={18} /></dt><dd class="num">{p.streak}</dd><span>day streak</span></div>
					<div><dt><Icon name="trophy" size={18} /></dt><dd class="num">{p.best}</dd><span>best day</span></div>
					<div><dt><Icon name="check" size={18} /></dt><dd class="num">{p.days}</dd><span>day{p.days === 1 ? '' : 's'} played</span></div>
				</dl>
				{#if Object.keys(p.families).length}
					<Radar families={p.families} versus={both ? p.mine : undefined} small />
					<p class="soft small key">{#if both}<span><i class="them"></i> {p.name}</span><span><i class="me"></i> You</span>{/if}{#if p.top}<span>Best at <b>{info(p.top).name}</b></span>{/if}</p>
				{:else}<p class="soft small key">No strengths to show just yet.</p>{/if}
				{#if p.recent.length}<div class="grades" aria-label="Latest grades, newest first">{#each p.recent as d (d.day)}<span style="background: var(--{tone(d.grade)})">{d.grade}</span>{/each}</div>{/if}
				{#if p.badges.length}<div class="badges">{#each p.badges.slice(0, 8) as b (b)}<span title={BADGES[b]?.text}>{BADGES[b]?.name ?? b}</span>{/each}{#if p.badges.length > 8}<span class="soft">+{p.badges.length - 8}</span>{/if}</div>{/if}
			{/if}
			{#if problem}<p class="small" role="alert">{problem}</p>{/if}
			{#if you}<button class="btn wide" onclick={onme}>Go to your page</button>
			{:else if p.relation === 'none'}<button class="btn wide" disabled={busy} onclick={() => act('ask')}><Icon name="befriend" /> Add friend</button>
			{:else if p.relation === 'asked'}
				<p class="soft small state" role="status">Request sent. They’ll see it on their bell.</p>
				<button class="btn plain wide" disabled={busy} onclick={() => act('unfriend')}>Take it back</button>
			{:else if p.relation === 'asks'}
				<p class="state">{p.name} wants to be friends.</p>
				<div class="pair"><button class="btn" disabled={busy} onclick={() => act('reply', { yes: true })}>Accept</button><button class="btn plain" disabled={busy} onclick={() => act('reply', { yes: false })}>Decline</button></div>
			{:else if leaving}
				<p class="state">Take {p.name} off your list? You’ll come off theirs too.</p>
				<div class="pair"><button class="btn" disabled={busy} onclick={() => act('unfriend')}>Remove</button><button class="btn plain" disabled={busy} onclick={() => (leaving = false)}>Stay friends</button></div>
			{:else}<button class="btn plain wide" onclick={() => ((leaving = true), sfx('tap'))}><Icon name="check" /> Friends</button>{/if}
		{:else if problem}<p class="state">{problem}</p><button class="btn plain wide" onclick={onclose}>Close</button>
		{:else}<p class="soft state">Turning over their card…</p>{/if}
	</div>
</div>

<style>
	.shade { position: absolute; inset: 0; z-index: 20; display: flex; align-items: flex-end; justify-content: center; background: rgba(0, 0, 0, 0.6); animation: fade 0.15s; }
	.sheet { position: relative; display: grid; gap: 12px; width: min(100%, 600px); max-height: 92%; overflow-y: auto; padding: 20px 18px max(18px, env(safe-area-inset-bottom)); border-radius: 26px 26px 0 0; background: var(--panel); outline: none; animation: up 0.25s cubic-bezier(0.2, 0.9, 0.3, 1.1); }
	.shut { position: absolute; top: 12px; right: 12px; z-index: 1; }
	header { display: flex; align-items: center; gap: 14px; padding-right: 48px; }
	/* (Just the three blocks: it's their look, not a stack in play.) */
	header :global(.row:has(.empty)) { display: none; }
	h2 { margin: 0; font-size: 23px; line-height: 1.15; overflow-wrap: anywhere; }
	.gem { display: inline-block; width: 10px; height: 10px; margin: 0 2px; border-radius: 3px; transform: rotate(45deg); }
	dl { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 0; }
	dl div { display: grid; justify-items: center; padding: 10px 4px 9px; border-radius: 16px; background: var(--panel-2); font-size: 13px; }
	dt { color: var(--key); line-height: 0; }
	dd { margin: 2px 0 0; font-size: 23px; font-weight: 800; line-height: 1.15; }
	.key { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 16px; }
	.key i { display: inline-block; width: 14px; height: 0; margin-right: 3px; vertical-align: middle; border-top: 3px solid var(--eye); }
	.key i.me { border-top: 2px dashed var(--ink); }
	.key b { color: var(--ink); }
	.grades { display: flex; justify-content: center; gap: 6px; }
	.grades span { display: grid; place-items: center; width: 38px; height: 34px; border-radius: 10px; color: var(--dark); font-size: 14px; font-weight: 800; }
	.badges { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
	.badges span { padding: 4px 10px; border-radius: 9px; background: var(--panel-2); font-size: 13px; font-weight: 650; }
	.closed { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 26px 10px; }
	.state { text-align: center; padding: 4px 0; text-wrap: balance; }
	.pair { display: flex; gap: 10px; }
	.pair .btn { flex: 1; }
	.sheet :global(.btn.plain) { --c: var(--quiet); }
	@keyframes fade { from { opacity: 0; } }
	@keyframes up { from { transform: translateY(40px); opacity: 0; } }
</style>
