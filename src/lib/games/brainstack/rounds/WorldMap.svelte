<!-- The world to pin: drag to move, pinch, scroll or use the buttons to zoom, tap to place a pin. -->
<script lang="ts" module>
	interface World { w: number; h: number; top: number; bottom: number; land: string; borders: string }
	let world: Promise<World> | null = null;
	const load = () => (world ??= fetch('/games/brainstack/world.json').then((r) => r.json()));
</script>

<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import Icon from '../Icon.svelte';

	let { pin, spots = [], crowd = [], live, onpin }: {
		pin: [number, number] | null;
		/** The real places (shown once the round is marked), each with the player's pin. */
		spots?: { name: string; at: [number, number]; got: [number, number] | null }[];
		crowd?: [number, number][];
		live: boolean;
		onpin: (at: [number, number]) => void;
	} = $props();

	let m = $state.raw<World | null>(null);
	let el = $state<HTMLElement>();
	let w = $state(400), h = $state(300);
	let cx = $state(1800), cy = $state(820), k = $state(0.1);
	const least = $derived(m ? Math.max(w / m.w, Math.min(h / m.h, 0.3)) : 0.1);
	onMount(() => void load().then((x) => { m = x; k = Math.max(w / x.w, h / x.h); hold(); }));

	const millerY = (lat: number) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * ((lat * Math.PI) / 180)));
	const at = ([lat, lon]: [number, number]): [number, number] => (m ? [((lon + 180) / 360) * m.w, ((m.top - millerY(Math.max(-58, Math.min(84, lat)))) / (m.top - m.bottom)) * m.h] : [0, 0]);
	const back = (x: number, y: number): [number, number] => {
		const my = m!.top - (y / m!.h) * (m!.top - m!.bottom);
		return [((Math.atan(Math.exp(my / 1.25)) - Math.PI / 4) / 0.4) * (180 / Math.PI), (x / m!.w) * 360 - 180];
	};
	const px = (p: [number, number]) => { const [x, y] = at(p); return [(x - cx) * k + w / 2, (y - cy) * k + h / 2]; };
	function hold() {
		if (!m) return;
		k = Math.max(least, Math.min(6, k));
		const hw = w / 2 / k, hh = h / 2 / k;
		cx = hw * 2 >= m.w ? m.w / 2 : Math.max(hw, Math.min(m.w - hw, cx));
		cy = hh * 2 >= m.h ? m.h / 2 : Math.max(hh, Math.min(m.h - hh, cy));
	}
	function zoom(f: number, x = w / 2, y = h / 2) {
		const was = k;
		k = Math.max(least, Math.min(6, k * f));
		cx += (x - w / 2) * (1 / was - 1 / k);
		cy += (y - h / 2) * (1 / was - 1 / k);
		hold();
	}
	const held = new Map<number, { x: number; y: number }>();
	let moved = 0;
	/** Where a pointer is on the map (which may be drawn scaled). */
	const spot = (e: MouseEvent) => {
		const r = el!.getBoundingClientRect(), z = r.width / w || 1;
		return { x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z };
	};
	function down(e: PointerEvent) {
		if ((e.target as HTMLElement).closest('button')) return;
		el!.setPointerCapture(e.pointerId);
		held.set(e.pointerId, spot(e));
		moved = held.size === 1 ? 0 : 99;
	}
	function move(e: PointerEvent) {
		const was = held.get(e.pointerId);
		if (!was) return;
		const now = spot(e);
		if (held.size === 1) {
			moved += Math.hypot(now.x - was.x, now.y - was.y);
			if (moved > 7) {
				cx -= (now.x - was.x) / k;
				cy -= (now.y - was.y) / k;
				hold();
			}
		} else {
			const other = [...held].find(([id]) => id !== e.pointerId)![1];
			const a = Math.hypot(was.x - other.x, was.y - other.y), b = Math.hypot(now.x - other.x, now.y - other.y);
			if (a > 10) zoom(b / a, (now.x + other.x) / 2, (now.y + other.y) / 2);
		}
		held.set(e.pointerId, now);
	}
	function up(e: PointerEvent) {
		const p = held.get(e.pointerId);
		held.delete(e.pointerId);
		if (!p || !m || !live || moved > 7 || e.type === 'pointercancel') return;
		onpin(back(cx + (p.x - w / 2) / k, cy + (p.y - h / 2) / k));
	}
	// The answer is in: show every real spot and the pins for them.
	$effect(() => {
		if (!m || !spots.length) return;
		const pts = spots.flatMap((s) => [at(s.at), ...(s.got ? [at(s.got)] : [])]);
		const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
		const a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys);
		k = Math.min((w - 110) / Math.max(90, b - a), (h - 120) / Math.max(90, d - c), 2.4);
		cx = (a + b) / 2;
		cy = (c + d) / 2;
		untrack(hold);
	});
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="map" bind:this={el} bind:clientWidth={w} bind:clientHeight={h} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onwheel={(e) => { e.preventDefault(); const p = spot(e); zoom(Math.exp(-e.deltaY * 0.0016), p.x, p.y); }}>
	{#if m}
		<svg width={w} height={h} aria-label="World map">
			<g transform="translate({w / 2 - cx * k} {h / 2 - cy * k}) scale({k})">
				<path class="land" d={m.land} />
				<path class="line" d={m.borders} vector-effect="non-scaling-stroke" />
			</g>
			{#each crowd as c, i (i)}{@const [x, y] = px(c)}<circle class="other" cx={x} cy={y} r="4.5" />{/each}
			{#each spots as s (s.name)}
				{@const [x, y] = px(s.at)}
				{#if s.got}{@const [gx, gy] = px(s.got)}<line x1={x} y1={y} x2={gx} y2={gy} /><circle class="mine" cx={gx} cy={gy} r="7" />{/if}
				<g transform="translate({x} {y})"><path class="real" d="M0 0C-3-8-10-13-10-20a10 10 0 0 1 20 0C10-13 3-8 0 0z" /><text y="17" x={x < 90 ? -12 : x > w - 90 ? 12 : 0} text-anchor={x < 90 ? 'start' : x > w - 90 ? 'end' : 'middle'}>{s.name}</text></g>
			{/each}
			{#if pin && !spots.length}{@const [x, y] = px(pin)}<g transform="translate({x} {y})"><path class="pin" d="M0 0C-3.5-10-13-16-13-25a13 13 0 0 1 26 0C13-16 3.5-10 0 0z" /><circle cy="-25" r="5" fill="#15161a" /></g>{/if}
		</svg>
	{/if}
	<div class="zoom">
		<button onclick={() => zoom(1.7)} aria-label="Zoom in"><Icon name="plus" /></button>
		<button onclick={() => zoom(1 / 1.7)} aria-label="Zoom out"><Icon name="minus" /></button>
	</div>
</div>

<style>
	.map { position: relative; flex: 1 1 240px; min-height: 200px; border-radius: 22px; overflow: hidden; background: var(--panel); touch-action: none; cursor: crosshair; user-select: none; }
	svg { display: block; position: absolute; inset: 0; }
	.land { fill: color-mix(in srgb, var(--key) 42%, var(--panel-2)); }
	.line { fill: none; stroke: var(--bg); stroke-width: 1; }
	.pin { fill: var(--bad); stroke: #fff; stroke-width: 2.5; }
	.real { fill: var(--good); stroke: #fff; stroke-width: 2; }
	.mine { fill: var(--bad); stroke: #fff; stroke-width: 2.5; }
	.other { fill: var(--eye); opacity: 0.75; }
	line { stroke: var(--ink); stroke-width: 2.5; stroke-dasharray: 2 6; stroke-linecap: round; }
	text { font: 700 14px Inter, system-ui, sans-serif; fill: var(--ink); stroke: var(--bg); stroke-width: 4; paint-order: stroke fill; }
	.zoom { position: absolute; right: 10px; bottom: 10px; display: grid; gap: 6px; }
	.zoom button { width: 42px; height: 42px; display: grid; place-items: center; border: 0; border-radius: 13px; background: var(--panel-2); color: var(--ink); box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.18); }
</style>
