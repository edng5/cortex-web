<!-- Your page: level, streak, a month of grades, your strengths, badges, block looks and settings. -->
<script lang="ts">
	import { onMount } from 'svelte';
	import Calendar from './Calendar.svelte';
	import Icon from './Icon.svelte';
	import Radar from './Radar.svelte';
	import Stack from './Stack.svelte';
	import { ApiError, type Settings, get, post } from './api';
	import { BADGES, FAMILY_IDS, type Family, type RoundId, SKINS, type Today, info } from './types';

	let { t, settings, sfx, onsettings, onskin, onbench, onquit }: { t: Today; settings: Settings; sfx: (n: string) => void; onsettings: (s: Partial<Settings>) => void; onskin: () => Promise<void>; /** Members: to the page where any round can be tried. */ onbench?: () => void; onquit: () => void } = $props();
	interface Profile { families: Partial<Record<Family, { avg: number; n: number }>>; kinds: { id: RoundId; avg: number; n: number }[]; days: { day: string; total: number; grade: string }[]; badges: { badge: string; day: string }[]; bestTotal: number; day: string; /** The day a Fresh Start wiped the graph, if one has. */ fresh: string | null }
	let p = $state<Profile | null>(null);
	let problem = $state('');
	onMount(async () => {
		try {
			p = await get<Profile>('profile');
		} catch (err) {
			problem = err instanceof ApiError ? err.message : 'Couldn’t load your page.';
		}
	});
	const demo = [{ i: 0, base: 100 }, { i: 1, base: 60 }, { i: 2, base: 85 }] as never;
	const DEMO = [{ family: 'knowledge' }, { family: 'logic' }, { family: 'words' }, { family: 'eye' }, { family: 'sound' }, { family: 'speed' }] as { family: Family }[];
	async function wear(id: string, level: number) {
		if (level > t.me.level) return;
		sfx('tap');
		t.me.skin = id;
		await post('skin', { id }).catch(() => {});
		await onskin();
	}
	/** Kept on the server, not in this browser: it's about what others can see. */
	async function hide(on: boolean) {
		t.me.private = on;
		await post('private', { on }).catch(() => (t.me.private = !on));
	}
	async function show(on: boolean) {
		t.me.anon = !on;
		await post('anon', { on: !on }).catch(() => (t.me.anon = on));
	}
	// Members can start over: everything but their cards and friends.
	let over = $state<'' | 'ask' | 'busy' | 'done'>('');
	let trouble = $state('');
	async function restart() {
		over = 'busy';
		trouble = '';
		try {
			await post('restart', {});
			await onskin();
			p = await get<Profile>('profile');
			over = 'done';
			sfx('flip4');
		} catch (err) {
			trouble = err instanceof ApiError ? err.message : 'Something went wrong. Try again.';
			over = 'ask';
		}
	}
	const won = $derived(new Set(p?.badges.map((b) => b.badge)));
</script>

