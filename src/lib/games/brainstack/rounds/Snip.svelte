<!-- Swipe through the ropes so the block drops into the crate. Three of them, and as many goes as the clock allows. -->
<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { BLOCK, CRATE_DEEP, CRATE_TOP, type Cut, H, STEP, type SnipLevel, type SnipState, W, begin, tick } from '../snip';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	const levels = $derived(p.levels as SnipLevel[]);
	let n = $state(0);
	let s = $state.raw<SnipState>(untrack(() => begin((p.levels as SnipLevel[])[0])));
	let goes = $state(1);
	let say = $state('');
	let cuts: Cut[] = [];
	const tries: { l: number; cuts: Cut[] }[] = [];
	const l = $derived(levels[n]);
	let el = $state<SVGSVGElement>();
	let trail = $state<[number, number][]>([]);
	/** The last knock against the crate that was heard. */
	let heard = 0;
	let frame = 0, before = 0, owed = 0, waiting = false;
	const marks = $derived((result?.reveal as { marks: number[] } | undefined)?.marks);

	function loop(t: number) {
		frame = requestAnimationFrame(loop);
		const gone = before ? Math.min(0.1, (t - before) / 1000) : 0;
		before = t;
		if (!live || waiting) return;
		owed += gone;
		const next = { ...s, cut: [...s.cut] };
		while (owed >= STEP) {
			owed -= STEP;
			tick(l, next);
			if (next.knocks > s.knocks && next.knocks !== heard) {
				heard = next.knocks;
				sfx('lock');
			}
		}
		s = next;
		if (s.end) ended();
	}
	$effect(() => {
		if (!live) return;
		before = 0;
		frame = requestAnimationFrame(loop);
		return () => cancelAnimationFrame(frame);
	});
	onDestroy(() => clearTimeout(timer));
	let timer: ReturnType<typeof setTimeout> | undefined;
	function ended() {
		waiting = true;
		tries.push({ l: n, cuts });
		const won = s.end === 'in';
		sfx(won ? 'good' : 'miss');
		say = won ? (s.knocks ? 'Tipped in!' : goes === 1 ? 'First go!' : 'Got it!') : s.knocks ? 'Off the rim!' : 'Missed. Again!';
		set([...tries], false);
		timer = setTimeout(() => {
			say = '';
			if (won && n === levels.length - 1) return submit([...tries]);
			if (won) {
				n++;
				goes = 1;
			} else goes++;
			reset();
		}, won ? 750 : 550);
	}
	function reset() {
		cuts = [];
		owed = heard = 0;
		s = begin(levels[n]);
		waiting = false;
	}
	/** Started swinging the wrong way, or only half cut: have another go (it counts as one). */
	function again() {
		if (!live || waiting) return;
		if (cuts.length) {
			tries.push({ l: n, cuts });
			set([...tries], false);
			goes++;
		}
		sfx('tap');
		reset();
	}

	/** How it's turned: freely while it moves, then flat on one of its sides once it's down. */
	const turn = $derived(s.end ? Math.round((s.a * 2) / Math.PI) * 90 : (s.a * 180) / Math.PI);
	/** A rope as drawn: straight when it's taut, hanging when there's slack. */
	const hang = (a: [number, number], len: number): [number, number] => {
		const d = Math.hypot(s.x - a[0], s.y - a[1]);
		return [(a[0] + s.x) / 2, (a[1] + s.y) / 2 + (d < len - 0.5 ? Math.sqrt(len * len - d * d) * 0.75 : 0)];
	};
	const rope = (a: [number, number], len: number) => `M${a[0]} ${a[1]}Q${hang(a, len).join(' ')} ${s.x} ${s.y}`;
	const at = (e: PointerEvent): [number, number] => {
		const b = el!.getBoundingClientRect();
		return [((e.clientX - b.left) / b.width) * W, ((e.clientY - b.top) / b.height) * H];
	};
	const side = (a: number[], b: number[], c: number[]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
	const cross = (a: number[], b: number[], c: number[], d: number[]) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
	function slice(from: [number, number], to: [number, number]) {
		if (waiting || !live) return;
		l.ropes.forEach((r, i) => {
			if (s.cut[i]) return;
			const [qx, qy] = hang(r.a, r.l);
			let last: number[] = r.a;
			for (let k = 1; k <= 8; k++) {
				const t = k / 8, pt = [(1 - t) ** 2 * r.a[0] + 2 * t * (1 - t) * qx + t * t * s.x, (1 - t) ** 2 * r.a[1] + 2 * t * (1 - t) * qy + t * t * s.y];
				if (cross(from, to, last, pt)) {
					cuts = [...cuts, [s.n, i]];
					s = { ...s, cut: s.cut.map((c, j) => c || j === i) };
					sfx('card');
					return;
				}
				last = pt;
			}
		});
	}
	function down(e: PointerEvent) {
		el!.setPointerCapture(e.pointerId);
		const a = at(e);
		trail = [a];
		// A tap right on a rope cuts it too.
		slice([a[0] - 3, a[1] - 1], [a[0] + 3, a[1] + 1]);
		slice([a[0] - 1, a[1] - 3], [a[0] + 1, a[1] + 3]);
	}
	function move(e: PointerEvent) {
		if (!trail.length) return;
		const a = at(e);
		slice(trail[trail.length - 1], a);
		trail = [...trail, a].slice(-7);
	}
	const COL = ['var(--knowledge)', 'var(--logic)', 'var(--words)'];
</script>

<div class="bar"><b>Crate {n + 1} of {levels.length}</b><span class="soft">{marks ? '' : `Go ${goes}`}</span>{#if !marks}<button class="btn plain" onclick={again}>Start over</button>{/if}</div>
<!-- svelte-ignore a11y_no_static_element_interactions -->
<svg bind:this={el} viewBox="0 0 {W} {H}" onpointerdown={down} onpointermove={move} onpointerup={() => (trail = [])} onpointercancel={() => (trail = [])} aria-label="A block on ropes above a crate">
	{#each l.pegs as [x, y, r] (`${x}${y}`)}<circle class="peg" cx={x} cy={y} {r} />{/each}
	{#each l.ropes as r, i (i)}
		{#if s.cut[i]}<path class="rope loose" d="M{r.a[0]} {r.a[1]}v{Math.min(26, r.l * 0.5)}" />{:else}<path class="rope" d={rope(r.a, r.l)} />{/if}
		<circle class="pin" cx={r.a[0]} cy={r.a[1]} r="2.200" />
	{/each}
	<g class="crate" class:won={s.end === 'in'} transform="translate({l.crate.x} {CRATE_TOP})"><path class="back" d="M{-l.crate.w / 2} 0H{l.crate.w / 2}V18H{-l.crate.w / 2}Z" /></g>
	<rect class="block" class:still={!!s.end} style="transform: translate({s.x}px, {s.y}px) rotate({turn}deg)" x={-BLOCK} y={-BLOCK} width={BLOCK * 2} height={BLOCK * 2} rx="2.800" fill={COL[n % 3]} />
	<g transform="translate({l.crate.x} {CRATE_TOP})"><path class="front" d="M{-l.crate.w / 2} 0V18H{l.crate.w / 2}V0M{-l.crate.w / 2} 7H{l.crate.w / 2}M{-l.crate.w / 2} 13H{l.crate.w / 2}" /></g>
	<path class="ground" d="M0 {CRATE_TOP + CRATE_DEEP + 1}H{W}" />
	{#if trail.length > 1}<polyline class="swipe" points={trail.map((t) => t.join(',')).join(' ')} />{/if}
	{#if say}<text x="50" y="72" class="say">{say}</text>{/if}
</svg>
{#if marks}<p class="soft tip">{marks.map((m, i) => `Crate ${i + 1}: ${m}`).join(' · ')}</p>{:else}<p class="soft tip">Swipe across a rope to cut it. Timing is everything.</p>{/if}

<style>
	.bar { display: flex; align-items: center; gap: 12px; width: min(100%, 380px); margin: 0 auto 8px; font-size: 18px; }
	.bar .soft { flex: 1; font-size: 15px; }
	.bar .btn { min-height: 38px; padding: 0 16px 3px; border-radius: 12px; font-size: 15px; }
	svg { flex: 1; min-height: 260px; width: min(100%, 380px); margin: 0 auto; border-radius: 20px; background: var(--panel); touch-action: none; cursor: crosshair; user-select: none; }
	.rope { fill: none; stroke: #d9b27c; stroke-width: 1.5; stroke-linecap: round; }
	.loose { opacity: 0.5; }
	.pin { fill: var(--ink); }
	.peg { fill: var(--quiet); stroke: var(--soft); stroke-width: 0.8; }
	.block { stroke: rgba(0, 0, 0, 0.25); stroke-width: 0.8; }
	.block.still { transition: transform 0.16s ease-out; }
	.back { fill: rgba(0, 0, 0, 0.35); }
	.front { fill: none; stroke: #b98a5a; stroke-width: 2.4; stroke-linejoin: round; stroke-linecap: round; }
	.won .back { fill: var(--good); }
	.ground { stroke: var(--quiet); stroke-width: 1.2; }
	.swipe { fill: none; stroke: var(--ink); stroke-width: 1.4; stroke-linecap: round; opacity: 0.8; }
	.say { font-size: 10px; font-weight: 800; fill: var(--ink); text-anchor: middle; paint-order: stroke; stroke: var(--panel); stroke-width: 3; }
	.tip { text-align: center; font-size: 14px; padding-top: 8px; }
</style>
