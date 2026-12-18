<!-- The day's result: your grade on the curve, your stack, what you earned, and the share button. -->
<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from './Icon.svelte';
	import Perks from './Perks.svelte';
	import Stack from './Stack.svelte';
	import { clock, placed, shareText } from './api';
	import { BADGES, type FinishInfo, type Today, info } from './types';

	let { t, finish, skew, sfx, onpack, onboards, onhome }: { t: Today; finish: FinishInfo | null; skew: number; sfx: (n: string) => void; onpack: (which: 'weekly' | 'welcome') => void; onboards: () => void; onhome: () => void } = $props();
	const s = $derived(t.standing!);
	let copied = $state('');
	let now = $state(Date.now());
	let grown = $state(false);
	onMount(() => {
		requestAnimationFrame(() => (grown = true));
		const h = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(h);
	});
	const W = 320, H = 92;
	const x = (points: number) => (Math.min(719, points) / 720) * W;
	const line = $derived(s.curve.map((v, i) => `${((i + 0.5) / s.curve.length) * W},${H - v * (H - 10)}`));
	const you = $derived(x(s.total));
	const youY = $derived(H - s.curve[Math.min(s.curve.length - 1, Math.floor(s.total / 20))] * (H - 10));
	async function share() {
		const text = shareText(t);
		sfx('tap');
		try {
			if (navigator.share && matchMedia('(pointer: coarse)').matches) return void (await navigator.share({ text }));
			await navigator.clipboard.writeText(text);
			copied = 'Copied. Paste it anywhere.';
		} catch (err) {
			if ((err as Error).name !== 'AbortError') copied = 'Couldn’t copy. Select it by hand below.';
		}
	}
	const CONF = Array.from({ length: 26 }, (_, i) => ({ x: (i * 37) % 100, d: ((i * 13) % 10) / 10, c: ['knowledge', 'logic', 'speed', 'words', 'eye', 'sound'][i % 6], r: (i * 47) % 180 }));
</script>

