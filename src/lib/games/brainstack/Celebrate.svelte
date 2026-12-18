<!--
  A good score, celebrated: bigger the better it was. 80 and up gets confetti or a tumble of blocks;
  88, shooting stars; 95, fire or fireworks; 100, the lot. It never gets in the way of a tap.
-->
<script lang="ts">
	import { onMount } from 'svelte';

	let { tier, floor = 0 }: { tier: 1 | 2 | 3 | 4; /** How much of the bottom is covered (flames rise from there). */ floor?: number } = $props();
	let el: HTMLCanvasElement;

	const COLS = ['#ffbe2e', '#45a3ff', '#ff7dc0', '#b98aff', '#ff6f5e', '#37d688'];
	const GOLD = ['#ffe08a', '#ffbe2e', '#fff6d8', '#ff9d3c'];
	interface Bit { k: 'paper' | 'block' | 'spark' | 'star' | 'flame' | 'ember' | 'shell'; x: number; y: number; vx: number; vy: number; r: number; spin: number; s: number; c: string; life: number; age: number; wait: number }

	onMount(() => {
		const ctx = el.getContext('2d')!;
		const dpr = Math.min(2, devicePixelRatio || 1), W = el.clientWidth, H = el.clientHeight, base = H - floor;
		el.width = W * dpr;
		el.height = H * dpr;
		ctx.scale(dpr, dpr);
		const R = (a: number, b: number) => a + Math.random() * (b - a), pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
		let bits: Bit[] = [];
		const add = (b: Partial<Bit>) => bits.push({ k: 'paper', x: W / 2, y: H / 2, vx: 0, vy: 0, r: 0, spin: 0, s: 6, c: pick(COLS), life: 2, age: 0, wait: 0, ...b });

		const confetti = (n: number, cols = COLS) => {
			// From both bottom corners, up and across.
			for (let i = 0; i < n; i++) {
				const left = i % 2 === 0;
				add({ x: left ? -6 : W + 6, y: base - R(0, 60), vx: (left ? 1 : -1) * R(90, 460), vy: -R(380, 880), r: R(0, 6), spin: R(-9, 9), s: R(6, 11), c: pick(cols), life: R(1.8, 3), wait: R(0, 0.25) });
			}
		};
		const tumble = () => {
			for (let i = 0; i < 26; i++) add({ k: 'block', x: R(0.06, 0.94) * W, y: -R(20, 220), vx: R(-30, 30), vy: R(60, 200), r: R(-0.6, 0.6), spin: R(-3, 3), s: R(15, 30), life: 3, wait: R(0, 0.5) });
		};
		const stars = (n: number) => {
			for (let i = 0; i < n; i++) {
				const v = R(620, 980);
				add({ k: 'star', x: R(-0.3, 0.75) * W, y: R(-60, base * 0.35), vx: v * 0.82, vy: v * 0.5, s: R(2, 3.6), c: pick(GOLD.slice(0, 3)), life: R(0.7, 1.2), wait: i * 0.17 + R(0, 0.1) });
			}
		};
		const burst = (x: number, y: number, c: string[]) => {
			for (let i = 0; i < 54; i++) {
				const t = R(0, 6.28), v = R(60, 330);
				add({ k: 'spark', x, y, vx: Math.cos(t) * v, vy: Math.sin(t) * v, s: R(1.6, 3), c: pick(c), life: R(0.8, 1.5) });
			}
		};
		const works = (n: number) => {
			for (let i = 0; i < n; i++) {
				const y = R(0.14, 0.42) * base;
				add({ k: 'shell', x: R(0.16, 0.84) * W, y: base, vy: -Math.sqrt(2 * 420 * (base - y)), s: 2.6, life: 9, wait: i * 0.34 });
			}
		};
		let burning = 0;

		// Two ways for each, so the same score doesn't always look the same.
		const twist = Math.random() < 0.5;
		if (tier === 1) {
			if (twist) confetti(70);
			else tumble();
		}
		if (tier === 2) {
			stars(9);
			if (twist) confetti(40);
		}
		if (tier === 3) {
			if (twist) {
				burning = 1.9;
				stars(4);
			} else {
				works(5);
				confetti(40);
			}
		}
		if (tier === 4) {
			burning = 2.6;
			works(7);
			stars(8);
			confetti(90, [...COLS, ...GOLD]);
		}

		let last = performance.now(), frame = 0, flash = tier === 4 ? 1 : 0;
		const draw = (t: number) => {
			const dt = Math.max(0, Math.min(0.033, (t - last) / 1000));
			last = t;
			ctx.clearRect(0, 0, W, H);
			if (flash > 0) {
				ctx.fillStyle = `rgba(255, 236, 180, ${flash * 0.55})`;
				ctx.fillRect(0, 0, W, H);
				flash -= dt * 2.6;
			}
			if (burning > 0) {
				burning -= dt;
				const full = Math.min(1, burning * 1.6);
				for (let i = 0; i < 7; i++) add({ k: 'flame', x: R(-0.02, 1.02) * W, y: base + R(0, 14), vx: R(-16, 16), vy: -R(130, 330) * (0.5 + full / 2), s: R(20, 46) * (0.6 + full * 0.4), life: R(0.45, 0.95) });
				if (Math.random() < 0.7) add({ k: 'ember', x: R(0, 1) * W, y: base, vx: R(-50, 50), vy: -R(220, 520), s: R(1.2, 2.6), c: pick(GOLD), life: R(0.9, 1.7) });
			}
			const now = bits, next: Bit[] = [];
			bits = next;
			for (const b of now) {
				if ((b.wait -= dt) > 0) {
					next.push(b);
					continue;
				}
				b.age += dt;
				if (b.k === 'shell') {
					b.vy += 420 * dt;
					if (b.vy >= 0) {
						burst(b.x, b.y, [b.c, '#ffffff', pick(COLS)]);
						continue;
					}
				} else if (b.k === 'paper') {
					b.vy = (b.vy + 720 * dt) * (1 - 0.9 * dt);
					b.vx *= 1 - 1.5 * dt;
				} else if (b.k === 'block') b.vy += 620 * dt;
				else if (b.k === 'spark') {
					b.vx *= 1 - 1.8 * dt;
					b.vy = b.vy * (1 - 1.8 * dt) + 130 * dt;
				}
				b.x += b.vx * dt;
				b.y += b.vy * dt;
				b.r += b.spin * dt;
				const left = 1 - b.age / b.life;
				if (left <= 0 || b.y > H + 60) continue;
				next.push(b);
				ctx.save();
				ctx.translate(b.x, b.y);
				if (b.k === 'paper') {
					const flat = Math.cos(b.r * 2.3);
					ctx.globalAlpha = Math.min(1, left * 3);
					ctx.rotate(b.r);
					ctx.fillStyle = b.c;
					ctx.fillRect(-b.s / 2, (-b.s / 2) * flat, b.s, b.s * 0.62 * flat || 1);
				} else if (b.k === 'block') {
					ctx.globalAlpha = Math.min(1, left * 3);
					ctx.rotate(b.r);
					ctx.fillStyle = b.c;
					ctx.beginPath();
					ctx.roundRect(-b.s, -b.s * 0.3, b.s * 2, b.s * 0.6, b.s * 0.16);
					ctx.fill();
					ctx.fillStyle = 'rgba(255,255,255,0.3)';
					ctx.fillRect(-b.s * 0.9, -b.s * 0.3, b.s * 1.8, b.s * 0.1);
				} else if (b.k === 'star') {
					const len = 170 * Math.min(1, b.age * 5);
					ctx.rotate(Math.atan2(b.vy, b.vx));
					ctx.globalAlpha = Math.min(1, left * 2.4);
					const g = ctx.createLinearGradient(-len, 0, 0, 0);
					g.addColorStop(0, 'rgba(255,255,255,0)');
					g.addColorStop(1, b.c);
					ctx.strokeStyle = g;
					ctx.lineWidth = b.s * 1.5;
					ctx.lineCap = 'round';
					ctx.beginPath();
					ctx.moveTo(-len, 0);
					ctx.lineTo(0, 0);
					ctx.stroke();
					ctx.fillStyle = '#fff';
					ctx.beginPath();
					for (let i = 0; i < 8; i++) {
						const q = (i * Math.PI) / 4 + b.age * 5, d = i % 2 ? b.s * 1.1 : b.s * 3.4;
						ctx.lineTo(Math.cos(q) * d, Math.sin(q) * d);
					}
					ctx.fill();
					if (Math.random() < 0.6) next.push({ ...b, k: 'ember', vx: R(-24, 24), vy: R(-10, 50), s: R(0.8, 1.9), life: R(0.35, 0.8), age: 0, wait: 0 });
				} else if (b.k === 'flame') {
					// Bright at the heart, red as it cools; the brightness adds up where they cross.
					ctx.globalCompositeOperation = 'lighter';
					const s = b.s * (0.35 + left * 0.75), g = ctx.createRadialGradient(0, 0, 0, 0, 0, s);
					g.addColorStop(0, `rgba(255, ${Math.round(110 + 120 * left)}, ${Math.round(30 + 60 * left)}, ${0.5 * left})`);
					g.addColorStop(0.5, `rgba(255, ${Math.round(60 + 60 * left)}, 10, ${0.26 * left})`);
					g.addColorStop(1, 'rgba(160, 20, 0, 0)');
					ctx.fillStyle = g;
					ctx.scale(1, 1.5);
					ctx.beginPath();
					ctx.arc(0, 0, s, 0, 6.3);
					ctx.fill();
				} else {
					ctx.globalAlpha = Math.max(0, Math.min(1, left * 1.6));
					ctx.globalCompositeOperation = 'lighter';
					ctx.fillStyle = b.c;
					ctx.beginPath();
					ctx.arc(0, 0, b.s, 0, 6.3);
					ctx.fill();
				}
				ctx.restore();
			}
			if (bits.length || burning > 0 || flash > 0) frame = requestAnimationFrame(draw);
		};
		frame = requestAnimationFrame(draw);
		return () => cancelAnimationFrame(frame);
	});
</script>

<canvas bind:this={el} aria-hidden="true"></canvas>

<style>
	canvas { position: absolute; inset: 0; z-index: 2; width: 100%; height: 100%; pointer-events: none; }
</style>
