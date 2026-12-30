<!-- Today's board, your league, all time, and friends. -->
<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from './Icon.svelte';
	import { ApiError, clock, get, post } from './api';
	import { FAMILIES, type Family, LEAGUES, type Today } from './types';

	let { t, sfx, onperson }: { t: Today; sfx: (n: string) => void; /** Open a player's card. */ onperson: (id: string) => void } = $props();
	interface Row { id?: string; name: string; you: boolean; rank: number; total: number; grade?: string; card?: boolean; days?: number; move?: 'up' | 'down' | null; hidden?: boolean; streak?: number }
	interface Boards { today: Row[]; players: number; league: { name: string; tier: number; up: number; down: number; endsAt: number; rows: Row[] } | null; all: Row[]; friends: Row[]; families: { family: Family; rows: Row[]; you: { rank: number; total: number } | null }[]; code: string | null; done: boolean }
	let b = $state<Boards | null>(null);
	let tab = $state<'today' | 'best' | 'league' | 'friends' | 'all'>('today');
	let problem = $state('');
	let code = $state('');
	let note = $state('');
	const load = async () => {
		try {
			b = await get<Boards>('boards');
		} catch (err) {
			problem = err instanceof ApiError ? err.message : 'Couldn’t load the boards.';
		}
	};
	onMount(() => void load());
	async function add(e: SubmitEvent) {
		e.preventDefault();
		try {
			const r = await post<{ name: string }>('friend', { code });
			note = `${r.name} is on your list, and you’re on theirs.`;
			code = '';
			sfx('good');
			await load();
		} catch (err) {
			note = err instanceof ApiError ? err.message : 'That didn’t work.';
		}
	}
	const TABS = [['today', 'Today'], ['best', 'Category'], ['league', 'League'], ['friends', 'Friends'], ['all', 'All time']] as const;
	const rows = $derived(!b ? [] : tab === 'today' ? b.today : tab === 'league' ? (b.league?.rows ?? []) : tab === 'friends' ? b.friends : b.all);
	const GEM = ['#9a9ea8', '#7f93b0', '#f1f2f5', '#ffb3d9', '#ffbe2e', '#37d688', '#8ce4ff', '#b5f0ff'];
</script>

