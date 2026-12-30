<!-- Today: your stack so far, one big button, your streak, your cards, and the pack when it's waiting. -->
<script lang="ts">
	import { onMount } from 'svelte';
	import Cards from './Cards.svelte';
	import Icon from './Icon.svelte';
	import Perks from './Perks.svelte';
	import Stack from './Stack.svelte';
	import { clock } from './api';
	import { FAMILIES, PER_DAY, type Today, packSize } from './types';

	let { t, skew, next, sfx, onplay, onpractice, onpack, onboards, onreset, onbench }: {
		t: Today; skew: number; next: number; sfx: (n: string) => void; onplay: () => void; onpractice: () => void; onpack: (which: 'weekly' | 'welcome') => void; onboards: () => void; onreset: () => void; onbench?: () => void;
	} = $props();

	let now = $state(Date.now());
	onMount(() => {
		const h = setInterval(() => {
			now = Date.now();
			if (now + skew > t.resetsAt + 1500) onreset();
		}, 1000);
		return () => clearInterval(h);
	});
	const toGo = $derived(clock(t.resetsAt - now - skew));
	const date = $derived(new Date(`${t.day}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }));
	const begun = $derived(t.results.length > 0 || t.openRound !== null);
	const points = $derived(t.results.reduce((a, r) => a + r.score, 0));
</script>

<div class="scroll">
	<div class="column">
		<header>
			<div>
				<h2>{t.finished ? 'Stack finished' : begun ? 'Keep stacking' : 'Today’s stack'}</h2>
				<p class="soft small">{date} · No. {t.no}</p>
			</div>
			<div class="streak" class:lit={t.me.safe} title={t.me.safe ? 'Safe for today' : 'Finish today’s stack to keep it going'}>
				<Icon name="flame" size={22} /><b class="num">{t.me.streak}</b>
			</div>
		</header>

		<section class="panel stage">
			<Stack lineup={t.lineup} results={t.results} skin={t.me.skin} {next} width={210} />
			<ol class="rounds">
				{#each t.lineup as r, i (i)}
					{@const res = t.results.find((x) => x.i === i)}
					<li class:now={i === next} class:secret={!r.family} style="--c: var(--{r.family ?? 'quiet'})">
						<span class="pip"><Icon name={r.family ?? 'secret'} size={17} /></span>
						<span class="what">{i === PER_DAY - 1 && !res ? 'Capstone' : r.family ? FAMILIES[r.family].name : 'Surprise'}</span>
						<span class="num pts">{res ? res.score : ''}</span>
					</li>
				{/each}
			</ol>
		</section>

		<button class="btn wide" onclick={onplay}>
			{#if t.finished}See your result{:else if begun}Continue, {PER_DAY - t.results.length} to go{:else}Play today’s stack{/if}
		</button>
		{#if t.finished && t.standing}
			<p class="soft small center">Grade {t.standing.grade} with {points} points. The next stack starts in <b class="num">{toGo}</b>.</p>
		{:else}
			<p class="soft small center">
				{#if !begun}Six rounds, about five minutes.{' '}{/if}{t.players ? `${t.players.toLocaleString('en-US')} finished so far. ` : ''}Ends in <b class="num">{toGo}</b>.
			</p>
		{/if}

		<button class="btn plain wide" onclick={onpractice}><Icon name="target" /> Practice</button>

		{#if t.me.waiting.length}
			<button class="panel pack" onclick={() => onpack('weekly')}>
				<span class="foil"><Icon name="cards" size={26} /></span>
				<span><b>{t.me.waiting.length === 1 ? 'A new card is' : `${t.me.waiting.length} new cards are`} waiting</b><span class="soft small">Your hand is full. Choose which cards to keep</span></span>
				<Icon name="next" />
			</button>
		{/if}
		{#if t.me.welcome}
			<button class="panel pack" onclick={() => onpack('welcome')}>
				<span class="foil"><Icon name="cards" size={26} /></span>
				<span><b>Your welcome pack is here</b><span class="soft small">A Streak Shield, a rare card and one more</span></span>
				<Icon name="next" />
			</button>
		{/if}
		{#if t.me.packReady}
			<button class="panel pack" onclick={() => onpack('weekly')}>
				<span class="foil"><Icon name="cards" size={26} /></span>
				<span><b>Your weekly pack is here</b><span class="soft small">{packSize(t.me.signedIn, t.me.bonusCards)} power-up card{packSize(t.me.signedIn, t.me.bonusCards) === 1 ? '' : 's'} inside</span></span>
				<Icon name="next" />
			</button>
		{/if}

		<!-- (With none in hand and a pack waiting, the pack above says it all.) -->
		{#if t.me.hand.length || !t.me.packReady}<Cards hand={t.me.hand} used={t.cardUsed} nextPack={t.me.packReady ? null : t.me.nextPackAt} {skew} {sfx} onfresh={onreset} />{/if}

		{#if !t.me.signedIn}<Perks {t} {sfx} />{/if}

		<div class="duo">
			<button class="panel mini league" onclick={onboards}>
				<span class="soft small">League</span>
				<b>{t.me.league ? t.me.league.name : 'Log in to join'}</b>
			</button>
			<div class="panel mini level">
				<b>Level {t.me.level}</b>
				<span class="bar"><i style="width: {(100 * t.me.into) / t.me.need}%"></i></span>
			</div>
		</div>

		{#if t.yesterday}
			<p class="soft small center">Yesterday you finished {t.yesterday.rank.toLocaleString('en-US')} of {t.yesterday.players.toLocaleString('en-US')}, grade {t.yesterday.grade}.</p>
		{/if}
		{#if onbench}<button class="bench" onclick={onbench}>Try any round (only while developing)</button>{/if}
	</div>
</div>

<style>
	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
	}
	.streak {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 8px 14px 8px 10px;
		border-radius: 999px;
		background: var(--panel);
		color: var(--soft);
		font-size: 18px;
	}
	.streak.lit {
		background: #ff9d3c;
		color: var(--dark);
	}
	.stage {
		display: grid;
		grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
		gap: 18px;
		align-items: end;
		justify-items: center;
		padding: 22px 18px 20px;
	}
	/* Round 1 at the bottom, beside its block. */
	.rounds {
		width: 100%;
		margin: 0 0 8px;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column-reverse;
		gap: 3px;
	}
	.rounds li {
		display: flex;
		align-items: center;
		gap: 8px;
		height: 29px;
		padding: 0 10px 0 7px;
		border-radius: 9px;
		background: var(--c);
		color: var(--dark);
		font-size: 14px;
		font-weight: 650;
	}
	.rounds li.secret {
		background: linear-gradient(90deg, var(--eye), var(--words) 50%, var(--knowledge));
	}
	.rounds li.now {
		box-shadow: 0 0 0 3px var(--ink);
	}
	.pip {
		flex: none;
		display: grid;
		place-items: center;
	}
	.what {
		flex: 1;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.pts {
		font-weight: 800;
	}
	@container (max-width: 420px) {
		.stage {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1.18fr);
			gap: 14px;
			padding: 20px 14px 18px;
		}
		.rounds li {
			gap: 6px;
			padding: 0 9px 0 6px;
			font-size: 13.5px;
			letter-spacing: -0.01em;
		}
	}
	.center {
		text-align: center;
		text-wrap: balance;
	}
	.pack {
		box-shadow: inset 0 0 0 2px var(--knowledge);
		display: flex;
		align-items: center;
		gap: 14px;
		width: 100%;
		border: 0;
		text-align: left;
	}
	.pack > span:nth-child(2) {
		flex: 1;
		display: grid;
	}
	.foil {
		display: grid;
		place-items: center;
		width: 46px;
		height: 58px;
		border-radius: 10px;
		color: var(--dark);
		background: linear-gradient(160deg, var(--words), var(--eye) 45%, var(--logic) 75%, var(--sound));
		animation: tilt 2.8s ease-in-out infinite;
	}
	@keyframes tilt {
		0%, 70%, 100% { transform: none; }
		76% { transform: rotate(-7deg) scale(1.06); }
		84% { transform: rotate(6deg) scale(1.06); }
		92% { transform: rotate(-3deg); }
	}
	.duo {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 14px;
	}
	.mini {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 4px;
		min-height: 70px;
		padding: 12px 16px;
		border: 0;
		text-align: left;
	}
	.bar {
		height: 10px;
		border-radius: 5px;
		background: var(--panel-2);
		overflow: hidden;
	}
	.bar i {
		display: block;
		height: 100%;
		border-radius: 5px;
		background: var(--knowledge);
	}
	.bench {
		align-self: center;
		border: 0;
		background: none;
		color: var(--soft);
		font-size: 13px;
		text-decoration: underline;
	}
</style>
