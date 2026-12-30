<!-- The weekly pack: drag across the top to tear it, then turn the cards over one at a time. With more than
     a hand holds, they choose which to let go, old or new; until they have, the extra ones wait. -->
<script lang="ts">
	import CardFace from './CardFace.svelte';
	import Logo from './Logo.svelte';
	import NextPack from './NextPack.svelte';
	import { ApiError, buzz, post } from './api';
	import { CARDS, CARD_XP, type Card, HAND_MAX, type Today, packSize } from './types';

	let { t, which, skew, sfx, onopened, onhome, onweekly }: { t: Today; which: 'weekly' | 'welcome'; /** On to the weekly pack, when that's waiting too. */ onweekly: () => void; skew: number; sfx: (n: string) => void; onopened: () => Promise<void>; onhome: () => void } = $props();

	let tear = $state(0);
	let cards = $state<(Card & { kept: boolean })[]>([]);
	let turned = $state<boolean[]>([]);
	/** How many are too many. */
	let over = $state(0);
	// svelte-ignore state_referenced_locally
	let phase = $state<'sealed' | 'opening' | 'cards' | 'choose' | 'done'>(t.me.waiting.length ? 'choose' : 'sealed');
	let problem = $state('');
	// svelte-ignore state_referenced_locally
	const had = which === 'welcome' ? t.me.welcome : t.me.packReady;
	const inside = $derived(which === 'welcome' ? 3 : packSize(t.me.signedIn, t.me.bonusCards));
	let pack = $state<HTMLElement>();
	let from = 0, last = 0;
	const LOUD = { common: 'flip1', uncommon: 'flip2', rare: 'flip3', epic: 'flip4', legend: 'flip4' };

	function down(e: PointerEvent) {
		if (phase !== 'sealed') return;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		from = e.clientX;
	}
	function move(e: PointerEvent) {
		if (!from || phase !== 'sealed') return;
		tear = Math.max(tear, Math.min(1, Math.abs(e.clientX - from) / (pack!.getBoundingClientRect().width * 0.75)));
		if (tear - last > 0.12) {
			last = tear;
			sfx('rip');
			buzz(6);
		}
		if (tear >= 1) void open();
	}
	function up() {
		from = 0;
		if (phase === 'sealed' && tear < 1) tear = last = 0;
	}
	async function open() {
		if (phase !== 'sealed') return;
		phase = 'opening';
		tear = 1;
		sfx('tear');
		buzz([20, 30, 40]);
		try {
			const r = await post<{ cards: (Card & { kept: boolean })[]; over: number }>('pack', { which });
			cards = r.cards;
			over = r.over;
			turned = r.cards.map(() => false);
			setTimeout(() => (phase = 'cards'), 520);
			opened = onopened();
		} catch (err) {
			problem = err instanceof ApiError ? err.message : 'Something went wrong. Try again.';
			phase = 'sealed';
			tear = last = 0;
		}
	}
	function turn(i: number) {
		if (turned[i]) return;
		turned[i] = true;
		const r = CARDS[cards[i].kind].rarity;
		sfx(LOUD[r]);
		buzz({ common: 10, uncommon: 18, rare: [20, 40, 30], epic: [30, 40, 30, 40, 80], legend: [40, 40, 40, 40, 40, 40, 160] }[r] as number | number[]);
	}
	const all = $derived(turned.length > 0 && turned.every(Boolean));

	// ── Too many to hold ──
	/** The hand, once it's been fetched again with what's just been opened. */
	let opened: Promise<void> = Promise.resolve();
	/** All of them, new ones last (a Fresh Start takes no room, so it isn't in question). */
	const held = $derived([...t.me.hand.filter((c) => CARDS[c.kind].when !== 'menu' && !isNew(c.id)), ...[...t.me.hand, ...t.me.waiting].filter((c) => CARDS[c.kind].when !== 'menu' && isNew(c.id))]);
	const isNew = (id: number) => cards.some((c) => c.id === id) || t.me.waiting.some((c) => c.id === id);
	const extra = $derived(held.length - HAND_MAX);
	let going = $state<number[]>([]);
	let busy = $state(false);
	let earned = $state(0);
	async function choose() {
		sfx('tap');
		busy = true;
		await opened;
		busy = false;
		phase = extra > 0 ? 'choose' : 'done';
	}
	/** Tap one to let it go, or again to keep it. One more than needed takes the place of the first. */
	function mark(id: number) {
		problem = '';
		going = going.includes(id) ? going.filter((x) => x !== id) : [...going, id].slice(-extra);
		sfx('flip1');
		buzz(8);
	}
	async function letGo() {
		if (going.length !== extra || busy) return;
		busy = true;
		problem = '';
		try {
			earned = (await post<{ xp: number }>('letgo', { cards: going })).xp;
			sfx('good');
			await onopened();
			// (They'd come back to choose, with a pack still to open.)
			phase = cards.length || !had ? 'done' : 'sealed';
		} catch (err) {
			problem = err instanceof ApiError ? err.message : 'Something went wrong. Try again.';
			await onopened();
		}
		going = [];
		busy = false;
	}
