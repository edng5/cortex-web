<!-- Draw the word. A judge says what it thinks it's looking at as you go. -->
<script lang="ts">
	import Icon from '../Icon.svelte';
	import { judge } from '../sketch';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, sfx }: RoundProps = $props();
	let strokes = $state<number[][]>([]);
	let el = $state<SVGSVGElement>();
	let drawing = false;
	const guess = $derived(strokes.some((s) => s.length > 6) ? judge(strokes).slice(0, 3) : []);
	const hit = $derived(guess[0]?.word === p.word);
	const a = (w: string) => (/^glasses$/.test(w) ? w : `${/^[aeiou]/.test(w) ? 'an' : 'a'} ${w}`);
	const said = $derived(!guess.length ? 'The judge is watching…' : hit ? `That’s ${a(p.word)}!` : guess[0].like < 0.78 ? 'Hmm… not sure yet' : `Is it ${a(guess[0].word)}?`);
	const at = (e: PointerEvent) => {
		const b = el!.getBoundingClientRect();
		return [Math.round(((e.clientX - b.left) / b.width) * 1000) / 10, Math.round(((e.clientY - b.top) / b.height) * 1000) / 10];
	};
	const send = () => set(strokes, strokes.length > 0 && (hit || 'part'));
	function down(e: PointerEvent) {
		if (!live) return;
		el!.setPointerCapture(e.pointerId);
		drawing = true;
		strokes = [...strokes, at(e)];
	}
	function move(e: PointerEvent) {
		if (!drawing || !live) return;
		const [x, y] = at(e), last = strokes[strokes.length - 1];
		if (Math.hypot(x - last[last.length - 2], y - last[last.length - 1]) < 1.4) return;
		strokes = [...strokes.slice(0, -1), [...last, x, y]];
	}
	function up() {
		if (!drawing) return;
		drawing = false;
		send();
	}
	function undo(all = false) {
		strokes = all ? [] : strokes.slice(0, -1);
		sfx('tick2');
		send();
	}
	const line = (s: number[]) => s.reduce((d, v, i) => d + (i % 2 ? ` ${v}` : `${i ? 'L' : 'M'}${v}`), '') + (s.length === 2 ? 'h0.1' : '');
	const example = $derived((result?.reveal as { example: string[] } | undefined)?.example);
</script>

<p class="word"><span class="soft">Draw</span> {a(p.word)}</p>
<!-- svelte-ignore a11y_no_static_element_interactions -->
<svg bind:this={el} viewBox="0 0 100 100" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} aria-label="Draw here">
	{#each strokes as s, i (i)}<path d={line(s)} />{/each}
</svg>
{#if example}
	<div class="like"><svg viewBox="-4 -4 108 108" aria-hidden="true">{#each example as s, i (i)}<polyline points={s} />{/each}</svg><span class="soft">One way to draw it</span></div>
{:else}
	<div class="bar">
		<p class:hit role="status">{said}</p>
		<button class="round-btn" onclick={() => undo()} disabled={!strokes.length} aria-label="Undo the last line"><Icon name="undo" /></button>
		<button class="round-btn" onclick={() => undo(true)} disabled={!strokes.length} aria-label="Start again"><Icon name="erase" /></button>
	</div>
{/if}

<style>
	.word { text-align: center; font-size: 28px; font-weight: 800; padding: 2px 0 10px; }
	.word .soft { font-weight: 500; }
	svg { width: min(100%, 420px, 56cqh); aspect-ratio: 1; margin: 0 auto; border-radius: 22px; background: #f6f7f9; touch-action: none; cursor: crosshair; }
	path { fill: none; stroke: #15161a; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
	.bar { display: flex; align-items: center; gap: 10px; width: min(100%, 420px); margin: 12px auto 0; }
	.bar p { flex: 1; font-size: 18px; font-weight: 650; }
	.bar .hit { color: var(--good); }
	.bar button:disabled { opacity: 0.4; }
	.like { display: flex; align-items: center; justify-content: center; gap: 12px; padding-top: 12px; }
	.like svg { width: 64px; margin: 0; border-radius: 12px; }
	polyline { fill: none; stroke: #15161a; stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; }
</style>
