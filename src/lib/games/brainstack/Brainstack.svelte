<!--
  Brainstack: six short puzzles a day, the same for everyone in the world. Each one you finish adds
  a block to your stack; you're graded on the day's curve. This file holds the screens together:
  home, playing, results, the weekly pack, boards and your page.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import type { GameUiProps } from '$lib/games/registry';
	import { gameAudio } from '$lib/games/audio.svelte';
	import { ApiError, type Settings, buzz, get, loadSettings, saveSettings } from './api';
	import { type FinishInfo, type RoundId, type RoundResult, type Today, info } from './types';
	import Home from './Home.svelte';
	import Play from './Play.svelte';
	import Done from './Done.svelte';
	import Feed from './Feed.svelte';
	import Pack from './Pack.svelte';
	import Person from './Person.svelte';
	import Boards from './Boards.svelte';
	import Me from './Me.svelte';
	import Bench from './Bench.svelte';
	import Icon from './Icon.svelte';
	import Logo from './Logo.svelte';
	import { dev } from '$app/environment';

	let { active, onquit, loggedIn }: GameUiProps = $props();

	type Screen = 'home' | 'play' | 'done' | 'pack' | 'boards' | 'feed' | 'me' | 'bench' | 'practice';
	let screen = $state<Screen>('home');
	let t = $state<Today | null>(null);
	let problem = $state('');
	let finish = $state<FinishInfo | null>(null);
	let settings = $state<Settings>({ light: false, calm: false, seen: [] });
	/** Server time minus this device's, so countdowns are right whatever its clock says. */
	let skew = $state(0);
	let benchRound = $state<{ id: RoundId; seed: string; /** From the practice page: always the same puzzle. */ fixed?: boolean } | null>(null);
	/** Goes up when a practice puzzle is played again. */
	let goes = $state(0);
	const pageOf = () => (benchRound?.fixed ? 'practice' : 'bench');

	// On a computer it's laid out as on a phone, then scaled to the window, so both show the same.
	// (A phone is its own size already.)
	const PHONE = 776;
	let tall = $state(0);
	let touch = $state(true);
	const scale = $derived(touch || !tall ? 1 : Math.max(0.6, Math.min(1.25, tall / PHONE)));

	const sfx = (name: string) => gameAudio.play('brainstack', name);
	async function refresh() {
		try {
			t = await get<Today>('today');
			skew = t.now - Date.now();
			problem = '';
		} catch (err) {
			problem = err instanceof ApiError ? err.message : 'Something went wrong. Try again.';
		}
	}
	onMount(() => {
		touch = matchMedia('(pointer: coarse)').matches;
		settings = loadSettings();
		void refresh();
	});
	// Signed in (or out) while it's open: whose stack it is has changed.
	let was: boolean | undefined;
	$effect(() => {
		if (was !== undefined && was !== loggedIn) void refresh();
		was = loggedIn;
	});
	// Back after a while, or past the reset: today's may have changed.
	$effect(() => {
		if (active && t && Date.now() + skew > t.resetsAt && screen !== 'play') void refresh();
	});
	const keep = (s: Partial<Settings>) => {
		settings = { ...settings, ...s };
		saveSettings(settings);
	};
	/** Which pack is being opened. */
	let pack = $state<'weekly' | 'welcome'>('weekly');
	const toPack = (which: 'weekly' | 'welcome') => {
		pack = which;
		go('pack');
	};
	function go(s: Screen) {
		sfx('tap');
		screen = s;
	}
	/** The player whose card is open. */
	let person = $state<string | null>(null);
	const show = (id: string) => {
		sfx('flip1');
		person = id;
	};
	/** The round on screen. It only moves on when the player does, so each result stays up to be read. */
	let playing = $state(0);
	/** The next round to play (5 at most), or −1 when the stack is finished. */
	const next = $derived(!t || t.finished ? -1 : (t.openRound ?? t.results.length));

	/** The theme plays everywhere but in a round (and the screen before one that has to be heard). */
	let between = $state(true);
	$effect(() => {
		if (active) gameAudio.music(screen !== 'play' || between ? 'brainstack-menu' : null);
	});

	function roundDone(r: RoundResult, coming?: RoundId, f?: FinishInfo) {
		if (!t) return;
		t.results = [...t.results.filter((x) => x.i !== r.i), r].sort((a, b) => a.i - b.i);
		t.lineup[r.i] = { family: info(r.id).family, id: r.id };
		if (coming) t.lineup[r.i + 1] = { family: info(coming).family, id: coming };
		t.openRound = null;
		if (r.card) t.cardUsed = true;
		if (f) {
			finish = f;
			t.finished = true;
			t.standing = f.standing;
		}
	}
	async function afterRound() {
		if (!t) return;
		if (t.finished) {
			await refresh();
			screen = 'done';
			sfx('streak');
			buzz([20, 60, 20, 60, 40]);
		} else playing = next;
	}
	function play() {
		benchRound = null;
		playing = Math.max(0, next);
		go(t!.finished ? 'done' : 'play');
	}
	async function leavePlay() {
		await refresh();
		screen = 'home';
	}