</script>

<div class="scroll">
	<div class="column middle">
		{#if phase === 'cards'}
			<h2>{all ? (over ? 'More than you can hold' : 'Added to your hand') : cards.length === 1 ? 'Tap to turn it over' : 'Tap to turn them over'}</h2>
			<div class="spread" style="--w: {cards.length > 3 ? 102 : 136}px">
				{#each cards as c, i (i)}
					<button class="flip {CARDS[c.kind].rarity}" class:up={turned[i]} style="--d: {i * 0.09}s" onclick={() => turn(i)} aria-label={turned[i] ? CARDS[c.kind].name : `Card ${i + 1}, face down`}>
						<span class="inner"><span class="side b"><CardFace kind={c.kind} size={cards.length > 3 ? 102 : 136} back /></span><span class="side f"><CardFace kind={c.kind} size={cards.length > 3 ? 102 : 136} /></span></span>
					</button>
				{/each}
			</div>
			{#if all && over}
				<p class="soft">A hand holds {HAND_MAX} cards, so {over === 1 ? 'one has' : `${over} have`} to go. You choose which, new or old.</p>
				<button class="btn" onclick={choose} disabled={busy}>Choose which to keep</button>
			{:else if all}
				<p class="soft small">{cards.every((c) => c.kind === 'fresh') ? 'Use it from your cards on the home screen, whenever you like.' : 'Use one card a day, before or during a round.'}</p>
				{#if which === 'welcome' && t.me.packReady}
					<button class="btn" onclick={onweekly}>Open your weekly pack too</button>
					<button class="btn plain" onclick={onhome}>Later</button>
				{:else}
					<div class="next"><NextPack at={t.me.nextPackAt} {skew} /></div>
					<button class="btn" onclick={onhome}>Done</button>
				{/if}
			{/if}
		{:else if phase === 'choose'}
			<h2>{extra === 1 ? 'Let one card go' : `Let ${extra} cards go`}</h2>
			<p class="soft">A hand holds {HAND_MAX}. Tap {extra === 1 ? 'the one' : `the ${extra}`} you want least, new or old. Each turns into {CARD_XP} XP.</p>
			<div class="held">
				{#each held as c (c.id)}
					<button class:going={going.includes(c.id)} aria-pressed={going.includes(c.id)} aria-label="{CARDS[c.kind].name}{isNew(c.id) ? ', new' : ''}{going.includes(c.id) ? ', letting go' : ''}" onclick={() => mark(c.id)}>
						<CardFace kind={c.kind} size={96} />
						{#if going.includes(c.id)}<i>Letting go</i>{:else if isNew(c.id)}<i class="new">New</i>{/if}
					</button>
				{/each}
			</div>
			{#if problem}<p class="small" role="alert">{problem}</p>{/if}
			<button class="btn wide" class:idle={going.length !== extra} aria-disabled={going.length !== extra} disabled={busy} onclick={letGo}>{going.length === extra ? `Let ${extra === 1 ? 'it' : 'them'} go for ${CARD_XP * extra} XP` : extra - going.length === extra ? `Pick ${extra}` : `Pick ${extra - going.length} more`}</button>
			<button class="btn plain wide" onclick={onhome} disabled={busy}>Decide later</button>
			<p class="soft small">Until you choose, the new {t.me.waiting.length === 1 ? 'card waits' : 'cards wait'} for you and can’t be played.</p>
		{:else if phase === 'done'}
			<h2>That’s your hand</h2>
			{#if earned}<p class="soft">+{earned} XP for {earned > CARD_XP ? 'the ones' : 'the one'} you let go.</p>{/if}
			<div class="held set">{#each t.me.hand as c (c.id)}<CardFace kind={c.kind} size={96} />{/each}</div>
			{#if which === 'welcome' && t.me.packReady}
				<button class="btn" onclick={onweekly}>Open your weekly pack too</button>
				<button class="btn plain" onclick={onhome}>Later</button>
			{:else}
				<div class="next"><NextPack at={t.me.nextPackAt} {skew} /></div>
				<button class="btn" onclick={onhome}>Done</button>
			{/if}
		{:else if had}
			<h2>{which === 'welcome' ? 'Welcome! This one’s on us' : 'Your weekly pack'}</h2>
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<div class="pack" class:open={phase === 'opening'} bind:this={pack} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} style="--tear: {tear}">
				<span class="lid"><i></i></span>
				<span class="face"><Logo word={false} size={92} /><b>{inside} power-up{inside === 1 ? '' : 's'}</b></span>
			</div>
			<p class="soft">{problem || 'Drag across the top to tear it open.'}</p>
			<button class="btn plain" onclick={open}>Or open it for me</button>
		{:else}
			<h2>No pack just now</h2>
			<div class="next"><NextPack at={t.me.nextPackAt} {skew} /></div>
			<p class="soft">Packs arrive on Mondays. Finish all seven days of a week for an extra card in the next.</p>
			<button class="btn" onclick={onhome}>Back to today</button>
		{/if}

		<section class="panel odds">
			<h3>{t.me.hand.length ? `Your hand (${t.me.hand.filter((c) => CARDS[c.kind].when !== 'menu').length} of ${HAND_MAX})` : 'What’s in a pack'}</h3>
			{#if t.me.hand.length && (phase === 'sealed' || phase === 'opening')}<div class="hand">{#each t.me.hand as c (c.id)}<CardFace kind={c.kind} size={92} />{/each}</div>{/if}
			<ul>
				{#each Object.entries(CARDS) as [k, c] (k)}<li><b>{c.name}</b><span class="soft">{c.text}</span><span class="num">{c.odds}%</span></li>{/each}
			</ul>
			<p class="soft small">The chances for a pack’s first card. No pack holds two the same, so the others’ chances go up a little. Packs are free, and never for sale.</p>
		</section>
	</div>
</div>

<style>
	.next { width: min(100%, 360px); }
	.middle { align-items: center; text-align: center; padding-top: 8px; }
	.pack { position: relative; width: 210px; height: 290px; margin: 18px 0 6px; touch-action: none; cursor: grab; animation: float 3s ease-in-out infinite; }
	.face { position: absolute; inset: 42px 0 0; display: grid; place-content: center; justify-items: center; gap: 12px; border-radius: 0 0 22px 22px; background: linear-gradient(150deg, #ff7dc0, #b98aff 35%, #45a3ff 65%, #37d688); color: #15161a; font-size: 18px; transition: transform 0.45s ease-in, opacity 0.45s; }
	.face :global(svg) { filter: drop-shadow(0 0 0 #fff) drop-shadow(0 2px 0 rgba(0, 0, 0, 0.25)); padding: 10px; background: #15161a; border-radius: 26px; box-sizing: content-box; }
	.lid { position: absolute; inset: 0 0 auto; height: 46px; border-radius: 10px 10px 0 0; background: linear-gradient(100deg, #ffbe2e, #ff6f5e 55%, #ff7dc0); clip-path: polygon(0 0, 100% 0, 100% 88%, 95% 100%, 90% 88%, 85% 100%, 80% 88%, 75% 100%, 70% 88%, 65% 100%, 60% 88%, 55% 100%, 50% 88%, 45% 100%, 40% 88%, 35% 100%, 30% 88%, 25% 100%, 20% 88%, 15% 100%, 10% 88%, 5% 100%, 0 88%); transform-origin: 100% 100%; transform: rotate(calc(var(--tear) * 16deg)) translateY(calc(var(--tear) * -10px)); transition: transform 0.1s linear, opacity 0.4s; }
	.lid i { position: absolute; left: 0; bottom: 8px; height: 3px; width: calc(var(--tear) * 100%); background: #fff; }
	.open { animation: none; }
	.open .lid { transform: translate(70px, -120px) rotate(60deg); opacity: 0; transition: transform 0.45s ease-out, opacity 0.45s; }
	.open .face { transform: translateY(60px) scale(0.9); opacity: 0; }
	@keyframes float { 50% { transform: translateY(-7px) rotate(1deg); } }
	.spread { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; padding: 18px 0 8px; perspective: 1100px; }
	.flip { padding: 0; border: 0; background: none; animation: deal 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.15) both; animation-delay: var(--d); }
	.inner { position: relative; display: block; width: var(--w); height: calc(var(--w) * 1.5); transform-style: preserve-3d; transition: transform 0.5s cubic-bezier(0.3, 0.8, 0.3, 1.1); }
	.up .inner { transform: rotateY(180deg); }
	.side { position: absolute; inset: 0; backface-visibility: hidden; }
	.f { transform: rotateY(180deg); }
	.flip:not(.up):hover .inner { transform: rotateY(22deg); }
	.up.rare { filter: drop-shadow(0 0 16px #ff7dc0); }
	.up.legend { filter: drop-shadow(0 0 30px #b98aff) drop-shadow(0 0 60px #45a3ff); animation: win 0.9s ease-out; }
	.up.epic { filter: drop-shadow(0 0 24px #ffd465); animation: win 0.7s ease-out; }
	@keyframes deal { from { transform: translateY(120px) rotate(-12deg) scale(0.7); opacity: 0; } }
	@keyframes win { 40% { transform: scale(1.16) rotate(2deg); } }
	.held { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px 10px; padding: 12px 0 6px; }
	.held button { position: relative; padding: 0; border: 0; border-radius: 14px; background: none; transition: transform 0.15s ease; }
	.held .going { transform: translateY(5px) scale(0.93); }
	.held .going > :global(.card) { filter: grayscale(1) brightness(0.5); }
	.held i { position: absolute; left: 50%; bottom: -7px; padding: 2px 9px; border-radius: 999px; background: var(--bad); color: var(--dark); font-size: 12px; font-style: normal; font-weight: 750; white-space: nowrap; transform: translateX(-50%); }
	/* (In the card's empty corner, clear of its words.) */
	.held .new { left: auto; right: 8px; bottom: auto; top: 13px; padding: 1px 7px; background: var(--dark); color: #fff; transform: none; }
	.odds { width: 100%; text-align: left; margin-top: 10px; }
	.hand { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
	ul { margin: 0 0 10px; padding: 0; list-style: none; display: grid; gap: 8px; font-size: 14px; }
	li { display: grid; grid-template-columns: 108px 1fr auto; gap: 10px; align-items: baseline; }
</style>
