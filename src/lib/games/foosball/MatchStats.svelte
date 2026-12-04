<!-- One match's numbers, yours beside theirs (the better of each picked out). -->
<script lang="ts">
	import { accuracy, kmh, possession, type MatchRecord, type Side } from './stats';

	let { rec, you = 'You' }: { rec: MatchRecord; you?: string } = $props();

	type Row = { label: string; of: (s: Side) => number; unit?: string; low?: boolean; arcade?: boolean };
	const ROWS: Row[] = [
		{ label: 'Shots', of: (s) => s.shots },
		{ label: 'Shot accuracy', of: (s) => accuracy(s), unit: '%' },
		{ label: 'Goals from attack', of: (s) => s.rods[3] },
		{ label: 'Goals from midfield', of: (s) => s.rods[2] },
		{ label: 'Goals from defence', of: (s) => s.rods[1] },
		{ label: 'Goals from the goalie', of: (s) => s.rods[0] },
		{ label: 'Golden goals (worth 2)', of: (s) => s.gold, arcade: true },
		{ label: 'Goalie saves', of: (s) => s.saves },
		{ label: 'Blocks', of: (s) => s.blocks },
		{ label: 'Possession', of: (s) => possession(s.hold, rec.sides[0].hold + rec.sides[1].hold), unit: '%' },
		{ label: 'Passes', of: (s) => s.passes },
		{ label: 'Longest passing run', of: (s) => s.chain },
		{ label: 'Traps', of: (s) => s.traps },
		{ label: 'Perfect traps', of: (s) => s.perfect },
		{ label: 'Fastest shot', of: (s) => kmh(s.top), unit: ' km/h' },
		{ label: 'Skill points', of: (s) => s.pts },
		{ label: 'Power-ups grabbed', of: (s) => s.items, arcade: true },
		{ label: 'Own goals', of: (s) => s.own, low: true }
	];
	const rows = $derived(ROWS.filter((r) => rec.arcade || !r.arcade).map((r) => ({ ...r, a: r.of(rec.sides[0]), b: r.of(rec.sides[1]) })));
	const better = (a: number, b: number, low = false) => a != b && a > b != low;
	const skills = $derived(Object.entries(rec.sides[0].skills).sort((a, b) => b[1] - a[1]));
</script>

<table>
	<thead>
		<tr><th>{you}</th><th></th><th>{rec.vs}</th></tr>
	</thead>
	<tbody>
		{#each rows as r (r.label)}
			<tr>
				<td class:top={better(r.a, r.b, r.low)}>{r.a}{r.unit ?? ''}</td>
				<th scope="row">{r.label}</th>
				<td class:top={better(r.b, r.a, r.low)}>{r.b}{r.unit ?? ''}</td>
			</tr>
		{/each}
	</tbody>
</table>
{#if skills.length}
	<p>Your skill shots: {skills.map(([name, n]) => (n > 1 ? `${name} ×${n}` : name)).join(' · ')}</p>
{/if}

<style>
	table {
		width: 100%;
		border-collapse: collapse;
		table-layout: fixed;
		font-size: 13px;
	}
	thead th {
		padding: 2px 6px 5px;
		font-size: 11px;
		text-transform: uppercase;
		color: #9ff08a;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	thead th:nth-child(2) {
		width: 46%;
	}
	tbody tr:nth-child(odd) {
		background: rgba(5, 21, 11, 0.45);
	}
	td,
	tbody th {
		padding: 3px 6px;
		text-align: center;
	}
	tbody th {
		font-weight: 400;
		color: #bfe8c4;
	}
	td {
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	td.top {
		color: #ffe14a;
	}
	p {
		margin: 6px 0 0;
		font-size: 12px;
		line-height: 1.45;
		text-align: center;
		color: #9ff08a;
	}
</style>