<div class="scroll">
	{#if finish && s.topPct <= 45}<div class="confetti" aria-hidden="true">{#each CONF as c, i (i)}<i style="left: {c.x}%; background: var(--{c.c}); animation-delay: {c.d}s; --r: {c.r}deg"></i>{/each}</div>{/if}
	<div class="column">
		<section class="hero">
			<div class="grade" class:wide={s.grade.length > 1}>{s.grade}</div>
			<div>
				<h2>{placed(s.topPct)}{s.estimated ? ', for now' : ' of the world'}</h2>
				<p>{s.total} points, {s.rank.toLocaleString('en-US')}{s.rank % 10 === 1 && s.rank % 100 !== 11 ? 'st' : s.rank % 10 === 2 && s.rank % 100 !== 12 ? 'nd' : s.rank % 10 === 3 && s.rank % 100 !== 13 ? 'rd' : 'th'} of {s.players.toLocaleString('en-US')} so far</p>
			</div>
			<svg viewBox="0 0 {W} {H + 22}" aria-label="The day's curve, with your score marked">
				<defs><linearGradient id="bs-curve" x1="0" x2="1"><stop offset="0" stop-color="#ff6f5e" /><stop offset=".3" stop-color="#ff7dc0" /><stop offset=".5" stop-color="#b98aff" /><stop offset=".72" stop-color="#45a3ff" /><stop offset="1" stop-color="#37d688" /></linearGradient></defs>
				<path d="M0 {H}L{line.join('L')}L{W} {H}z" fill="url(#bs-curve)" />
				<line x1="0" y1={H} x2={W} y2={H} class="base" />
				<g class="you" class:grown style="transform: translateX({grown ? you : 0}px)"><line y1={youY - 4} y2={H} /><circle cy={youY - 4} r="6" /><text y={H + 17} text-anchor={you < 30 ? 'start' : you > W - 30 ? 'end' : 'middle'}>You</text></g>
			</svg>
			{#if s.estimated}<p class="est">The curve is partly a guess until 30 people have played.</p>{/if}
		</section>

		{#if finish}
			<div class="won">
				<span class="chip flame"><Icon name="flame" size={18} /> {finish.streak} day{finish.streak === 1 ? '' : 's'}</span>
				<span class="chip xp">+{finish.xp} XP</span>
				{#if finish.levelUp}<span class="chip level">Level {finish.levelUp}{finish.skin ? `: ${finish.skin} blocks` : ''}</span>{/if}
				{#if finish.shieldUsed}<span class="chip level"><Icon name="shield" size={18} /> Shield used</span>{/if}
				{#each finish.badges as b (b)}<span class="chip badge"><Icon name="trophy" size={18} /> {BADGES[b]?.name}</span>{/each}
			</div>
		{/if}

		{#if !t.me.signedIn}<Perks {t} {sfx} />{/if}

		<section class="panel">
			<div class="recap">
				<Stack lineup={t.lineup} results={t.results} skin={t.me.skin} width={150} />
				<ol>
					{#each [...t.results].reverse() as r (r.i)}<li><span>{info(r.id).name}</span><span class="soft small beat">beat {r.beat}%</span><b class="num">{r.score}</b></li>{/each}
				</ol>
			</div>
		</section>

		<button class="btn wide" onclick={share}><Icon name="share" /> Share your stack</button>
		{#if copied}<p class="small center" role="status">{copied}</p><pre>{shareText(t)}</pre>{/if}
		<div class="duo">
			<button class="btn plain" onclick={onboards}><Icon name="trophy" /> Boards</button>
			{#if t.me.welcome || t.me.packReady}<button class="btn plain" onclick={() => onpack(t.me.welcome ? 'welcome' : 'weekly')}><Icon name="cards" /> {t.me.welcome ? 'Welcome pack' : 'Open pack'}</button>{:else}<button class="btn plain" onclick={onhome}><Icon name="home" /> Today</button>{/if}
		</div>
		<p class="soft small center">Your final grade is set when the day ends. The next stack starts in <b class="num">{clock(t.resetsAt - now - skew)}</b>.</p>
	</div>
</div>

<style>
	.hero { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 4px 16px; padding: 20px 20px 14px; border-radius: 26px; background: var(--panel); }
	.hero h2 { font-size: 25px; }
	.grade { min-width: 92px; height: 92px; display: grid; place-items: center; padding: 0 8px; border-radius: 26px; background: var(--knowledge); color: var(--dark); box-shadow: inset 0 7px 0 rgba(255, 255, 255, 0.45), inset 0 -7px 0 rgba(0, 0, 0, 0.12); font-size: 56px; font-weight: 850; letter-spacing: -0.04em; animation: stamp 0.5s cubic-bezier(0.2, 0.9, 0.3, 1.3) both; }
	.grade.wide { font-size: 48px; }
	svg { grid-column: 1 / -1; width: 100%; margin-top: 10px; overflow: visible; }
	.base { stroke: var(--quiet); stroke-width: 2; }
	.you { transition: transform 1s cubic-bezier(0.2, 0.8, 0.2, 1); }
	.you line { stroke: var(--ink); stroke-width: 3; }
	.you circle { fill: var(--ink); }
	.you text { font: 800 14px Inter, system-ui, sans-serif; fill: var(--ink); }
	.est { grid-column: 1 / -1; font-size: 13px; color: var(--soft); text-align: center; }
	.won { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
	.chip { display: inline-flex; align-items: center; gap: 5px; padding: 7px 13px; border-radius: 999px; background: var(--panel-2); font-size: 15px; font-weight: 700; animation: pop 0.4s both 0.5s; }
	.flame { background: #ff9d3c; color: var(--dark); }
	.chip :global(svg) { color: var(--knowledge); }
	.flame :global(svg) { color: inherit; }
	.recap { display: flex; align-items: end; gap: 18px; }
	ol { flex: 1; min-width: 0; margin: 0 0 4px; padding: 0; list-style: none; display: grid; gap: 1px; font-size: 14px; }
	li { display: grid; grid-template-columns: 1fr auto 34px; gap: 8px; align-items: baseline; min-height: 22px; }
	li span:first-child { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	li b { text-align: right; }
	@container (max-width: 480px) {
		.recap { gap: 14px; }
		.recap :global(.stack) { flex: 0 1 128px; min-width: 0; }
		li { grid-template-columns: 1fr 34px; }
		.beat { display: none; }
	}
	.duo { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
	.center { text-align: center; }
	pre { margin: 0; padding: 12px; border-radius: 14px; background: var(--panel); font-size: 14px; line-height: 1.25; user-select: text; text-align: center; }
	.confetti { position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: 3; }
	.confetti i { position: absolute; top: -20px; width: 18px; height: 11px; border-radius: 4px; animation: fall 2.4s ease-in both; }
	:global(.bs.calm) .confetti { display: none; }
	@media (prefers-reduced-motion: reduce) { .confetti { display: none; } }
	@keyframes fall { to { transform: translateY(110cqh) rotate(calc(var(--r) * 5)); } }
	@keyframes stamp { from { transform: scale(2.2) rotate(-14deg); opacity: 0; } }
	@keyframes pop { from { transform: scale(0.5); opacity: 0; } }
</style>
