<!--
  One round: its name for a moment, then the puzzle with only a clock and your cards around it,
  then how you did. The server keeps the time and marks the answer.
-->
<script lang="ts">
	import { onMount, type Component } from 'svelte';
	import Icon from './Icon.svelte';
	import Stack from './Stack.svelte';
	import Celebrate from './Celebrate.svelte';
	import Hand from './Hand.svelte';
	import { gameAudio } from '$lib/games/audio.svelte';
	import { playNotes } from './listen';
	import Report from './Report.svelte';
	import { ApiError, type Settings, buzz, post } from './api';
	import { CAPSTONE_WORTH, CARDS, FAMILIES, PER_DAY, PRACTICE_RULES, type Card, type FinishInfo, type RoundId, type RoundResult, type StartedRound, type Today, type Ui, info, needsSound, tierFor } from './types';
	import type { RoundProps } from './rounds/round';
	import Text from './rounds/Text.svelte';
	import Numbers from './rounds/Numbers.svelte';
	import Order from './rounds/Order.svelte';
	import Series from './rounds/Series.svelte';
	import Sudoku from './rounds/Sudoku.svelte';
	import Nonogram from './rounds/Nonogram.svelte';
	import Who from './rounds/Who.svelte';
	import Lights from './rounds/Lights.svelte';
	import Slide from './rounds/Slide.svelte';
	import Gems from './rounds/Gems.svelte';
	import Chess from './rounds/Chess.svelte';
	import Knight from './rounds/Knight.svelte';
	import Target from './rounds/Target.svelte';
	import Signs from './rounds/Signs.svelte';
	import Biggest from './rounds/Biggest.svelte';
	import Sprint from './rounds/Sprint.svelte';
	import Coins from './rounds/Coins.svelte';
	import Guess from './rounds/Guess.svelte';
	import Letters from './rounds/Letters.svelte';
	import Ladder from './rounds/Ladder.svelte';
	import LetterGrid from './rounds/LetterGrid.svelte';
	import Flash from './rounds/Flash.svelte';
	import Spot from './rounds/Spot.svelte';
	import Choice from './rounds/Choice.svelte';
	import Cubes from './rounds/Cubes.svelte';
	import Pin from './rounds/Pin.svelte';
	import Compass from './rounds/Compass.svelte';
	import Border from './rounds/Border.svelte';
	import Clash from './rounds/Clash.svelte';
	import Algebra from './rounds/Algebra.svelte';
	import Gates from './rounds/Gates.svelte';
	import Hanoi from './rounds/Hanoi.svelte';
	import Route from './rounds/Route.svelte';
	import Draw from './rounds/Draw.svelte';
	import Tiles from './rounds/Tiles.svelte';
	import Reflex from './rounds/Reflex.svelte';
	import Snip from './rounds/Snip.svelte';
	import Maze from './rounds/Maze.svelte';
	import Steady from './rounds/Steady.svelte';
	import CountUp from './rounds/CountUp.svelte';
	import Echo from './rounds/Echo.svelte';
	import TapBack from './rounds/TapBack.svelte';
	import TuneUp from './rounds/TuneUp.svelte';
	import Piano from './rounds/Piano.svelte';
	import Captcha from './rounds/Captcha.svelte';
	import Pantry from './rounds/Pantry.svelte';
	import GatesHow from './rounds/GatesHow.svelte';

	const UIS: Record<Ui, Component<RoundProps>> = {
		text: Text, silhouette: Text, numbers: Numbers, years: Numbers, order: Order, series: Series, sudoku: Sudoku, nonogram: Nonogram, who: Who, lights: Lights, slide: Slide, gems: Gems, chess: Chess, knight: Knight, queens: Knight, target: Target, signs: Signs, biggest: Biggest, sprint: Sprint, coins: Coins, letters: Letters, guess: Guess, ladder: Ladder, lettergrid: LetterGrid, flash: Flash, spot: Spot, choice: Choice, cubes: Cubes, pin: Pin, compass: Compass, border: Border, clash: Clash, algebra: Algebra, gates: Gates, hanoi: Hanoi, route: Route, draw: Draw, tiles: Tiles, reflex: Reflex, snip: Snip, maze: Maze, steady: Steady, countup: CountUp, echo: Echo, tapback: TapBack, tuneup: TuneUp, piano: Piano, captcha: Captcha, pantry: Pantry
	};
	/** Rounds of questions, where there could be a mistake to report. */
	const ASKED = new Set<RoundId>(['lab', 'myths', 'creatures', 'anatomy', 'health', 'cooking', 'popquiz', 'facts', 'closest', 'crowdmind', 'rarepick', 'chartyear', 'whosang', 'emojihits', 'flicks', 'whoseworld', 'fillin', 'oddword', 'translate', 'riddle', 'linker', 'news', 'sortit', 'sorting', 'onthisday']);
	/** These finish by themselves, so there's nothing to lock in. */
	const SELF = new Set<Ui>(['tiles', 'reflex', 'snip', 'maze', 'steady', 'countup', 'echo', 'tapback']);

	let { t, i, bench = null, active, settings, sfx, ondone, onnext, onagain, onleave, onseen, onmusic }: {
		t: Today; i: number; bench?: { id: RoundId; seed: string; /** Practice: the one puzzle that's always the same. */ fixed?: boolean } | null; /** Practice: the same one once more. */ onagain?: () => void; active: boolean; settings: Settings; sfx: (n: string) => void;
		ondone: (r: RoundResult, next?: RoundId, f?: FinishInfo) => void; onnext: () => void; /** Whether the theme may play just now. */ onmusic: (on: boolean) => void; onleave: () => void; onseen: (id: RoundId) => void;
	} = $props();

	let round = $state<StartedRound | null>(null);
	let phase = $state<'ready' | 'loading' | 'intro' | 'live' | 'sending' | 'retry' | 'result'>('ready');
	let result = $state<RoundResult | null>(null);
	let retry = $state<{ base: number; you: string } | null>(null);
	let problem = $state('');
	let now = $state(Date.now());
	let skew = 0;
	let value: unknown = undefined;
	let ready = $state<boolean | 'part'>(false);
	/** "Finish early" was tapped once: the next tap means it. */
	let sure = $state(false);
	let sureTimer: ReturnType<typeof setTimeout> | undefined;
	/** What the big button does instead, if the round has asked. */
	let action = $state.raw<{ label: string; run: () => void } | null>(null);
	function lockIn() {
		if (action) return action.run();
		if (ready === true || (ready && sure)) return void submit();
		if (!ready) return;
		sure = true;
		sfx('tap');
		clearTimeout(sureTimer);
		sureTimer = setTimeout(() => (sure = false), 2500);
	}
	/** A card picked before starting: it's played as soon as the round begins. */
	let chosen = $state<Card | null>(null);
	let toast = $state('');
	let counted = $state(0);
	/** Goes up when a round begins again (Second Chance), so it starts clean. */
	let go = $state(0);

	const id = $derived(round?.id ?? bench?.id ?? t.lineup[i]?.id ?? null);
	const meta = $derived(id ? info(id) : null);
	const practice = $derived(!!bench?.fixed);
	const rule = $derived(id ? ((practice && PRACTICE_RULES[id]) || info(id).rule) : '');
	/** Where a round that isn't in the stack is played. */
	const apart = $derived(practice ? 'practice' : 'bench');
	const cap = $derived(!bench && i === PER_DAY - 1);
	const leftMs = $derived(round ? Math.max(0, round.endsAt - now - skew) : 0);
	const left = $derived(round ? Math.min(1, leftMs / (round.seconds * 1000)) : 1);
	const Round = $derived(meta ? UIS[meta.ui] : null);

	const fail = (err: unknown) => (problem = err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
	function took(r: StartedRound) {
		round = r;
		skew = r.now - Date.now();
		now = Date.now();
	}
	/** Coming up: a round that has to be heard. */
	const loud = $derived(needsSound(id) && !round);
	/** Start the clock. `quiet`: swap a round that has to be heard for one that doesn't. */
	async function begin(quiet = false) {
		problem = '';
		phase = 'loading';
		try {
			const r = bench ? await post<StartedRound>(apart, bench) : await post<StartedRound | { again: RoundResult }>('start', { i, day: t.day, quiet });
			if ('again' in r) {
				ondone(r.again);
				result = r.again;
				return onnext();
			}
			took(r);
			if (r.retry?.waiting) {
				retry = { base: r.retry.base, you: '' };
				phase = 'retry';
				return;
			}
			phase = r.endsAt - r.now > r.seconds * 1000 + 200 ? 'intro' : 'live';
			if (chosen) {
				const c = chosen;
				chosen = null;
				await play(c);
			}
		} catch (err) {
			fail(err);
		}
	}
	$effect(() => onmusic(phase === 'ready' && !loud));
	onMount(() => {
		// Already under way (the page was reloaded, say): its clock is running, so straight back in.
		if (!bench && t.openRound === i) void begin();
		const h = setInterval(() => {
			now = Date.now();
			if (!round) return;
			if (phase === 'intro' && round.endsAt - now - skew <= round.seconds * 1000) {
				phase = 'live';
				sfx('go');
				onseen(round.id);
			}
			if (phase === 'intro' && count !== beeped) {
				beeped = count;
				sfx('tick');
			}
			if (phase === 'live') {
				const s = Math.ceil(leftMs / 1000);
				if (s <= 5 && s > 0 && s !== ticked) {
					ticked = s;
					sfx('tick');
				}
				if (leftMs <= 0) void submit();
			}
		}, 100);
		return () => clearInterval(h);
	});
	let ticked = 0, beeped = 0;
	/** Three, two, one. */
	const count = $derived(round ? Math.max(1, Math.min(3, Math.ceil((round.endsAt - now - skew - round.seconds * 1000) / 620))) : 3);

	/** A misspelt answer, as the server thinks it was meant: "Did you mean…?" */
	let maybe = $state<string[]>([]);
	async function submit(v?: unknown, keep = false, sure = false) {
		if (phase !== 'live' && !(keep && phase === 'retry')) return;
		if (v !== undefined) value = v;
		// The clock ran out on the question: what was meant is what counts.
		if (maybe.length && !sure) value = maybe[0];
		maybe = [];
		const frac = left;
		phase = 'sending';
		sfx('lock');
		for (let tries = 0; ; tries++) {
			try {
				if (bench) {
					const got = await post<{ result: RoundResult } | { near: string[] }>(apart, { ...bench, value: value ?? null, left: frac, sure });
					if ('near' in got) return ask(got.near);
					const r = got.result;
					return show(round?.card === 'double' ? { ...r, score: r.score * 2, card: 'double' } : r);
				}
				const r = await post<{ result: RoundResult; next?: RoundId; finish?: FinishInfo } | { retry: { base: number; you: string } } | { near: string[] }>('answer', { i, day: t.day, value: value ?? null, keep, sure });
				if ('near' in r) return ask(r.near);
				if ('retry' in r) {
					retry = r.retry;
					phase = 'retry';
					return;
				}
				ondone(r.result, r.next, r.finish);
				return show(r.result);
			} catch (err) {
				// A dropped connection: the answer is worth another go.
				if (tries < 2 && err instanceof ApiError && err.message.startsWith('Can’t reach')) {
					await new Promise((ok) => setTimeout(ok, 700));
					continue;
				}
				fail(err);
				return;
			}
		}
	}
	/** Back to the round, with the question over it. */
	function ask(near: string[]) {
		maybe = near;
		phase = 'live';
		sfx('tick2');
	}
	/** How big a celebration it earned. */
	let party = $state<0 | 1 | 2 | 3 | 4>(0);
	let panel = $state(0);
	/** Good rounds in a row today, this one included. */
	const run = $derived.by(() => {
		let n = 0;
		for (let k = i; k >= 0 && (t.results.find((x) => x.i === k)?.base ?? 0) >= 80; k--) n++;
		return bench ? 0 : n;
	});
	function show(r: RoundResult) {
		result = r;
		phase = 'result';
		party = r.base >= 100 ? 4 : r.base >= 95 ? 3 : r.base >= 88 ? 2 : r.base >= 80 ? 1 : 0;
		sfx(party ? `cheer${party}` : r.base >= 60 ? 'good' : r.base > 0 ? 'ok' : 'miss');
		buzz(party > 2 ? [15, 40, 30, 40, 60] : party ? [15, 40, 30] : 12);
		const t0 = performance.now(), dur = settings.calm ? 1 : 700;
		const step = (n: number) => {
			const k = Math.min(1, (n - t0) / dur);
			counted = Math.round(r.score * (1 - (1 - k) ** 3));
			if (k < 1) requestAnimationFrame(step);
		};
		requestAnimationFrame(step);
	}
	async function tryAgain() {
		try {
			took(await post<StartedRound>('again', { i, day: t.day }));
			retry = null;
			value = undefined;
			ready = false;
			go++;
			phase = 'live';
		} catch (err) {
			fail(err);
		}
	}
	async function play(c: Card) {
		if (bench) return tryCard(c);
		try {
			const r = await post<{ round?: StartedRound; result?: RoundResult; next?: RoundId; finish?: FinishInfo }>('card', { i, day: t.day, card: c.id });
			sfx('card');
			t.cardUsed = true;
			t.me.hand = t.me.hand.filter((x) => x.id !== c.id);
			if (r.result) {
				ondone(r.result, r.next, r.finish);
				return show(r.result);
			}
			took(r.round!);
			say(c.kind === 'hint' ? r.round!.hint! : DID[c.kind]!);
		} catch (err) {
			say(err instanceof ApiError ? err.message : 'That card didn’t work.');
		}
	}
	const DID: Partial<Record<Card['kind'], string>> = { time: '+15 seconds', double: 'This round counts double', second: 'You’ll see your score, then can try again', peek: 'Type an answer and tap Check, up to three times' };
	let played = $state(false);
	/** Cards while trying a round out: the same effects, and nothing is used up. */
	async function tryCard(c: Card) {
		sfx('card');
		played = true;
		if (c.kind === 'pass') return show({ i: 0, id: round!.id, base: 100, speed: 0, score: 100, card: 'pass', you: 'Free Pass', best: '', beat: 99 });
		round!.card = c.kind;
		if (c.kind === 'time') {
			round!.endsAt += 15000;
			round!.seconds += 15;
		}
		if (c.kind === 'hint') round!.hint = (await post<{ hint: string }>(apart, { ...bench, hint: true })).hint;
		say(c.kind === 'hint' ? round!.hint! : DID[c.kind]!);
	}
	let toastTimer: ReturnType<typeof setTimeout> | undefined;
	function say(s: string) {
		toast = s;
		clearTimeout(toastTimer);
		toastTimer = setTimeout(() => (toast = ''), 2600);
	}
	async function check(text: string) {
		try {
			const r = await post<{ ok: boolean; text: string; left: number }>('peek', { i, day: t.day, text });
			round!.peeks = r.left;
			say(r.text);
		} catch (err) {
			say(err instanceof ApiError ? err.message : 'Couldn’t check that.');
		}
	}
	/** One guess. (Trying a round out, nothing is kept on the server, so the earlier ones go along.) */
	async function step(input: string): Promise<unknown> {
		const past = (round!.steps ?? []) as { w: string }[];
		const r = await (bench ? post<{ step: unknown }>(apart, { ...bench, steps: [...past.map((x) => x.w), input] }) : post<{ step: unknown }>('step', { i, day: t.day, value: input }));
		round!.steps = [...past, r.step];
		return r.step;
	}
	const cards = $derived<Card[]>(bench ? (['time', 'double', 'hint', 'pass'] as const).map((kind, k) => ({ id: -1 - k, kind })) : t.me.hand.filter((c) => CARDS[c.kind].when === 'any' || CARDS[c.kind].when === 'before'));
	const canCard = $derived((phase === 'live' || phase === 'ready') && !(bench ? played : t.cardUsed) && cards.length > 0);
	function pickCard(c: Card) {
		if (phase !== 'ready') return void play(c);
		chosen = chosen?.id === c.id ? null : c;
		sfx('card');
	}
	/** A few notes, to check the sound before the clock starts. */
	const testSound = () => playNotes([[60, 0, 220], [64, 230, 220], [67, 460, 220], [72, 690, 500]]);
	function onKey(e: KeyboardEvent) {
		if (!active || e.key !== 'Enter' || e.repeat) return;
		if (maybe.length && phase === 'live') {
			if (e.target instanceof HTMLButtonElement) return;
			e.preventDefault();
			void submit(maybe[0], false, true);
		} else if (phase === 'ready') {
			if (e.target instanceof HTMLButtonElement) return;
			e.preventDefault();
			void begin();
		} else if (phase === 'result') {
			e.preventDefault();
			onnext();
		} else if (phase === 'live' && ready === true && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof HTMLInputElement)) {
			// (Rounds with a text box deal with Enter themselves.)
			e.preventDefault();
			void submit();
		}
	}
	const secs = $derived(Math.ceil(leftMs / 1000));
