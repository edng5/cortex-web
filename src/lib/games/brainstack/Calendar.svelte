<!-- A month of grades, and the months before it: on your own page, and on other players' cards. -->
<script lang="ts">
	import Icon from './Icon.svelte';

	let { days, today }: { days: { day: string; grade: string; total?: number }[]; /** The day it is on the server. */ today: string } = $props();
	/** Months back from this one. */
	let back = $state(0);
	const by = $derived(new Map(days.map((d) => [d.day, d])));
	/** As 'YYYY-MM', which sorts by date. */
	const shown = $derived.by(() => {
		const [y, m] = today.split('-').map(Number);
		return new Date(Date.UTC(y, m - 1 - back, 1)).toISOString().slice(0, 7);
	});
	const first = $derived(days.reduce((a, d) => (d.day < a ? d.day : a), today).slice(0, 7));
	const cells = $derived.by(() => {
		const [y, m] = shown.split('-').map(Number);
		const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7, n = new Date(Date.UTC(y, m, 0)).getUTCDate();
		return [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => ({ n: i + 1, day: `${shown}-${String(i + 1).padStart(2, '0')}` }))] as ({ n: number; day: string } | null)[];
	});
	const played = $derived(days.filter((d) => d.day.startsWith(shown)).length);
	const name = $derived(new Date(`${shown}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC', ...(shown.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }) }));
	const tone = (g: string) => ({ A: 'sound', B: 'logic', C: 'knowledge', D: 'speed' })[g[0]];
</script>

<div class="bar">
	<h3>{name}</h3>
	<span class="soft small">{played} day{played === 1 ? '' : 's'} played</span>
	{#if first < today.slice(0, 7)}
		<button onclick={() => back++} disabled={shown <= first} aria-label="The month before"><Icon name="back" size={18} /></button>
		<button onclick={() => back--} disabled={!back} aria-label="The month after"><Icon name="next" size={18} /></button>
	{/if}
</div>
<div class="month">
	{#each ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as d, i (i)}<span class="soft small">{d}</span>{/each}
	{#each cells as c, i (i)}
		{#if c}{@const d = by.get(c.day)}<span class="day" class:now={c.day === today} style={d ? `background: var(--${tone(d.grade)}); color: var(--dark)` : ''} title={d ? `${c.n} ${name}: ${d.grade}${d.total === undefined ? '' : `, ${d.total} points`}` : ''}>{d ? d.grade : c.n}</span>{:else}<span></span>{/if}
	{/each}
</div>

<style>
	.bar { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
	h3 { margin: 0; font-size: 18px; }
	.bar span { flex: 1; }
	.bar button { display: grid; place-items: center; width: 38px; height: 34px; border: 0; border-radius: 11px; background: var(--panel-2); color: var(--ink); }
	.bar button:disabled { opacity: 0.35; cursor: default; }
	.month { display: grid; grid-template-columns: repeat(7, 1fr); gap: 5px; text-align: center; }
	.day { display: grid; place-items: center; aspect-ratio: 1; max-height: 46px; width: 100%; border-radius: 11px; background: var(--panel-2); color: var(--soft); font-size: 14px; font-weight: 700; }
	.day.now { box-shadow: 0 0 0 2px var(--ink); }
</style>
