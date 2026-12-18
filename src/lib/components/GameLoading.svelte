<!--
  The loading screen for one E.Ngine game, themed on the game: Top Gun's jet streaks across the
  sky, Fishy's fish swims through rising bubbles, a Space Invader marches over the stars, Frogger's
  frog hops across the lanes, Pong's ball rallies between the paddles, FishMart opens up shop,
  Block Drop's pieces fall into the well, a knight hops across the chess board, Four in a Row's
  discs drop in, and iSpy's magnifying glass searches a scene.
-->
<script lang="ts">
	import type { GameSpec } from '$lib/games/registry';

	let { spec }: { spec: GameSpec } = $props();

	const LINES: Record<string, string> = {
		topgun: 'Scrambling the jets',
		fishy: 'Filling the tank',
		spaceinvaders: 'Incoming wave',
		frogger: 'Looking both ways',
		pong: 'Serving',
		ifish: 'Opening the store',
		blockdrop: 'Stacking the blocks',
		chess: 'Setting up the board',
		fourrow: 'Polishing the discs',
		ispy: 'Hiding things',
		checkup: 'Lacing up',
		foosball: 'Oiling the rods',
		brainstack: 'Stacking today’s puzzles'
	};
</script>

<div class="load {spec.id}" style="--accent: {spec.accent}" role="status" aria-label="Loading {spec.title}">
	<div class="scene" aria-hidden="true">
		{#if spec.id === 'topgun'}
			<span class="cloud c1"></span>
			<span class="cloud c2"></span>
			<span class="jet"><span class="trail"></span><img src={spec.icon} alt="" /></span>
		{:else if spec.id === 'fishy'}
			{#each [12, 28, 47, 63, 81] as x, i (x)}
				<span class="bubble" style="left: {x}%; animation-delay: {i * 0.45}s"></span>
			{/each}
			<span class="fish"><img src={spec.icon} alt="" /></span>
		{:else if spec.id === 'spaceinvaders'}
			{#each Array(18) as _, i (i)}
				<span class="star" style="left: {(i * 37) % 100}%; top: {(i * 53) % 100}%; animation-delay: {(i % 5) * 0.3}s"></span>
			{/each}
			<span class="invader"></span>
		{:else if spec.id === 'frogger'}
			<span class="lane l1"></span>
			<span class="lane l2"></span>
			<span class="frog"><img src={spec.icon} alt="" /></span>
		{:else if spec.id === 'ifish'}
			<span class="awning"></span>
			<span class="shop"><img src={spec.icon} alt="" /></span>
			<span class="open">OPEN</span>
			<span class="swimmer"></span>
		{:else if spec.id === 'blockdrop'}
			<span class="well"></span>
			{#each [['#3ee0ff', 0], ['#c46bff', 0.6], ['#ffd23e', 1.2], ['#5cf28a', 1.8]] as [c, d], i (i)}
				<span class="piece p{i}" style="--c: {c}; animation-delay: {d}s"></span>
			{/each}
		{:else if spec.id === 'chess'}
			<span class="squares"></span>
			<span class="knight">♞&#xFE0E;</span>
		{:else if spec.id === 'fourrow'}
			<span class="grid4"></span>
			{#each [0, 1, 2, 3] as i (i)}
				<span class="disc4 d{i}" style="animation-delay: {i * 0.45}s"></span>
			{/each}
		{:else if spec.id === 'ispy'}
			{#each [['#f87171', 18, 30], ['#60a5fa', 46, 62], ['#4ade80', 72, 24], ['#facc15', 30, 70], ['#c084fc', 84, 66]] as [c, x, y], i (i)}
				<span class="thing" style="--c: {c}; left: {x}%; top: {y}%"></span>
			{/each}
			<span class="lens"></span>
		{:else if spec.id === 'checkup'}
			<span class="cu-floor"></span>
			<span class="cu-hoop"><span class="cu-board"></span><span class="cu-rim"></span><span class="cu-net"></span></span>
			<span class="cu-ball"></span>
		{:else if spec.id === 'brainstack'}
			{#each ['#37d688', '#ff6f5e', '#45a3ff', '#ff7dc0', '#b98aff'] as c, i (c)}
				<span class="bk" style="--c: {c}; --i: {i}; width: {[46, 40, 34, 27, 18][i]}%"></span>
			{/each}
		{:else if spec.id === 'foosball'}
			{#each [18, 50, 82] as x, i (x)}
				<span class="rr-rod" style="left: {x}%"></span>
				<span class="rr-man" class:red={i % 2 == 1} style="left: {x}%; animation-delay: {i * -0.4}s"></span>
			{/each}
			<span class="rr-ball"></span>
		{:else if spec.id === 'karaoke'}
			<span class="kk-mic">🎤</span>
			{#each [0, 1, 2, 3, 4, 5, 6] as i (i)}
				<span class="kk-eq" style="left: {14 + i * 11}%; animation-delay: {(i % 4) * 0.13}s"></span>
			{/each}
		{:else}
			<span class="paddle left"></span>
			<span class="paddle right"></span>
			<span class="ball"></span>
		{/if}
	</div>
	{#if spec.id === 'foosball'}
		<img class="rr-logo" src="/games/logos/foosball.svg" alt={spec.title} width="1050" height="276" />
	{:else}
		<p class="title">{spec.title}</p>
	{/if}
	<p class="line">{LINES[spec.id] ?? 'Loading'}<span class="dots"><span>.</span><span>.</span><span>.</span></span></p>
</div>

<style>
	/* Brainstack: blocks land on each other, then it starts again. */
	.bk {
		position: absolute;
		left: 50%;
		bottom: calc(10% + var(--i) * 16%);
		height: 14%;
		translate: -50% 0;
		border-radius: 7px;
		background: var(--c);
		animation: bk 2.4s cubic-bezier(0.3, 0, 0.5, 1) infinite both;
		animation-delay: calc(var(--i) * 0.2s);
	}
	@keyframes bk {
		0% {
			transform: translateY(-120px);
			opacity: 0;
		}
		14%,
		78% {
			transform: none;
			opacity: 1;
		}
		90%,
		100% {
			transform: none;
			opacity: 0;
		}
	}
	.load {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 6px;
		overflow: hidden;
		color: #e2e8f0;
		text-align: center;
	}
	.scene {
		position: relative;
		width: min(80%, 340px);
		height: 130px;
		margin-bottom: 10px;
		overflow: hidden;
		border-radius: 12px;
	}
	.title {
		margin: 0;
		font: 900 1.4rem/1.1 'Arial Black', Impact, sans-serif;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--accent);
		text-shadow: 0 0 18px color-mix(in srgb, var(--accent) 55%, transparent);
	}
	.line {
		margin: 0;
		font-size: 0.85rem;
		color: #94a3b8;
	}
	.dots span {
		animation: blink 1.2s infinite;
	}
	.dots span:nth-child(2) {
		animation-delay: 0.2s;
	}
	.dots span:nth-child(3) {
		animation-delay: 0.4s;
	}
	@keyframes blink {
		0%,
		60%,
		100% {
			opacity: 0.2;
		}
		30% {
			opacity: 1;
		}
	}
	img {
		display: block;
		width: 100%;
		height: 100%;
		image-rendering: pixelated;
	}

	/* FishMart: the shop opens, its sign swinging, a fish swimming past the window. */
	.ifish {
		background: radial-gradient(ellipse at 50% 40%, #134a6a, #07121c 75%);
	}
	.ifish .scene {
		background: #1b3550;
	}
	.awning {
		position: absolute;
		inset: 0 0 auto;
		height: 22px;
		background: repeating-linear-gradient(90deg, #e8434b 0 20px, #f4f1ea 20px 40px);
		box-shadow: 0 4px 0 rgba(0, 0, 0, 0.25);
	}
	.shop {
		position: absolute;
		left: 50%;
		bottom: 6px;
		width: 92px;
		height: 92px;
		margin-left: -46px;
		animation: bob 1.6s ease-in-out infinite;
	}
	.open {
		position: absolute;
		top: 30px;
		right: 24px;
		padding: 2px 6px;
		font: 900 0.7rem/1 'Arial Black', Impact, sans-serif;
		color: #04121c;
		background: #4ade80;
		border-radius: 3px;
		transform-origin: 50% -8px;
		animation: swing 1.8s ease-in-out infinite;
	}
	.swimmer {
		position: absolute;
		top: 64px;
		width: 18px;
		height: 9px;
		background: #2ab0e8;
		box-shadow: -7px 0 0 -1px #1a7ab0;
		animation: swimby 3.2s linear infinite;
	}
	@keyframes bob {
		50% {
			transform: translateY(-5px);
		}
	}
	@keyframes swing {
		0%,
		100% {
			transform: rotate(-8deg);
		}
		50% {
			transform: rotate(8deg);
		}
	}
	@keyframes swimby {
		from {
			left: -30px;
		}
		to {
			left: 110%;
		}
	}

	/* Top Gun: a jet streaking through the sky. */
	.topgun {
		background: linear-gradient(#0b2a4a, #1e5a8a 60%, #f0a868);
	}
	.topgun .scene {
		background: linear-gradient(#3b82c4, #9cc8ea);
	}
	.cloud {
		position: absolute;
		height: 16px;
		border-radius: 99px;
		background: rgba(255, 255, 255, 0.8);
		animation: drift 3s linear infinite;
	}
	.c1 {
		top: 22px;
		width: 70px;
	}
	.c2 {
		top: 88px;
		width: 50px;
		animation-duration: 4.4s;
		animation-delay: -2s;
	}
	@keyframes drift {
		from {
			left: 100%;
		}
		to {
			left: -30%;
		}
	}
	.jet {
		position: absolute;
		top: 44px;
		width: 44px;
		height: 44px;
		animation: fly 2.4s ease-in-out infinite;
	}
	.trail {
		position: absolute;
		right: 70%;
		top: 50%;
		width: 140px;
		height: 3px;
		background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.9));
	}
	@keyframes fly {
		0% {
			left: -20%;
			transform: translateY(10px) rotate(-6deg);
		}
		50% {
			transform: translateY(-12px) rotate(4deg);
		}
		100% {
			left: 110%;
			transform: translateY(10px) rotate(-6deg);
		}
	}

	/* Fishy: a fish swimming through rising bubbles. */
	.fishy {
		background: radial-gradient(circle at 50% 20%, #0e5f8a, #04203a 75%);
	}
	.fishy .scene {
		background: linear-gradient(#1b8ab8, #0b4a78);
	}
	.bubble {
		position: absolute;
		bottom: -14px;
		width: 10px;
		height: 10px;
		border: 2px solid rgba(255, 255, 255, 0.7);
		border-radius: 50%;
		animation: rise 2.2s ease-in infinite;
	}
	@keyframes rise {
		to {
			transform: translateY(-160px) translateX(8px);
			opacity: 0;
		}
	}
	.fish {
		position: absolute;
		top: 42px;
		width: 48px;
		height: 48px;
		animation: swim 3.2s ease-in-out infinite alternate;
	}
	@keyframes swim {
		from {
			left: 6%;
			transform: translateY(-8px) scaleX(-1);
		}
		to {
			left: 78%;
			transform: translateY(8px) scaleX(-1);
		}
	}

	/* Space Invaders: an invader marching over twinkling stars. */
	.spaceinvaders {
		background: #05050c;
	}
	.spaceinvaders .scene {
		background: #000;
	}
	.star {
		position: absolute;
		width: 2px;
		height: 2px;
		background: #fff;
		animation: twinkle 1.5s infinite;
	}
	@keyframes twinkle {
		50% {
			opacity: 0.2;
		}
	}
	.invader {
		position: absolute;
		top: 40px;
		width: 4px;
		height: 4px;
		color: #facc15;
		/* An 11×8 invader, one shadow per pixel. */
		box-shadow:
			8px 0, 32px 0,
			12px 4px, 28px 4px,
			8px 8px, 12px 8px, 16px 8px, 20px 8px, 24px 8px, 28px 8px, 32px 8px,
			4px 12px, 8px 12px, 16px 12px, 20px 12px, 24px 12px, 32px 12px, 36px 12px,
			0 16px, 4px 16px, 8px 16px, 12px 16px, 16px 16px, 20px 16px, 24px 16px, 28px 16px, 32px 16px, 36px 16px, 40px 16px,
			0 20px, 8px 20px, 12px 20px, 16px 20px, 20px 20px, 24px 20px, 28px 20px, 32px 20px, 40px 20px,
			0 24px, 8px 24px, 32px 24px, 40px 24px,
			12px 28px, 16px 28px, 24px 28px, 28px 28px;
		animation: march 2.4s steps(6) infinite alternate;
	}
	@keyframes march {
		from {
			left: 10%;
		}
		to {
			left: calc(90% - 44px);
			top: 60px;
		}
	}

	/* Frogger: a frog hopping across the lanes. */
	.frogger {
		background: #14301c;
	}
	.frogger .scene {
		background: linear-gradient(#3a8a3a 0 22%, #3a3a44 22% 78%, #3a8a3a 78%);
	}
	.lane {
		position: absolute;
		left: 0;
		width: 200%;
		height: 3px;
		background: repeating-linear-gradient(90deg, #f8e070 0 18px, transparent 18px 36px);
		animation: road 1s linear infinite;
	}
	.l1 {
		top: 42%;
	}
	.l2 {
		top: 58%;
		animation-direction: reverse;
	}
	@keyframes road {
		to {
			transform: translateX(-36px);
		}
	}
	.frog {
		position: absolute;
		left: calc(50% - 20px);
		width: 40px;
		height: 40px;
		animation: hop 2.4s steps(4) infinite;
	}
	@keyframes hop {
		from {
			top: 100%;
		}
		to {
			top: -40px;
		}
	}

	/* Pong: the ball rallying between two paddles. */
	.pong {
		background: #0a0a0a;
	}
	.pong .scene {
		background: #000;
		border: 2px solid #333;
	}
	.paddle {
		position: absolute;
		width: 8px;
		height: 34px;
		background: #fff;
		animation: track 1.6s ease-in-out infinite alternate;
	}
	.left {
		left: 10px;
	}
	.right {
		right: 10px;
		animation-delay: -0.8s;
	}
	@keyframes track {
		from {
			top: 12px;
		}
		to {
			top: 80px;
		}
	}
	.ball {
		position: absolute;
		width: 10px;
		height: 10px;
		background: #f97316;
		animation:
			rallyX 1.6s linear infinite alternate,
			rallyY 1.1s ease-in-out infinite alternate;
	}
	@keyframes rallyX {
		from {
			left: 20px;
		}
		to {
			left: calc(100% - 30px);
		}
	}
	@keyframes rallyY {
		from {
			top: 14px;
		}
		to {
			top: 104px;
		}
	}

	/* Block Drop: pieces fall into the well and settle. */
	.blockdrop {
		background: radial-gradient(ellipse at 50% 40%, #2a1462, #07030f 75%);
	}
	.blockdrop .scene {
		background: #0b0720;
	}
	.well {
		position: absolute;
		left: 50%;
		top: 6px;
		bottom: 6px;
		width: 120px;
		margin-left: -60px;
		border: 2px solid #c46bff;
		border-top: none;
		border-radius: 0 0 8px 8px;
	}
	.piece {
		position: absolute;
		top: -30px;
		width: 36px;
		height: 18px;
		border-radius: 4px;
		background: var(--c);
		box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.3);
		animation: drop 2.4s cubic-bezier(0.5, 0, 1, 1) infinite;
	}
	.p0 { left: calc(50% - 56px); --to: 100px; }
	.p1 { left: calc(50% - 18px); --to: 100px; }
	.p2 { left: calc(50% + 20px); --to: 100px; }
	.p3 { left: calc(50% - 37px); --to: 82px; }
	@keyframes drop {
		0% { transform: translateY(0); opacity: 1; }
		40%, 85% { transform: translateY(var(--to)); opacity: 1; }
		100% { transform: translateY(var(--to)); opacity: 0; }
	}

	/* Chess: a knight hops across the board. */
	.chess {
		background: radial-gradient(ellipse at 50% 40%, #4a3520, #0e0905 75%);
	}
	.squares {
		position: absolute;
		inset: 0;
		background: conic-gradient(#b58863 25%, #f0d9b5 0 50%, #b58863 0 75%, #f0d9b5 0) 0 0 / 52px 52px;
	}
	.knight {
		position: absolute;
		bottom: 18px;
		font: 64px/1 'Segoe UI Symbol', 'DejaVu Sans', serif;
		color: #fbfbfb;
		text-shadow: 0 0 2px #000, 0 3px 4px rgba(0, 0, 0, 0.5);
		animation: hop 2.4s ease-in-out infinite;
	}
	@keyframes hop {
		0% { left: 6%; transform: translateY(0); }
		16% { transform: translateY(-34px); }
		33% { left: 38%; transform: translateY(0); }
		50% { transform: translateY(-34px); }
		66% { left: 70%; transform: translateY(0); }
		100% { left: 70%; }
	}

	/* Four in a Row: discs drop into the grid. */
	.fourrow {
		background: radial-gradient(ellipse at 50% 40%, #1e3a8a, #050816 75%);
	}
	.fourrow .scene {
		background: #1d4ed8;
	}
	.grid4 {
		position: absolute;
		inset: 0;
		background: radial-gradient(circle, #0b1226 13px, transparent 14px) 0 0 / 34px 34px;
	}
	.disc4 {
		position: absolute;
		top: -30px;
		width: 26px;
		height: 26px;
		border-radius: 50%;
		background: #ef4444;
		animation: fall4 1.8s cubic-bezier(0.5, 0, 1, 1) infinite;
	}
	.d1, .d3 {
		background: #facc15;
	}
	.d0 { left: calc(50% - 64px); }
	.d1 { left: calc(50% - 30px); }
	.d2 { left: calc(50% + 4px); }
	.d3 { left: calc(50% + 38px); }
	@keyframes fall4 {
		0% { transform: translateY(0); }
		45%, 90% { transform: translateY(130px); }
		100% { transform: translateY(130px); opacity: 0; }
	}

	/* iSpy: a magnifying glass searching a room of coloured things. */
	.ispy {
		background: radial-gradient(ellipse at 50% 40%, #134e4a, #03110f 75%);
	}
	.ispy .scene {
		background: linear-gradient(#fef3c7, #fde68a);
	}
	.thing {
		position: absolute;
		width: 22px;
		height: 22px;
		margin: -11px 0 0 -11px;
		border-radius: 6px;
		background: var(--c);
		box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.2);
	}
	.lens {
		position: absolute;
		width: 46px;
		height: 46px;
		border-radius: 50%;
		border: 6px solid #1e293b;
		background: rgba(255, 255, 255, 0.35);
		animation: search 3.2s ease-in-out infinite;
	}
	.lens::after {
		content: '';
		position: absolute;
		right: -18px;
		bottom: -12px;
		width: 22px;
		height: 7px;
		border-radius: 4px;
		background: #1e293b;
		transform: rotate(40deg);
	}
	@keyframes search {
		0% { left: 8%; top: 12%; }
		25% { left: 62%; top: 40%; }
		50% { left: 34%; top: 50%; }
		75% { left: 76%; top: 8%; }
		100% { left: 8%; top: 12%; }
	}

	/* Check-up: a blocky ball dribbled, then shot up and through the chain net. */
	.checkup {
		background: radial-gradient(ellipse at 50% 30%, #7c2d12, #0b1020 75%);
	}
	.checkup .scene {
		background: linear-gradient(#5aa7e6, #bcdcf2 70%);
	}
	.cu-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 26px;
		background: repeating-linear-gradient(90deg, #2f6690 0 16px, #2a5d86 16px 32px);
		border-top: 4px solid #f8fafc;
	}
	.cu-hoop {
		position: absolute;
		right: 14%;
		top: 14px;
		width: 60px;
		height: 70px;
	}
	.cu-board {
		position: absolute;
		left: 10px;
		top: 0;
		width: 44px;
		height: 30px;
		background: #f1f5f9;
		border: 3px solid #94a3b8;
	}
	.cu-board::after {
		content: '';
		position: absolute;
		left: 12px;
		top: 9px;
		width: 14px;
		height: 10px;
		border: 3px solid #ea580c;
	}
	.cu-rim {
		position: absolute;
		left: 4px;
		top: 32px;
		width: 34px;
		height: 6px;
		background: #ea580c;
	}
	.cu-net {
		position: absolute;
		left: 8px;
		top: 38px;
		width: 26px;
		height: 20px;
		background: repeating-linear-gradient(90deg, #e5e7eb 0 3px, transparent 3px 7px);
		clip-path: polygon(0 0, 100% 0, 80% 100%, 20% 100%);
		animation: swish 2.4s infinite;
	}
	/* Rod Rage: players sliding on their rods, the ball pinging between them. */
	.foosball {
		background: radial-gradient(ellipse at 50% 40%, #123d24, #05150b 75%);
	}
	.foosball .scene {
		background: repeating-linear-gradient(90deg, #5fc24d 0 34px, #55b244 34px 68px);
		border: 6px solid #8b5a2b;
	}
	.rr-logo {
		width: min(340px, 84%);
		height: auto;
	}
	.rr-rod {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 4px;
		margin-left: -2px;
		background: #e8ebf0;
	}
	.rr-man {
		position: absolute;
		width: 18px;
		height: 24px;
		margin-left: -9px;
		border-radius: 4px;
		background: #2f6fe0;
		box-shadow: 0 6px 0 #1d48a0;
		animation: rr-slide 1.2s ease-in-out infinite alternate;
	}
	.rr-man.red {
		background: #e23b3b;
		box-shadow: 0 6px 0 #9a1c1c;
	}
	@keyframes rr-slide {
		from {
			top: 8px;
		}
		to {
			top: 80px;
		}
	}
	.rr-ball {
		position: absolute;
		width: 12px;
		height: 12px;
		border-radius: 4px;
		background: #fbf3dc;
		box-shadow: 0 3px 0 #c9bd9c;
		animation:
			rallyX 1.3s linear infinite alternate,
			rallyY 0.9s ease-in-out infinite alternate;
	}

	/* Keyboard Karaoke: an equalizer bouncing under a microphone. */
	.kk-mic {
		position: absolute;
		left: 50%;
		top: 10px;
		transform: translateX(-50%);
		font-size: 38px;
		filter: drop-shadow(0 0 10px #e879f9);
	}
	.kk-eq {
		position: absolute;
		bottom: 8px;
		width: 8%;
		height: 30px;
		border-radius: 4px 4px 2px 2px;
		background: linear-gradient(#f0abfc, #7c3aed);
		transform-origin: bottom;
		animation: kk-eq 0.9s ease-in-out infinite alternate;
	}
	@keyframes kk-eq {
		from { transform: scaleY(0.25); }
		to { transform: scaleY(1); }
	}
	.cu-ball {
		position: absolute;
		width: 20px;
		height: 20px;
		border-radius: 5px;
		background:
			linear-gradient(90deg, transparent 8px, #7c2d12 8px 11px, transparent 11px),
			linear-gradient(transparent 8px, #7c2d12 8px 11px, transparent 11px),
			#f97316;
		animation: cu-shot 2.4s infinite;
	}
	@keyframes cu-shot {
		0%, 10%, 20%, 30% { left: 12%; top: 80px; }
		5%, 15%, 25% { left: 12%; top: 98px; }
		38% { left: 22%; top: 60px; }
		55% { left: 48%; top: 0; }
		70% { left: calc(86% - 60px + 14px); top: 30px; }
		82% { left: calc(86% - 60px + 14px); top: 70px; }
		100% { left: calc(86% - 60px + 14px); top: 98px; opacity: 0; }
	}
	@keyframes swish {
		0%, 68% { transform: scaleY(1); }
		76% { transform: scaleY(1.35); }
		90%, 100% { transform: scaleY(1); }
	}
</style>
