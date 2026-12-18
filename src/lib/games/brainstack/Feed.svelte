<!-- The bell: friend requests, what's new for you, and what you and your friends have been up to. -->
<script lang="ts">
	import { onMount } from 'svelte';
	import { session } from '$lib/session.svelte';
	import CardFace from './CardFace.svelte';
	import Icon from './Icon.svelte';
	import { ApiError, buzz, get, post } from './api';
	import { BADGES, CARDS, type Feed, type FeedItem, LEAGUES, REACTS, type Today } from './types';

	let { t, sfx, onperson, onseen, onboards }: { t: Today; sfx: (n: string) => void; onperson: (id: string) => void; /** It's been looked at, so the bell can stop. */ onseen: () => void; onboards: () => void } = $props();
	let f = $state<Feed | null>(null);
	let problem = $state('');
	let busy = $state(false);
	/** The news whose reactions are open. */
	let picking = $state<number | null>(null);
	/** Requests answered just now, and how. */
	let told = $state<Record<string, string>>({});
	onMount(async () => {
		if (!t.me.signedIn) return;
		try {
			f = await get<Feed>('feed');
			await post('seen');
			onseen();
			t.me.news = f.asks.length;
		} catch (err) {
			problem = err instanceof ApiError ? err.message : 'Couldn’t load the news.';
		}
	});
	async function older() {
		if (!f?.items.length) return;
		busy = true;
		try {
			const more = await get<Feed>(`feed?before=${f.items[f.items.length - 1].id}`);
			f.items = [...f.items, ...more.items];
			f.more = more.more;
		} catch (err) {
			problem = err instanceof ApiError ? err.message : 'Couldn’t load any more.';
		}
		busy = false;
	}
	async function reply(id: string, name: string, yes: boolean) {
		try {
			await post('reply', { id, yes });
			told[id] = yes ? `You and ${name} are friends now.` : 'Declined.';
			t.me.news = Math.max(0, t.me.news - 1);
			sfx(yes ? 'good' : 'tap');
			// Their news joins yours.
			if (yes) f!.items = (await get<Feed>('feed')).items;
		} catch (err) {
			told[id] = err instanceof ApiError ? err.message : 'That didn’t work.';
		}
	}
	async function react(it: FeedItem, emoji: string) {
		picking = null;
		const was = it.reacts;
		const mine = was.find((r) => r.mine)?.emoji;
		// Shown at once, and put back if the server says no.
		let next = was.map((r) => (r.mine ? { ...r, n: r.n - 1, mine: false, names: r.names.filter((n) => n !== 'You') } : r)).filter((r) => r.n);
		if (mine !== emoji) {
			const at = next.find((r) => r.emoji === emoji);
			next = at ? next.map((r) => (r === at ? { ...r, n: r.n + 1, mine: true, names: [...r.names, 'You'] } : r)) : [...next, { emoji, n: 1, mine: true, names: ['You'] }];
			buzz(12);
		}
		it.reacts = next.sort((a, b) => REACTS.indexOf(a.emoji as never) - REACTS.indexOf(b.emoji as never));
		sfx('tap');
		await post('react', { event: it.id, emoji }).catch(() => (it.reacts = was));
	}
	const nth = (n: number) => ['', 'first', 'second', 'third'][n] ?? `number ${n}`;
	const ago = (at: number) => {
		const m = Math.max(0, Math.round((Date.now() - at) / 60_000));
		return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : m < 2880 ? 'yesterday' : `${Math.floor(m / 1440)} days ago`;
	};
	/** What they did, after their name. */
	const line = (it: FeedItem) => {
		const d = it.data, when = it.today ? 'today’s stack' : `stack No. ${it.no}`;
		if (it.kind === 'podium') return `came ${nth(d.rank!)} of ${d.players!.toLocaleString('en-US')} on stack No. ${it.no}`;
		if (it.kind === 'league') return `moved up to the ${LEAGUES[d.tier!]} league`;
		if (it.kind === 'pull') return `pulled a ${CARDS[d.card!].name} from a pack`;
		if (it.kind === 'badge') return `finished stack No. ${it.no} at the top of the curve`;
		return it.shut ? `finished ${when}` : `scored ${it.total ?? '–'} on ${when}`;
	};
	const WHAT: Record<FeedItem['kind'], string> = { day: 'your stack', podium: 'your place on the podium', league: 'your new league', pull: 'your lucky pack', badge: 'your A+' };