</script>

<svelte:window onkeydown={onKey} />

<div class="play" class:shake={party === 4 && phase === 'result'} style="--key: var(--{meta?.family ?? 'knowledge'})">
	<div class="head">
		<button class="round-btn" onclick={onleave} aria-label={practice ? 'Back to practice' : 'Back to today'}><Icon name="close" /></button>
		<div class="steps" aria-label="Round {i + 1} of {PER_DAY}">
			{#if bench}<span class="soft small">{practice ? 'Practice' : 'Trying out'}</span>{:else}
				{#each t.lineup as r, k (k)}
					<i class:done={k < i || (k === i && phase === 'result')} class:now={k === i} style="--c: var(--{r.family ?? meta?.family ?? 'quiet'})"></i>
				{/each}
			{/if}
		</div>
		<span class="time num" class:low={phase === 'live' && secs <= 10} aria-label="{secs} seconds left">{phase === 'live' || phase === 'sending' ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : ''}</span>
	</div>
	<div class="clock"><i style="transform: scaleX({phase === 'live' || phase === 'sending' ? left : phase === 'result' ? 0 : 1})" class:low={left < 0.2}></i></div>

	{#if problem}
		<div class="centre">
			<p>{problem}</p>
			<button class="btn" onclick={() => (round ? onleave() : begin())}>{!round ? 'Try again' : practice ? 'Back to practice' : 'Back to today'}</button>
		</div>
	{:else if phase === 'ready' && meta}
		<!-- Nothing starts until Play is pressed, so there's time to read, breathe and turn the sound up. -->
		<div class="centre intro" class:tall={meta.ui === 'gates'}>
			<span class="soft small">{bench ? '' : cap ? 'The last one' : `Round ${i + 1} of ${PER_DAY}`}</span>
			<span class="badge"><Icon name={meta.family} size={44} /></span>
			{#if cap}<span class="capline">Capstone · worth {Math.round(100 * CAPSTONE_WORTH)}</span>{/if}
			<h2>{meta.name}</h2>
			<p class="rule">{rule}</p>
			<p class="soft small">{FAMILIES[meta.family].name} · {meta.seconds} seconds</p>
			{#if meta.ui === 'gates'}<div class="how"><GatesHow /></div>{/if}
			{#if loud}
				<div class="listen" class:off={gameAudio.muted}>
					<Icon name={gameAudio.muted ? 'muted' : 'sound'} size={26} />
					<p>{#if gameAudio.muted}<b>Your sound is off.</b> You need to hear this one.{:else}<b>This one needs sound.</b> Turn it up, or put headphones on.{/if}</p>
					{#if gameAudio.muted}<button class="btn" onclick={() => (gameAudio.toggle(), testSound())}>Turn it on</button>{:else}<button class="btn plain" onclick={testSound}>Test it</button>{/if}
				</div>
			{/if}
		</div>
		<div class="foot start">
			{#if canCard}<Hand {cards} chosen={chosen?.id} onuse={pickCard} {sfx} />{/if}
			<button class="btn lock go" onclick={() => begin()}><Icon name="play" size={22} /> {chosen ? `Play with ${CARDS[chosen.kind].name}` : 'Play'}</button>
		</div>
		{#if loud && !bench}<button class="quiet-round" onclick={() => begin(true)}>Can’t listen right now? Play a quiet round instead</button>{/if}
	{:else if phase === 'loading' || phase === 'ready' || phase === 'intro'}
		<div class="centre intro">
			{#if meta && phase === 'intro'}
				<h2 class="soft-name">{meta.name}</h2>
				{#key count}<b class="count num">{count}</b>{/key}
			{/if}
		</div>
	{:else if Round && round && phase !== 'retry'}
		<div class="name">
			<b>{meta!.name}</b>
			<span class="soft small">{rule}</span>
		</div>
		{#if round.hint && phase !== 'result'}<p class="hint"><Icon name="hint" size={18} /> {round.hint}</p>{/if}
		<div class="body" class:over={phase === 'result'}>
			{#key go}
				<Round puzzle={round.puzzle} id={round.id} {result} live={phase === 'live'} {left} {leftMs} {sfx} set={(v, ok = true) => ((value = v), (ready = ok), (sure = false), (maybe = []))} submit={(v) => void submit(v)} steps={round.steps ?? []} {step} act={(a) => (action = a)} check={round.card === 'peek' && (round.peeks ?? 0) > 0 && phase === 'live' ? { left: round.peeks!, run: check } : null} />
			{/key}
		</div>
		{#if phase === 'result' && result}
			<div class="outcome" bind:clientHeight={panel}>
				{#if run > 1}<p class="streaky">{run} great rounds in a row</p>{/if}
				<div class="marks">
					<div class="points"><b class="num">{counted}</b><span>{tierFor(result.base)}</span></div>
					<div class="lines">
						<p><span class="soft">You</span> {result.you}</p>
						<p><span class="soft">Best</span> {result.best}</p>
						{#if result.note}<p class="soft small">{result.note}</p>{/if}
						<p class="soft small">
							{#if practice}Just practice, so it doesn’t count{:else}{result.top ? 'Nobody has beaten that today' : `Ahead of ${result.beat}% of players`}{/if}{result.speed ? ` · +${result.speed} for speed` : ''}{cap ? ' · Capstone ×1.5' : ''}{result.card === 'double' ? ' · doubled' : ''}
						</p>
					</div>
					{#if !bench}<div class="tower"><Stack lineup={t.lineup} results={t.results} skin={t.me.skin} drop={i} width={92} /></div>{/if}
				</div>
				{#if practice}<button class="btn plain wide again" onclick={onagain}>Play it again</button>{/if}
				<button class="btn wide" onclick={onnext}>{practice ? 'Pick another puzzle' : bench ? 'Done' : cap ? 'See where you finished' : 'Next round'}</button>
				{#if ASKED.has(round.id) && !practice}<Report puzzle={round.puzzle} {i} day={t.day} bench={!!bench} {sfx} />{/if}
			</div>
		{:else if maybe.length}
			<div class="maybe" role="alertdialog" aria-label="Did you mean {maybe.join(' or ')}?">
				<p>Did you mean {#each maybe as m, k (m)}{k ? ' or ' : ''}<b>{m}</b>{/each}?</p>
				<div class="pair">
					{#each maybe as m (m)}<button class="btn" onclick={() => submit(m, false, true)}>{maybe.length > 1 ? m : 'Yes, use that'}</button>{/each}
					<button class="btn plain" onclick={() => submit(undefined, false, true)}>{maybe.length > 1 ? 'Neither' : 'No, keep mine'}</button>
				</div>
			</div>
		{:else}
			<div class="foot">
				{#if round.card}
					<span class="used"><Icon name={round.card} size={18} /> {CARDS[round.card].name}</span>
				{:else if canCard}
					<Hand {cards} onuse={pickCard} {sfx} />
				{/if}
				{#if !SELF.has(meta!.ui) || ready || action || phase === 'sending'}<button class="btn lock" class:idle={!ready && !action} class:plain={ready === 'part' && !sure && !action} onclick={lockIn} aria-disabled={!ready && !action}>{phase === 'sending' ? 'Marking…' : action ? action.label : ready !== 'part' ? 'Lock it in' : sure ? 'Tap again to finish' : 'Finish early'}</button>{/if}
			</div>
		{/if}
	{:else if phase === 'retry' && retry}
		<div class="centre">
			<span class="badge"><Icon name="second" size={38} /></span>
			<h2>That scored {retry.base}</h2>
			<p class="soft">Keep it, or go again with a fresh clock. The better try counts.</p>
			<div class="pair">
				<button class="btn plain" onclick={() => submit(undefined, true)}>Keep {retry.base}</button>
				<button class="btn" onclick={tryAgain}>Try again</button>
			</div>
		</div>
	{/if}

	{#if party && !settings.calm && phase === 'result' && panel}
		<Celebrate tier={party} floor={panel} />
		{#if party > 2}<b class="shout">{tierFor(result!.base)}!</b>{/if}
	{/if}
	{#if toast}<p class="toast" role="status">{toast}</p>{/if}
</div>

<style>
	/* The same black and grey as the rest of the game. The round's family colour marks what matters:
	   its name, the clock, what's picked, and the button to press. */
	.play {
		position: relative;
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}
	.head {
		flex: none;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 12px 16px 10px;
	}
	.steps {
		flex: 1;
		display: flex;
		justify-content: center;
		gap: 5px;
	}
	.steps i {
		width: 30px;
		max-width: 12%;
		flex: 1 1 18px;
		height: 10px;
		border-radius: 4px;
		background: var(--panel-2);
	}
	.steps i.done {
		background: var(--c);
	}
	.steps i.now:not(.done) {
		background: var(--ink);
	}
	.time {
		min-width: 50px;
		text-align: right;
		font-size: 19px;
		font-weight: 700;
	}
	.time.low {
		color: var(--bad);
	}
	.clock {
		flex: none;
		height: 8px;
		margin: 0 16px;
		border-radius: 4px;
		background: var(--panel);
		overflow: hidden;
	}
	.clock i {
		display: block;
		height: 100%;
		border-radius: 4px;
		background: var(--key);
		transform-origin: left;
		transition: transform 0.12s linear;
	}
	.clock i.low {
		background: var(--bad);
	}
	.centre {
		flex: 1;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 12px;
		padding: 24px;
		text-align: center;
	}
	/* With instructions to read: from the top, and it scrolls if the screen's too short for it. */
	.tall { justify-content: safe center; overflow-y: auto; gap: 8px; padding-block: 4px; }
	.tall .badge { display: none; }
	.tall .rule { font-size: 16px; }
	.intro h2 {
		font-size: 34px;
	}
	.rule {
		max-width: 340px;
		font-size: 18px;
	}
	.badge {
		display: grid;
		place-items: center;
		width: 84px;
		height: 84px;
		border-radius: 26px;
		background: var(--key);
		box-shadow: inset 0 8px 0 rgba(255, 255, 255, 0.24), inset 0 -8px 0 rgba(0, 0, 0, 0.14);
		color: var(--dark);
		animation: pop 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.4) both;
	}
	.capline {
		padding: 6px 16px;
		border-radius: 999px;
		background: var(--panel-2);
		color: var(--ink);
		font-weight: 700;
	}
	.name {
		flex: none;
		display: grid;
		gap: 1px;
		width: min(100%, 620px);
		margin: 0 auto;
		padding: 12px 18px 4px;
	}
	.name b {
		font-size: 18px;
		color: var(--key);
	}
	:global(.bs.light) .name b {
		color: color-mix(in srgb, var(--key) 55%, #15161a);
	}
	.hint {
		flex: none;
		display: flex;
		gap: 8px;
		width: min(calc(100% - 36px), 584px);
		margin: 6px auto 0;
		padding: 10px 12px;
		border-radius: 12px;
		background: var(--panel);
		font-size: 15px;
	}
	.hint :global(svg) {
		flex: none;
	}
	.body {
		flex: 1;
		min-height: 0;
		width: min(100%, 620px);
		margin: 0 auto;
		padding: 10px 18px;
		display: flex;
		flex-direction: column;
		overflow: hidden auto;
		scrollbar-width: thin;
		scrollbar-color: var(--quiet) transparent;
	}
	.foot {
		flex: none;
		display: flex;
		align-items: center;
		gap: 12px;
		width: min(100%, 620px);
		margin: 0 auto;
		padding: 10px 18px max(14px, env(safe-area-inset-bottom));
	}
	.lock {
		flex: 1;
	}
	.used {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 0 14px;
		height: 44px;
		border-radius: 14px;
		background: var(--panel);
		font-size: 14px;
		font-weight: 600;
	}
	.outcome {
		position: relative;
		z-index: 3;
		flex: none;
		width: min(100%, 620px);
		margin: 0 auto;
		padding: 14px 18px max(14px, env(safe-area-inset-bottom));
		border-radius: 24px 24px 0 0;
		border-top: 4px solid var(--key);
		background: var(--panel);
		animation: rise 0.32s cubic-bezier(0.2, 0.8, 0.3, 1) both;
	}
	.marks {
		display: flex;
		align-items: center;
		gap: 16px;
		margin-bottom: 12px;
	}
	.points {
		display: grid;
		justify-items: center;
		min-width: 92px;
		line-height: 1.1;
	}
	.points b {
		font-size: 46px;
		letter-spacing: -0.03em;
	}
	.points span {
		padding: 2px 10px;
		border-radius: 999px;
		background: var(--key);
		color: var(--dark);
		font-size: 14px;
		font-weight: 700;
	}
	.lines {
		flex: 1;
		min-width: 0;
		display: grid;
		gap: 2px;
		font-size: 15px;
		overflow-wrap: anywhere;
	}
	.lines p {
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.tower {
		flex: none;
	}
	.pair {
		display: flex;
		gap: 12px;
		margin-top: 8px;
	}
	.maybe {
		flex: none;
		width: min(calc(100% - 24px), 596px);
		margin: 0 auto 14px;
		padding: 14px 16px 16px;
		border-radius: 20px;
		border: 2px solid var(--key);
		background: var(--panel-2);
		text-align: center;
		animation: rise 0.2s ease-out both;
	}
	.maybe p {
		font-size: 18px;
	}
	.maybe .btn {
		flex: 1;
		padding: 0 10px 4px;
		white-space: nowrap;
	}
	.maybe .plain {
		--c: var(--quiet);
	}
	.start {
		padding-top: 4px;
	}
	.go {
		min-height: 60px;
		padding: 0 14px 4px;
		font-size: 20px;
	}
	.go :global(path) {
		fill: currentColor;
	}
	.quiet-round {
		align-self: center;
		margin: -2px 0 14px;
		padding: 4px 10px;
		border: 0;
		background: none;
		color: var(--soft);
		font-size: 14px;
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.listen {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 12px;
		width: min(100%, 350px);
		margin-top: 6px;
		padding: 12px 14px;
		border: 2px solid var(--key);
		border-radius: 18px;
		background: var(--panel);
		font-size: 15px;
		text-align: left;
	}
	.listen.off {
		border-color: var(--bad);
	}
	.listen .btn {
		min-height: 42px;
		padding: 0 14px 3px;
		font-size: 15px;
	}
	.soft-name {
		color: var(--soft);
	}
	.count {
		font-size: 130px;
		line-height: 1;
		color: var(--key);
		animation: count 0.6s cubic-bezier(0.2, 0.9, 0.3, 1.2) both;
	}
	.shout {
		position: absolute;
		top: 24%;
		left: 0;
		right: 0;
		z-index: 4;
		font-size: clamp(48px, 17cqw, 76px);
		letter-spacing: -0.03em;
		text-align: center;
		pointer-events: none;
		color: var(--ink);
		-webkit-text-stroke: 10px var(--bg);
		paint-order: stroke fill;
		animation: shout 1.7s cubic-bezier(0.2, 0.9, 0.3, 1.2) both;
	}
	.streaky {
		margin: -4px 0 8px;
		font-weight: 700;
		font-size: 15px;
		color: var(--key);
	}
	.shake {
		animation: shake 0.45s linear;
	}
	.toast {
		position: absolute;
		left: 50%;
		bottom: 92px;
		z-index: 6;
		translate: -50% 0;
		max-width: calc(100% - 36px);
		padding: 10px 16px;
		border-radius: 14px;
		background: var(--ink);
		color: var(--bg);
		font-weight: 600;
		font-size: 15px;
		text-align: center;
		animation: rise 0.2s ease-out both;
	}
	@keyframes rise {
		from { transform: translateY(24px); opacity: 0; }
	}
	@keyframes count {
		from { transform: scale(1.9); opacity: 0; }
	}
	@keyframes shout {
		0% { transform: scale(0.3) rotate(-8deg); opacity: 0; }
		22% { transform: scale(1.08) rotate(-3deg); opacity: 1; }
		75% { transform: scale(1) rotate(-3deg); opacity: 1; }
		100% { transform: translateY(-30px) rotate(-3deg); opacity: 0; }
	}
	@keyframes shake {
		20% { transform: translate(-5px, 3px); }
		40% { transform: translate(5px, -3px); }
		60% { transform: translate(-3px, -2px); }
		80% { transform: translate(2px, 2px); }
	}
	@keyframes pop {
		from { transform: scale(0.5); opacity: 0; }
	}
	@container (max-height: 640px) {
		.head { padding: 6px 12px; }
		.name { padding-top: 6px; }
		.body { padding-block: 6px; }
		.foot, .outcome { padding-block: 8px; }
	}
	/* Phones: your stack still grows beside the score, just smaller. */
	@container (max-width: 480px) {
		.marks { gap: 12px; }
		.points { min-width: 74px; }
		.points b { font-size: 38px; }
		.points span { font-size: 13px; padding: 2px 8px; }
		.lines { font-size: 14px; }
		.tower { zoom: 0.72; }
	}
</style>
