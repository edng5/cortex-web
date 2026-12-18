<!--
  Your stack: one block for each round, laid from the bottom up. The wider the block, the better
  the round. The last one is the Capstone. Rounds still to come are outlines.
-->
<script lang="ts">
	import { PER_DAY, type Family, type RoundResult } from './types';

	let { lineup, results, skin = 'classic', next = -1, drop = -1, width = 190, labels = false }: {
		lineup: { family: Family | null }[];
		results: RoundResult[];
		skin?: string;
		/** The round coming up (its outline pulses). */
		next?: number;
		/** The block landing now. */
		drop?: number;
		width?: number;
		labels?: boolean;
	} = $props();

	const rows = $derived(Array.from({ length: PER_DAY }, (_, i) => ({ i, f: lineup[i]?.family ?? null, r: results.find((x) => x.i === i) })).reverse());
	const wide = (r?: RoundResult) => (r ? 26 + 74 * (r.base / 100) : 62);
</script>

<div class="stack {skin}" style="width: {width}px; --h: {Math.round(width * 0.135)}px" role="img" aria-label="Your stack: {results.map((r) => `round ${r.i + 1}, ${r.base} points`).join('; ') || 'nothing on it yet'}">
	{#each rows as { i, f, r } (i)}
		<div class="row">
			<span
				class="block f-{f ?? 'secret'}"
				class:empty={!r}
				class:next={i === next}
				class:drop={i === drop}
				class:full={r && r.base >= 95}
				class:cap={i === PER_DAY - 1}
				style="width: {wide(r)}%; --n: {i}"
			>{#if labels && r}<b>{r.base}</b>{/if}</span>
		</div>
	{/each}
	<div class="ground"></div>
</div>

<style>
	.stack {
		display: flex;
		flex-direction: column;
		gap: 3px;
		max-width: 100%;
	}
	.row {
		display: flex;
		justify-content: center;
	}
	.block {
		--c: var(--quiet);
		position: relative;
		display: grid;
		place-items: center;
		height: var(--h);
		border-radius: calc(var(--h) * 0.3);
		background: var(--c);
		box-shadow:
			inset 0 calc(var(--h) * 0.1) 0 rgba(255, 255, 255, 0.28),
			inset 0 calc(var(--h) * -0.12) 0 rgba(0, 0, 0, 0.16);
		transition: width 0.5s cubic-bezier(0.2, 0.9, 0.3, 1.2);
	}
	.block b {
		font-size: calc(var(--h) * 0.52);
		font-weight: 700;
		color: #15161a;
	}
	.block.cap {
		border-top-left-radius: calc(var(--h) * 0.75);
		border-top-right-radius: calc(var(--h) * 0.75);
	}
	.f-knowledge { --c: var(--knowledge); }
	.f-logic { --c: var(--logic); }
	.f-words { --c: var(--words); }
	.f-eye { --c: var(--eye); }
	.f-speed { --c: var(--speed); }
	.f-sound { --c: var(--sound); }
	.block.empty {
		background: none;
		box-shadow: none;
		border: 2px dashed color-mix(in srgb, var(--c) 60%, transparent);
	}
	.block.empty.f-secret {
		border-color: var(--line-strong);
	}
	.block.empty.f-secret::after {
		content: '?';
		font-weight: 700;
		font-size: calc(var(--h) * 0.6);
		color: var(--soft);
	}
	.block.next {
		border-style: solid;
		background: color-mix(in srgb, var(--c) 18%, transparent);
		animation: wait 1.6s ease-in-out infinite;
	}
	.block.drop {
		animation: land 0.62s cubic-bezier(0.3, 0, 0.6, 1) both;
	}
	.ground {
		height: 4px;
		margin-top: 1px;
		border-radius: 4px;
		background: var(--line-strong);
	}
	@keyframes wait {
		50% { background: color-mix(in srgb, var(--c) 34%, transparent); }
	}
	@keyframes land {
		0% { transform: translateY(-190px) rotate(-5deg); opacity: 0; }
		35% { opacity: 1; }
		62% { transform: translateY(0) scale(1.05, 0.8); }
		80% { transform: translateY(-5px) scale(0.98, 1.05); }
		100% { transform: none; }
	}

	/* Looks, unlocked by level. */
	.glass .block:not(.empty) {
		background: color-mix(in srgb, var(--c) 42%, transparent);
		border: 1.5px solid color-mix(in srgb, var(--c) 85%, white);
		box-shadow: inset 0 calc(var(--h) * 0.22) 0 rgba(255, 255, 255, 0.22);
	}
	.glass .block:not(.empty) b { color: var(--ink); }
	.stripe .block:not(.empty) {
		background: repeating-linear-gradient(115deg, var(--c) 0 10px, color-mix(in srgb, var(--c) 62%, white) 10px 20px);
	}
	.brick .block:not(.empty) {
		border-radius: 3px;
		background:
			linear-gradient(90deg, transparent calc(50% - 1px), rgba(0, 0, 0, 0.35) calc(50% - 1px) calc(50% + 1px), transparent calc(50% + 1px)) 0 0 / 34px 50%,
			linear-gradient(rgba(0, 0, 0, 0.35), rgba(0, 0, 0, 0.35)) 0 50% / 100% 2px no-repeat,
			color-mix(in srgb, var(--c) 82%, #7a3b2a);
	}
	.wood .block:not(.empty) {
		background:
			repeating-linear-gradient(3deg, rgba(60, 30, 5, 0.22) 0 1.5px, transparent 1.5px 6px),
			color-mix(in srgb, var(--c) 45%, #c08a55);
	}
	.neon .block:not(.empty) {
		background: #111214;
		border: 2px solid var(--c);
		box-shadow: 0 0 12px -1px var(--c), inset 0 0 10px -2px var(--c);
	}
	.neon .block:not(.empty) b { color: var(--c); }
	.marble .block:not(.empty) {
		background:
			linear-gradient(118deg, transparent 30%, rgba(90, 100, 130, 0.35) 31%, transparent 34%, transparent 58%, rgba(90, 100, 130, 0.28) 59.5%, transparent 62%),
			color-mix(in srgb, var(--c) 26%, #f1f2f6);
	}
	.gold .block:not(.empty) {
		background: linear-gradient(100deg, #a8741a, #ffe9a6 28%, #e0a93b 48%, #fff3c4 66%, #b98325);
		border-left: calc(var(--h) * 0.4) solid var(--c);
	}
	@media (prefers-reduced-motion: reduce) {
		.block, .block.drop, .block.next { animation: none; transition: none; }
	}
	:global(.bs.calm) .block {
		animation: none;
		transition: none;
	}
</style>