</script>

<div class="scroll">
	<div class="column">
		{#if !t.me.signedIn}
			<section class="panel hello">
				<Icon name="bell" size={34} />
				<h2>Play along with friends</h2>
				<p class="soft">Log in to add friends from the leaderboards, see their best days and cheer them on.</p>
				<button class="btn wide" onclick={() => ((session.loginOpen = true), sfx('tap'))}>Log in, it’s free</button>
			</section>
		{:else if problem && !f}<p class="panel">{problem}</p>
		{:else if !f}<p class="soft">Fetching the news…</p>
		{:else}
			{#if f.asks.length}
				<section class="panel asks">
					<h3>Friend requests</h3>
					{#each f.asks as a (a.who.id)}
						<div class="ask">
							<button class="name" onclick={() => onperson(a.who.id)}><b>{a.who.name}</b><span class="soft small">Level {a.level} · {ago(a.at)}</span></button>
							{#if told[a.who.id]}<p class="soft small" role="status">{told[a.who.id]}</p>
							{:else}<button class="btn" onclick={() => reply(a.who.id, a.who.name, true)}>Accept</button><button class="btn plain" onclick={() => reply(a.who.id, a.who.name, false)} aria-label="Decline {a.who.name}"><Icon name="close" size={18} /></button>{/if}
						</div>
					{/each}
				</section>
			{/if}
			{#if f.fresh.length}
				<section class="panel">
					<h3>New for you</h3>
					<ul class="fresh">
						{#each f.fresh as n, i (i)}<li><span class="em">{n.kind === 'react' ? n.emoji : '🤝'}</span><span><button class="link" onclick={() => onperson(n.who.id)}>{n.who.name}</button> {n.kind === 'react' ? `reacted to ${WHAT[n.to]}` : 'is your friend now'}</span><span class="soft small">{ago(n.at)}</span></li>{/each}
					</ul>
				</section>
			{/if}
			{#each f.items as it (it.id)}
				<article class="panel">
					<header>
						<p><button class="link" onclick={() => onperson(it.who.id)}>{it.you ? 'You' : it.who.name}</button> {line(it)}</p>
						{#if it.grade}<span class="g">{it.grade}</span>{:else if it.kind === 'pull'}<CardFace kind={it.data.card!} size={40} />{:else if it.kind === 'podium'}<span class="em big">{['', '🥇', '🥈', '🥉'][it.data.rank!]}</span>{/if}
					</header>
					{#if it.data.best || it.data.streak || it.data.level || it.data.badges?.length}
						<div class="tags">
							{#if it.data.best}<span class="hot">New best day</span>{/if}
							{#if it.data.streak}<span class="hot"><Icon name="flame" size={14} /> {it.data.streak}-day streak</span>{/if}
							{#if it.data.level}<span>Level {it.data.level}</span>{/if}
							{#each it.data.badges ?? [] as b (b)}<span title={BADGES[b]?.text}><Icon name="trophy" size={14} /> {BADGES[b]?.name ?? b}</span>{/each}
						</div>
					{/if}
					{#if it.shut}<p class="soft small">Finish today’s stack to see the score.</p>{/if}
					<footer>
						{#each it.reacts as r (r.emoji)}<button class="chip" class:mine={r.mine} disabled={it.you} onclick={() => react(it, r.emoji)} title={r.names.join(', ')} aria-label="{r.emoji} {r.n}: {r.names.join(', ')}"><span class="em">{r.emoji}</span> <span class="num">{r.n}</span></button>{/each}
						{#if picking === it.id}
							<div class="pick" role="group" aria-label="React">{#each REACTS as e (e)}<button class="em" onclick={() => react(it, e)} aria-label="React with {e}">{e}</button>{/each}</div>
						{:else if !it.you}<button class="chip add" onclick={() => ((picking = it.id), sfx('tap'))} aria-label="React"><span class="em">🙂</span><Icon name="plus" size={13} /></button>{/if}
						<span class="soft small when">{it.you && it.reacts.length ? it.reacts.flatMap((r) => r.names).slice(0, 3).join(', ') + ' · ' : ''}{ago(it.at)}</span>
					</footer>
				</article>
			{/each}
			{#if f.more}<button class="btn plain" disabled={busy} onclick={older}>Show older</button>{/if}
			{#if f.items.every((x) => x.you)}
				<section class="panel hello">
					<h3>{f.items.length ? 'Better with friends' : 'Nothing yet'}</h3>
					<p class="soft">Best days, streaks, badges and lucky packs turn up here: yours, and your friends’. Tap anyone on the leaderboards to add them.</p>
					<button class="btn wide" onclick={onboards}>Find friends on the leaderboards</button>
				</section>
			{/if}
		{/if}
	</div>
</div>

<style>
	.hello { display: grid; justify-items: center; gap: 10px; padding: 24px 20px; text-align: center; }
	.hello h2, .hello h3 { margin: 0; }
	.hello :global(svg) { color: var(--key); }
	h3 { margin: 0 0 10px; }
	.ask { display: flex; align-items: center; gap: 8px; padding: 6px 0; }
	.asks { box-shadow: inset 0 0 0 2px var(--key); }
	.name { flex: 1; min-width: 0; display: grid; padding: 4px 0; border: 0; background: none; color: inherit; text-align: left; }
	.name b { overflow: hidden; text-overflow: ellipsis; }
	.ask .btn { min-height: 42px; padding: 0 16px 3px; font-size: 15px; }
	.ask .plain { --c: var(--quiet); padding: 0 11px 3px; }
	.fresh { margin: 0; padding: 0; list-style: none; display: grid; gap: 9px; }
	.fresh li { display: flex; align-items: center; gap: 10px; line-height: 1.3; }
	.fresh li > span:nth-child(2) { flex: 1; min-width: 0; }
	.em { font-family: 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif; font-weight: 400; }
	.big { font-size: 32px; line-height: 1; }
	.link { padding: 0; border: 0; background: none; color: inherit; font-weight: 750; text-align: left; overflow-wrap: anywhere; }
	.link:hover { text-decoration: underline; text-underline-offset: 3px; }
	article { display: grid; gap: 10px; padding: 14px 14px 12px; }
	header { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; line-height: 1.35; }
	.g { flex: none; min-width: 42px; padding: 5px 8px; border-radius: 10px; background: var(--panel-2); font-weight: 800; text-align: center; }
	.tags { display: flex; flex-wrap: wrap; gap: 6px; }
	.tags span { display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; border-radius: 9px; background: var(--panel-2); font-size: 13px; font-weight: 700; }
	.tags .hot { background: var(--key); color: var(--dark); }
	footer { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-height: 36px; }
	.chip { display: inline-flex; align-items: center; gap: 4px; min-height: 34px; padding: 0 11px; border: 2px solid transparent; border-radius: 999px; background: var(--panel-2); color: inherit; font-size: 15px; font-weight: 700; }
	.chip.mine { border-color: var(--key); }
	.chip.add { gap: 2px; color: var(--soft); }
	.chip:disabled { cursor: default; }
	.pick { display: flex; gap: 2px; padding: 2px 6px; border-radius: 999px; background: var(--panel-2); animation: pop 0.16s ease-out; }
	.pick button { width: 42px; height: 38px; border: 0; background: none; font-size: 23px; line-height: 1; transition: transform 0.1s; }
	.pick button:hover { transform: scale(1.25); }
	.when { margin-left: auto; }
	.btn.plain { --c: var(--quiet); }
	@keyframes pop { from { transform: scale(0.7); opacity: 0; } }
</style>