<div class="scroll">
	<div class="column">
		<section class="top3">
			<div style="--c: #ff9d3c"><Icon name="flame" size={24} /><b class="num">{t.me.streak}</b><span>day streak</span></div>
			<div style="--c: var(--sound)"><Icon name="chart" size={24} /><b class="num">{t.me.level}</b><span>level</span></div>
			<div style="--c: var(--words)"><Icon name="trophy" size={24} /><b class="num">{p?.bestTotal ?? 0}</b><span>best day</span></div>
		</section>
		<p class="soft small center">{t.me.need - t.me.into} XP to level {t.me.level + 1} · longest streak {t.me.best}{t.me.aStreak > 1 ? ` · ${t.me.aStreak} days at A− or better` : ''}{t.me.shields ? ` · ${t.me.shields} shield${t.me.shields > 1 ? 's' : ''} ready` : ''}</p>
		{#if problem}<p class="panel">{problem}</p>{/if}
		{#if p}
			<section class="panel">
				<Calendar days={p.days} today={p.day} />
			</section>
			<section class="panel">
				<h3>Your strengths</h3>
				{#if Object.keys(p.families).length}
					<Radar families={p.families} />
					{#if p.kinds.length > 3}<p class="small">Best at <b>{info(p.kinds[0].id).name}</b>, with {p.kinds[0].avg} on average. Work on <b>{info(p.kinds[p.kinds.length - 1].id).name}</b>.</p>{/if}
				{:else}<p class="soft">{p.fresh ? 'Wiped clean. ' : ''}Play a round from each family and your shape fills in.</p>{/if}
			</section>
			<section class="panel">
				<h3>Blocks</h3>
				<div class="skins">
					{#each SKINS as s (s.id)}
						<button class:on={t.me.skin === s.id} class:locked={s.level > t.me.level} onclick={() => wear(s.id, s.level)} aria-pressed={t.me.skin === s.id}>
							<Stack lineup={DEMO.slice(0, 3)} results={demo} skin={s.id} width={84} />
							<span class="small">{#if s.level > t.me.level}<Icon name="lock" size={14} /> Level {s.level}{:else}{s.name}{/if}</span>
						</button>
					{/each}
				</div>
			</section>
			<section class="panel">
				<h3>Badges ({won.size} of {Object.keys(BADGES).length})</h3>
				<div class="badges">{#each Object.entries(BADGES) as [id, b], i (id)}<div class:won={won.has(id)} style="--c: var(--{FAMILY_IDS[i % 6]})"><b>{b.name}</b><span class="small">{b.text}</span></div>{/each}</div>
			</section>
		{/if}
		{#if t.me.vip}
			<section class="panel set">
				<h3>VIP</h3>
				{#if over === 'done'}<p role="status">You’re back at the start, and today’s stack is ready to play.</p>
				{:else if over}
					<p><b>Start over from nothing?</b></p>
					<p class="soft small">Your level, streak, badges, history, strengths graph, league and leaderboard scores all go back to zero, and you can play today’s stack again. Your cards and friends stay. You can’t undo this.</p>
					{#if trouble}<p class="small" role="alert">{trouble}</p>{/if}
					<div class="pair">
						<button class="btn" onclick={restart} disabled={over === 'busy'}>{over === 'busy' ? 'Wiping…' : 'Yes, start over'}</button>
						<button class="btn plain" onclick={() => ((over = ''), sfx('tap'))} disabled={over === 'busy'}>Keep it all</button>
					</div>
				{:else}
					<p class="soft small">As a member, you can wipe your stats and progress and begin again.</p>
					<button class="btn plain" onclick={() => ((over = 'ask'), sfx('tap'))}>Start over</button>
				{/if}
			</section>
		{/if}
		<section class="panel set">
			<h3>Settings</h3>
			<label><input type="checkbox" checked={settings.light} onchange={(e) => onsettings({ light: e.currentTarget.checked })} /> Light background</label>
			<label><input type="checkbox" checked={settings.calm} onchange={(e) => onsettings({ calm: e.currentTarget.checked })} /> Less movement</label>
			{#if t.me.signedIn}
				<label><input type="checkbox" checked={!t.me.anon} onchange={(e) => void show(e.currentTarget.checked)} /> Show my username to other players</label>
				<p class="soft small under">{t.me.anon ? 'You’re “Anonymous” on every Brainstack leaderboard. Your friends still see your name.' : 'Turn this off to be “Anonymous” on the leaderboards.'}</p>
			{/if}
			{#if t.me.signedIn}<label><input type="checkbox" checked={t.me.private} onchange={(e) => void hide(e.currentTarget.checked)} /> Only friends can see my stats</label>{/if}
			<p class="soft small">Animal silhouettes from PhyloPic (public domain). Objects from game-icons.net (CC BY 3.0). History from Wikipedia (CC BY-SA). Map from Natural Earth. Photos are credited as they appear.</p>
			{#if onbench}<button class="btn plain" onclick={onbench}>Try any puzzle</button>{/if}
			<button class="btn plain" onclick={onquit}>Leave Brainstack</button>
		</section>
	</div>
</div>

<style>
	.top3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
	.top3 div { display: grid; justify-items: center; gap: 2px; padding: 14px 6px 12px; border-radius: 20px; background: var(--panel); font-size: 14px; font-weight: 600; }
	.top3 :global(svg), .top3 b { color: var(--c); }
	:global(.bs.light) .top3 b { color: inherit; }
	.top3 b { font-size: 30px; line-height: 1.1; }
	.center { text-align: center; }
	.pair { display: flex; gap: 10px; }
	.pair .btn { flex: 1; padding: 0 10px 4px; white-space: nowrap; }
	.skins { display: grid; grid-template-columns: repeat(auto-fill, minmax(98px, 1fr)); gap: 8px; }
	.skins button { display: grid; justify-items: center; gap: 8px; padding: 12px 6px 8px; border: 3px solid transparent; border-radius: 16px; background: var(--panel-2); }
	.skins .on { border-color: var(--knowledge); }
	.skins .locked { opacity: 0.7; cursor: default; }
	.skins span { display: inline-flex; align-items: center; gap: 4px; }
	.skins :global(.row:has(.empty)) { display: none; }
	.badges { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 8px; }
	.badges div { display: grid; gap: 2px; align-content: start; padding: 10px 12px; border-radius: 14px; background: var(--panel-2); color: var(--soft); }
	.badges .won { background: var(--c); color: var(--dark); }
	.set { display: grid; gap: 12px; }
	.set h3 { margin: 0; }
	.under { margin: -8px 0 0 30px; }
	label { display: flex; align-items: center; gap: 10px; }
	label input { width: 20px; height: 20px; accent-color: var(--knowledge); }
</style>