</script>

<div class="space" bind:clientHeight={tall}></div>
<div class="bs" class:light={settings.light} class:calm={settings.calm} style:zoom={scale}>
	{#if screen !== 'play' && screen !== 'bench' && screen !== 'practice'}
		<nav class="top">
			{#if screen === 'home'}
				<Logo size={30} />
			{:else}
				<button class="round-btn" onclick={() => go('home')} aria-label="Back to today"><Icon name="back" /></button>
				<Logo word={false} size={28} />
			{/if}
			<span class="gap"></span>
			{#if t}
				<button class="round-btn" class:on={screen === 'boards'} onclick={() => go('boards')} aria-label="Leaderboards"><Icon name="trophy" /></button>
				<button class="round-btn bell" class:on={screen === 'feed'} onclick={() => go('feed')} aria-label="Friends and news{t.me.news ? `, ${t.me.news} new` : ''}"><Icon name="bell" />{#if t.me.news}<i class="num">{t.me.news > 9 ? '9+' : t.me.news}</i>{/if}</button>
				<button class="round-btn" class:on={screen === 'me'} onclick={() => go('me')} aria-label="Your page"><Icon name="person" /></button>
			{/if}
		</nav>
	{/if}

	{#if problem && !t}
		<div class="middle">
			<p>{problem}</p>
			<button class="btn" onclick={refresh}>Try again</button>
		</div>
	{:else if !t}
		<div class="middle"><div class="pulse"><Logo word={false} size={64} /></div></div>
	{:else if screen === 'home'}
		<Home {t} {skew} {next} {sfx} onplay={play} onpractice={() => go('practice')} onpack={toPack} onboards={() => go('boards')} onreset={refresh} onbench={dev ? () => go('bench') : undefined} />
	{:else if screen === 'play'}
		{#key `${benchRound?.id}${benchRound?.seed}${goes}|${playing}${t.day}`}
			<Play {t} i={benchRound ? 0 : playing} bench={benchRound} {active} {settings} {sfx} ondone={roundDone} onnext={benchRound ? () => (screen = pageOf()) : afterRound} onagain={() => goes++} onleave={benchRound ? () => (screen = pageOf()) : leavePlay} onmusic={(on) => (between = on)} onseen={(id) => keep({ seen: [...new Set([...settings.seen, id])] })} />
		{/key}
	{:else if screen === 'done'}
		<Done {t} {finish} {skew} {sfx} onpack={toPack} onboards={() => go('boards')} onhome={() => ((finish = null), go('home'))} />
	{:else if screen === 'pack'}
		{#key pack}<Pack {t} which={pack} {skew} {sfx} onopened={refresh} onhome={() => go('home')} onweekly={() => toPack('weekly')} />{/key}
	{:else if screen === 'boards'}
		<Boards {t} {sfx} onperson={show} />
	{:else if screen === 'feed'}
		<Feed {t} {sfx} onperson={show} onseen={() => (t!.me.news = 0)} onboards={() => go('boards')} />
	{:else if screen === 'me'}
		<Me {t} {settings} {sfx} onsettings={keep} onskin={refresh} onbench={t.me.vip ? () => go('bench') : undefined} {onquit} />
	{:else if screen === 'practice'}
		<Bench fixed {dev} finished={t.finished} onpick={(id, seed) => ((benchRound = { id, seed, fixed: true }), (screen = 'play'))} onhome={() => ((benchRound = null), go('home'))} />
	{:else if screen === 'bench'}
		<Bench {dev} finished={t.finished} onpick={(id, seed) => ((benchRound = { id, seed }), (screen = 'play'))} onhome={() => ((benchRound = null), go(dev ? 'home' : 'me'))} />
	{/if}
	{#if person && t}{#key person}<Person id={person} {t} {sfx} onclose={() => (person = null)} onme={() => ((person = null), go('me'))} />{/key}{/if}
</div>

<style>
	.space {
		position: absolute;
		inset: 0;
	}
	.bs {
		--bg: #111214;
		--panel: #1d1f24;
		--panel-2: #2d3038;
		--ink: #f5f6f8;
		--soft: #a9adb8;
		--quiet: #50545f;
		--line: rgba(255, 255, 255, 0.12);
		--line-strong: rgba(255, 255, 255, 0.32);
		--dark: #15161a;
		--knowledge: #ffbe2e;
		--logic: #45a3ff;
		--words: #ff7dc0;
		--eye: #b98aff;
		--speed: #ff6f5e;
		--sound: #37d688;
		--key: var(--knowledge);
		--good: #37d688;
		--bad: #ff6f5e;
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		background: var(--bg);
		color: var(--ink);
		font-family: Inter, 'SF Pro Rounded', system-ui, -apple-system, 'Segoe UI', sans-serif;
		font-size: 16px;
		line-height: 1.4;
		text-align: left;
		container-type: size;
		overflow: hidden;
		color-scheme: dark;
		-webkit-tap-highlight-color: transparent;
	}
	.bs.light {
		--bg: #f0f1f3;
		--panel: #ffffff;
		--panel-2: #e2e4e9;
		--ink: #15161a;
		--soft: #5a5e69;
		--quiet: #b7bbc5;
		--line: rgba(21, 22, 26, 0.12);
		--line-strong: rgba(21, 22, 26, 0.3);
		color-scheme: light;
	}
	.top {
		flex: none;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 14px 18px 10px;
	}
	.gap {
		flex: 1;
	}
	.middle {
		flex: 1;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 16px;
		padding: 24px;
		text-align: center;
	}
	.pulse {
		animation: pulse 1.4s ease-in-out infinite;
	}
	@keyframes pulse {
		50% { transform: translateY(-6px); }
	}

	/* Shared by every screen (they carry no weight, so any screen can override them). */
	:global(:where(.bs p)) {
		margin: 0;
	}
	:global(:where(.bs button)) {
		font: inherit;
		color: inherit;
		cursor: pointer;
	}
	:global(:where(.bs button:focus-visible)),
	:global(:where(.bs input:focus-visible)) {
		outline: 3px solid var(--logic);
		outline-offset: 2px;
	}
	.bell {
		position: relative;
	}
	.bell i {
		position: absolute;
		top: -5px;
		right: -5px;
		display: grid;
		place-items: center;
		min-width: 21px;
		height: 21px;
		padding: 0 5px;
		border-radius: 999px;
		background: var(--bad);
		color: var(--dark);
		font-size: 12px;
		font-style: normal;
		font-weight: 800;
	}
	:global(:where(.bs .round-btn)) {
		flex: none;
		display: grid;
		place-items: center;
		width: 42px;
		height: 42px;
		border-radius: 14px;
		border: 0;
		background: var(--panel);
		color: var(--soft);
	}
	:global(:where(.bs .round-btn:hover)),
	:global(:where(.bs .round-btn.on)) {
		background: var(--panel-2);
		color: var(--ink);
	}
	/* Buttons look like the blocks: a lip below, pressed flat when tapped. One scheme everywhere:
	   the colour in play (amber, or the round's own) for the one thing to do next; grey for the
	   rest (.plain); flat and quiet until there's something to lock in (.idle). */
	:global(:where(.bs .btn)) {
		--c: var(--key);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		min-height: 52px;
		padding: 0 24px 4px;
		border: 0;
		border-radius: 16px;
		background: var(--c);
		box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.18);
		color: var(--dark);
		font-size: 17px;
		font-weight: 700;
		transition: transform 0.08s ease, box-shadow 0.08s ease, filter 0.15s ease;
	}
	:global(:where(.bs .btn:hover)) {
		filter: brightness(1.06);
	}
	:global(:where(.bs .btn:active)) {
		transform: translateY(2px);
		box-shadow: inset 0 -2px 0 rgba(0, 0, 0, 0.18);
	}
	:global(:where(.bs .btn.wide)) {
		width: 100%;
	}
	:global(:where(.bs .btn.plain)) {
		--c: var(--panel-2);
		color: var(--ink);
	}
	:global(:where(.bs .btn.idle)) {
		--c: var(--panel);
		color: var(--soft);
		box-shadow: none;
	}
	:global(:where(.bs .scroll)) {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		padding: 4px 18px 24px;
		scrollbar-width: thin;
		scrollbar-color: var(--quiet) transparent;
	}
	:global(:where(.bs .column)) {
		width: min(100%, 480px);
		margin: 0 auto;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	:global(:where(.bs .panel)) {
		padding: 16px;
		border-radius: 20px;
		background: var(--panel);
	}
	:global(:where(.bs.light .panel)) {
		box-shadow: 0 1px 2px rgba(21, 22, 26, 0.08);
	}
	:global(:where(.bs h2)) {
		margin: 0;
		font-size: 22px;
		line-height: 1.2;
		letter-spacing: -0.01em;
	}
	:global(:where(.bs h3)) {
		margin: 0 0 10px;
		font-size: 15px;
		font-weight: 650;
	}
	:global(:where(.bs .soft)) {
		color: var(--soft);
	}
	:global(:where(.bs .small)) {
		font-size: 14px;
	}
	:global(:where(.bs .num)) {
		font-variant-numeric: tabular-nums;
	}
	:global(:where(.bs .field)) {
		width: 100%;
		min-width: 0;
		height: 54px;
		padding: 0 16px;
		border: 2px solid var(--line-strong);
		border-radius: 16px;
		background: var(--panel-2);
		color: var(--ink);
		font: 600 18px/1 inherit;
		font-family: inherit;
	}
	:global(:where(.bs .field:focus)) {
		outline: none;
		border-color: var(--key);
	}
	:global(:where(.bs .field::placeholder)) {
		color: var(--soft);
		font-weight: 500;
	}
	.bs.calm :global(*) {
		animation-duration: 0.01ms !important;
		transition-duration: 0.01ms !important;
	}
	@media (prefers-reduced-motion: reduce) {
		.bs :global(*) {
			animation-duration: 0.01ms !important;
			transition-duration: 0.01ms !important;
		}
	}
	@container (max-height: 620px) {
		.top {
			padding: 8px 14px 6px;
		}
	}
</style>