<div class="scroll">
	<div class="column">
		<div class="tabs" role="tablist">{#each TABS as [id, name] (id)}<button role="tab" aria-selected={tab === id} class:on={tab === id} onclick={() => ((tab = id), sfx('tap'))}>{name}</button>{/each}</div>
		{#if problem}<p class="panel">{problem}</p>
		{:else if b}
			{#if tab === 'league' && b.league}
				<div class="league" style="--g: {GEM[b.league.tier]}">
					<div class="gems" aria-hidden="true">{#each LEAGUES as _, i (i)}<i class:on={i === b.league.tier} class:past={i < b.league.tier} style="background: {GEM[i]}"></i>{/each}</div>
					<h2>{b.league.name} league</h2>
					<p class="small">{b.league.up ? `The top ${b.league.up} move up. ` : ''}{b.league.down ? `The bottom ${b.league.down} move down. ` : ''}Ends in {clock(b.league.endsAt - Date.now())}.</p>
				</div>
			{/if}
			{#if tab === 'best'}
				<p class="soft small">Points made in each category this month.</p>
				{#each b.families as f (f.family)}
					<section class="cat" style="--c: var(--{f.family})">
						<h3><Icon name={f.family} size={18} /> {FAMILIES[f.family].name}</h3>
						{#if f.rows.length}
							<ol class="rows">
								{#each f.rows as r, k (k)}<li><button class="row r{r.rank}" class:you={r.you} disabled={!r.id} onclick={() => onperson(r.id!)}><span class="rank num">{r.rank}</span><span class="who">{r.name}{r.you ? ' (you)' : ''}</span><b class="num">{r.total.toLocaleString('en-US')}</b></button></li>{/each}
							</ol>
						{:else}<p class="soft small">Nobody yet. {t.me.signedIn ? 'Finish a stack to take the lead.' : 'Log in to the site and finish a stack to take the lead.'}</p>{/if}
						{#if f.you}<p class="soft small">You’re number {f.you.rank.toLocaleString('en-US')} with {f.you.total.toLocaleString('en-US')}.</p>{/if}
					</section>
				{/each}
			{:else if rows.length}
				<ol class="rows">
					{#each rows as r, i (i)}
						{#if tab === 'league' && b.league && i && r.move !== rows[i - 1].move && (r.move === 'down' || rows[i - 1].move === 'up')}<li class="cut" aria-hidden="true"></li>{/if}
						<li><button class="row r{r.rank}" class:you={r.you} disabled={!r.id} onclick={() => onperson(r.id!)}>
							<span class="rank num">{r.rank}</span>
							<span class="who">{r.name}{r.you ? ' (you)' : ''}{#if r.card}<span class="used" title="Used a card"><Icon name="cards" size={15} /></span>{/if}</span>
							{#if r.streak}<span class="soft small num fl"><Icon name="flame" size={15} />{r.streak}</span>{/if}
							{#if r.days && tab !== 'today'}<span class="soft small num">{r.days} day{r.days === 1 ? '' : 's'}</span>{/if}
							{#if r.hidden}<span class="soft small">played</span>{:else if tab === 'friends' && !r.total}<span class="soft small">{b.done ? 'not yet' : '–'}</span>{:else}<b class="num">{r.total}{tab === 'all' ? '%' : ''}</b>{/if}
							{#if r.grade}<span class="g">{r.grade}</span>{/if}
						</button></li>
					{/each}
				</ol>
			{:else}
				<div class="panel empty">
					{#if tab === 'today'}<p>Nobody on the board yet. Finish today’s stack to be the first.</p>
					{:else if tab === 'league'}<p>{t.me.signedIn ? 'Finish a stack this week to join a league of up to 30 players at your level.' : 'Log in to the site to join a league.'}</p>
					{:else if tab === 'friends'}<p>Log in to the site to add friends and compare grades.</p>
					{:else}<p>After seven days of playing you’re ranked here by how you usually finish.</p>{/if}
				</div>
			{/if}
			{#if tab !== 'friends' && (tab === 'best' ? b.families.some((f) => f.rows.length) : rows.length)}<p class="soft small">Tap a player to see their card.{rows.some((r) => !r.id) && tab !== 'best' ? ' Guests and anonymous players don’t have one.' : ''}</p>{/if}
			{#if tab === 'all' && rows.length}<p class="soft small">The share of players each one usually beats, for anyone with at least seven days.</p>{/if}
			{#if tab === 'today' && b.players > b.today.length}<p class="soft small">{b.players.toLocaleString("en-US")} player{b.players === 1 ? "" : "s"} finished today. These are the top {b.today.length}.</p>{/if}
			{#if tab === 'friends' && b.code}
				<form class="panel" onsubmit={add}>
					<p>Your friend code is <b class="code">{b.code}</b></p>
					<div class="add"><input class="field" bind:value={code} placeholder="A friend’s code" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" /><button class="btn">Add</button></div>
					{#if note}<p class="small" role="status">{note}</p>{/if}
					{#if !b.done}<p class="soft small">Friends’ scores show once you’ve finished today.</p>{/if}
				</form>
			{/if}
		{:else}<p class="soft">Loading the boards…</p>{/if}
	</div>
</div>

<style>
	.tabs { display: grid; grid-template-columns: repeat(5, auto); gap: 2px; padding: 4px; border-radius: 16px; background: var(--panel); }
	.tabs button { height: 42px; border: 0; border-radius: 12px; background: none; color: var(--soft); padding: 0 4px; font-size: 14px; font-weight: 650; white-space: nowrap; }
	.tabs .on { background: var(--knowledge); color: var(--dark); }
	.cat { padding: 12px; border-radius: 20px; background: var(--panel); }
	.cat h3 { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; font-size: 16px; color: var(--c); }
	.cat .row { min-height: 42px; padding-block: 4px; background: var(--panel-2); }
	.cat .row.you { background: var(--c); }
	.cat .rank { height: 30px; background: var(--quiet); }
	.cat .r1 .rank { background: #ffd23e; }
	.cat .r2 .rank { background: #d9def0; }
	.cat .r3 .rank { background: #f3a66b; }
	.cat > p { padding: 6px 4px 0; }
	.league { padding: 18px; border-radius: 22px; background: var(--panel); text-align: center; }
	.gems { display: flex; justify-content: center; align-items: center; gap: 8px; height: 34px; margin-bottom: 8px; }
	.gems i { width: 13px; height: 13px; border-radius: 4px; transform: rotate(45deg); opacity: 0.35; }
	.gems .past { opacity: 0.8; }
	.gems .on { width: 24px; height: 24px; opacity: 1; box-shadow: 0 0 0 3px var(--ink); }
	.rows { margin: 0; padding: 0; list-style: none; display: grid; gap: 5px; }
	.row { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 48px; padding: 6px 14px 6px 8px; border: 0; border-radius: 14px; background: var(--panel); color: inherit; font-size: inherit; text-align: left; transition: transform 0.12s; }
	.row:not(:disabled):hover { transform: translateX(3px); }
	.row:disabled { cursor: default; }
	.row.you { background: var(--knowledge); color: var(--dark); --soft: var(--dark); }
	.rows .cut { min-height: 3px; padding: 0; background: var(--quiet); margin: 3px 0; }
	.rank { display: grid; place-items: center; min-width: 34px; height: 34px; border-radius: 10px; font-weight: 800; background: var(--panel-2); }
	.r1 .rank { background: #ffd23e; color: var(--dark); }
	.r2 .rank { background: #d9def0; color: var(--dark); }
	.r3 .rank { background: #f3a66b; color: var(--dark); }
	.you .rank { background: rgba(0, 0, 0, 0.15); }
	.you .g { background: var(--dark); color: #f5f6f8; }
	.who { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; font-weight: 650; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
	.used, .fl { display: inline-flex; align-items: center; color: var(--soft); }
	.g { min-width: 36px; text-align: center; padding: 3px 7px; border-radius: 8px; background: var(--panel-2); font-size: 14px; font-weight: 800; }
	.empty { text-align: center; padding: 28px 20px; }
	form { display: grid; gap: 10px; }
	.code { padding: 3px 10px; border-radius: 8px; background: var(--panel-2); color: var(--knowledge); letter-spacing: 0.12em; user-select: text; }
	.add { display: flex; gap: 8px; }
	.add .field { text-transform: uppercase; background: var(--bg); }
	.add .field::placeholder { text-transform: none; }
</style>
