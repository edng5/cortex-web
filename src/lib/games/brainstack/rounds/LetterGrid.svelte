<!-- Drag (or tap) through touching letters to spell words; as many as you can. -->
<script lang="ts">
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, sfx }: RoundProps = $props();
	let trail = $state<number[]>([]);
	let found = $state<string[]>([]);
	let flash = $state<{ w: string; ok: boolean } | null>(null);
	let dragging = false;
	// svelte-ignore state_referenced_locally
	const codes = new Set<number>(p.codes);
	const code = (w: string) => {
		let h = 0x811c9dc5;
		for (const c of w) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
		return h;
	};
	const word = $derived(trail.map((i) => p.g[i]).join(''));
	const near = (a: number, b: number) => Math.abs((a % 4) - (b % 4)) <= 1 && Math.abs((a >> 2) - (b >> 2)) <= 1 && a !== b;
	const pts = (w: string) => [0, 0, 0, 1, 2, 4, 6, 9, 12][Math.min(8, w.length)];
	const points = $derived(found.reduce((a, w) => a + pts(w), 0));
	function step(i: number) {
		if (!live) return;
		const k = trail.indexOf(i);
		if (k === trail.length - 2 && k >= 0) trail = trail.slice(0, -1);
		else if (k < 0 && (!trail.length || near(trail[trail.length - 1], i))) {
			trail = [...trail, i];
			sfx('tick2');
		}
	}
	function finish() {
		if (!word) return;
		const w = word.toLowerCase();
		const ok = w.length >= 3 && codes.has(code(w)) && !found.includes(w);
		if (w.length >= 3) {
			flash = { w: found.includes(w) ? `${word}, already found` : ok ? `${word} +${pts(w)}` : `${word} isn’t a word`, ok };
			sfx(ok ? 'gem' : 'miss');
		}
		if (ok) {
			found = [w, ...found];
			set([...found], 'part');
		}
		trail = [];
	}
	function down(e: PointerEvent, i: number) {
		(e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
		dragging = true;
		// Tapping the last letter again finishes a word that was tapped out.
		if (trail.length > 2 && trail[trail.length - 1] === i) return finish();
		if (trail.length && !near(trail[trail.length - 1], i) && !trail.includes(i)) trail = [];
		step(i);
	}
	let moved = false;
	function over(e: PointerEvent) {
		if (!dragging) return;
		const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
		const i = Number(el?.closest<HTMLElement>('[data-i]')?.dataset.i ?? -1);
		if (i < 0 || i === trail[trail.length - 1]) return;
		// Only near the middle of a letter, so diagonals are easy.
		const r = el!.closest('[data-i]')!.getBoundingClientRect();
		if (Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) > r.width * 0.42) return;
		moved = true;
		step(i);
	}
	function up() {
		if (dragging && moved) finish();
		dragging = moved = false;
	}
	const rv = $derived(result?.reveal as { top: string[] } | undefined);
	const line = $derived(trail.map((i) => `${(i % 4) * 25 + 12.5},${(i >> 2) * 25 + 12.5}`).join(' '));
</script>

<svelte:window onpointermove={over} onpointerup={up} />

<p class="word" class:ok={!word && flash?.ok}>{word || flash?.w || ' '}</p>
<div class="grid">
	<svg viewBox="0 0 100 100" aria-hidden="true"><polyline points={line} /></svg>
	{#each p.g.split('') as c, i (i)}<button data-i={i} class:on={trail.includes(i)} onpointerdown={(e) => down(e, i)} aria-label={c}><span>{c}</span></button>{/each}
</div>
<p class="num sum"><b>{points}</b> points, {found.length} word{found.length === 1 ? '' : 's'}</p>
<div class="found">{#each found as w (w)}<span>{w}</span>{/each}</div>
{#if rv}<p class="soft">Longest ones there: {rv.top.join(', ')}</p>{:else if !found.length}<p class="soft tip">Drag across the letters, or tap them and tap the last one twice.</p>{/if}

<style>
	.word { min-height: 40px; text-align: center; font-size: 24px; font-weight: 800; letter-spacing: 0.04em; }
	.word.ok { color: var(--ink); }
	.grid { position: relative; display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; width: min(100%, 360px, 48cqh); margin: 2px auto 8px; touch-action: none; user-select: none; }
	svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 1; }
	polyline { fill: none; stroke: var(--ink); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; opacity: 0.6; }
	button { aspect-ratio: 1; padding: 0; border: 0; border-radius: 20px; background: var(--panel-2); box-shadow: inset 0 -5px 0 rgba(0, 0, 0, 0.18); font-size: clamp(26px, 8cqw, 36px); font-weight: 800; touch-action: none; }
	button.on { background: var(--key); color: var(--dark); }
	.sum { text-align: center; }
	.found { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; padding: 8px 0; }
	.found span { padding: 3px 10px; border-radius: 8px; background: var(--key); color: var(--dark); font-weight: 650; font-size: 14px; }
	.tip { text-align: center; font-size: 14px; }
</style>
