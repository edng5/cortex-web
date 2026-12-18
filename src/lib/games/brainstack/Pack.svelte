<!-- The weekly pack: drag across the top to tear it, then turn the cards over one at a time. -->
<script lang="ts">
	import CardFace from './CardFace.svelte';
	import Logo from './Logo.svelte';
	import { ApiError, buzz, clock, post } from './api';
	import { CARDS, HAND_MAX, type CardId, type Today } from './types';

	let { t, skew, sfx, onopened, onhome }: { t: Today; skew: number; sfx: (n: string) => void; onopened: () => Promise<void>; onhome: () => void } = $props();

	let tear = $state(0);
	let cards = $state<{ kind: CardId; kept: boolean }[]>([]);
	let turned = $state<boolean[]>([]);
	let xp = $state(0);
	let phase = $state<'sealed' | 'opening' | 'cards'>('sealed');
	let problem = $state('');
	// svelte-ignore state_referenced_locally
	const had = t.me.packReady;
	let pack = $state<HTMLElement>();
	let from = 0, last = 0;
	const LOUD = { common: 'flip1', uncommon: 'flip2', rare: 'flip3', epic: 'flip4' };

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
			const r = await post<{ cards: { kind: CardId; kept: boolean }[]; xp: number }>('pack');
			cards = r.cards;
			xp = r.xp;
			turned = r.cards.map(() => false);
			setTimeout(() => (phase = 'cards'), 520);
			void onopened();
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
		buzz({ common: 10, uncommon: 18, rare: [20, 40, 30], epic: [30, 40, 30, 40, 80] }[r] as number | number[]);
	}
	const all = $derived(turned.length > 0 && turned.every(Boolean));
</script>

<div class="scroll">
	<div class="column middle">
		{#if phase === 'cards'}
			<h2>{all ? 'Added to your hand' : 'Tap to turn them over'}</h2>
			<div class="spread">
				{#each cards as c, i (i)}
					<button class="flip {CARDS[c.kind].rarity}" class:up={turned[i]} style="--d: {i * 0.09}s" onclick={() => turn(i)} aria-label={turned[i] ? CARDS[c.kind].name : `Card ${i + 1}, face down`}>
						<span class="inner"><span class="side b"><CardFace kind={c.kind} size={136} back /></span><span class="side f"><CardFace kind={c.kind} size={136} /></span></span>
					</button>
				{/each}
			</div>
			{#if all}
				{#if xp}<p class="soft">Your hand is full at {HAND_MAX}, so the extra {xp / 40 > 1 ? 'cards' : 'card'} became {xp} XP.</p>{/if}
				<p class="soft small">Use one card a day, in the middle of a round.</p>
				<button class="btn" onclick={onhome}>Done</button>
			{/if}
		{:else if had}
			<h2>Your weekly pack</h2>
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<div class="pack" class:open={phase === 'opening'} bind:this={pack} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} style="--tear: {tear}">
				<span class="lid"><i></i></span>
				<span class="face"><Logo word={false} size={92} /><b>{3 + Math.min(1, t.me.bonusCards)} power-ups</b></span>
			</div>
			<p class="soft">{problem || 'Drag across the top to tear it open.'}</p>
			<button class="btn plain" onclick={open}>Or open it for me</button>
		{:else}
			<h2>No pack just now</h2>
			<p class="soft">The next one arrives on Monday, in {clock(t.me.nextPackAt - Date.now() - skew)}. Finish all seven days of a week for an extra card in it.</p>
			<button class="btn" onclick={onhome}>Back to today</button>
		{/if}

		<section class="panel odds">
			<h3>{t.me.hand.length ? `Your hand (${t.me.hand.length} of ${HAND_MAX})` : 'What’s in a pack'}</h3>
			{#if t.me.hand.length && phase !== 'cards'}<div class="hand">{#each t.me.hand as c (c.id)}<CardFace kind={c.kind} size={92} />{/each}</div>{/if}
			<ul>
				{#each Object.entries(CARDS) as [k, c] (k)}<li><b>{c.name}</b><span class="soft">{c.text}</span><span class="num">{c.odds}%</span></li>{/each}
			</ul>
			<p class="soft small">The chances for a pack’s first card. No pack holds two the same, so the others’ chances go up a little. Packs are free, and never for sale.</p>
		</section>
	</div>
</div>

<style>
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
	.spread { display: flex; flex-wrap: wrap; justify-content: center; gap: 14px; padding: 18px 0 8px; perspective: 1100px; }
	.flip { padding: 0; border: 0; background: none; animation: deal 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.15) both; animation-delay: var(--d); }
	.inner { position: relative; display: block; width: 136px; height: 204px; transform-style: preserve-3d; transition: transform 0.5s cubic-bezier(0.3, 0.8, 0.3, 1.1); }
	.up .inner { transform: rotateY(180deg); }
	.side { position: absolute; inset: 0; backface-visibility: hidden; }
	.f { transform: rotateY(180deg); }
	.flip:not(.up):hover .inner { transform: rotateY(22deg); }
	.up.rare { filter: drop-shadow(0 0 16px #ff7dc0); }
	.up.epic { filter: drop-shadow(0 0 24px #ffd465); animation: win 0.7s ease-out; }
	@keyframes deal { from { transform: translateY(120px) rotate(-12deg) scale(0.7); opacity: 0; } }
	@keyframes win { 40% { transform: scale(1.16) rotate(2deg); } }
	.odds { width: 100%; text-align: left; margin-top: 10px; }
	.hand { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
	ul { margin: 0 0 10px; padding: 0; list-style: none; display: grid; gap: 8px; font-size: 14px; }
	li { display: grid; grid-template-columns: 108px 1fr auto; gap: 10px; align-items: baseline; }
</style>
