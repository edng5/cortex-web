<!-- The record book: career totals, and the matches one by one. -->
<script lang="ts">
	import { LEVELS } from './ai';
	import MatchStats from './MatchStats.svelte';
	import { KEPT, accuracy, clock, kmh, possession, struckIn, type Book, type MatchRecord } from './stats';

	let { book, loggedIn }: { book: Book; loggedIn: boolean } = $props();

	let tab = $state<'totals' | 'matches'>('totals');
	/** The match opened out in the list. */
	let open = $state<string | null>(null);

	const c = $derived(book.career);
	const tiles = $derived<[string, string][]>([
		['Played', `${c.played}`],
		['Won', `${c.won}`],
		['Lost', `${c.played - c.won}`],
		['Win rate', `${c.played ? Math.round((100 * c.won) / c.played) : 0}%`],
		['Streak', c.run > 0 ? `${c.run} won` : c.run < 0 ? `${-c.run} lost` : '–'],
		['Best run', c.bestRun ? `${c.bestRun} won` : '–'],
		['Goals for', `${c.scored}`],
		['Goals against', `${c.conceded}`],
		['Biggest win', c.biggest ? `${c.biggest[0]}–${c.biggest[1]}` : '–'],
		['Shots', `${c.sum.shots}`],
		['Shot accuracy', `${accuracy(c.sum)}%`],
		['Possession', `${possession(c.sum.hold, c.contested)}%`],
		['Goalie saves', `${c.sum.saves}`],
		['Blocks', `${c.sum.blocks}`],
		['Passes', `${c.sum.passes}`],
		['Longest run', `${c.sum.chain} passes`],
		['Perfect traps', `${c.sum.perfect}`],
		['Fastest shot', `${kmh(c.sum.top)} km/h`],
		['Skill points', `${c.sum.pts}`],
		['Golden goals', `${c.sum.gold}`],
		['Own goals', `${c.sum.own}`],
		['Time played', clock(c.secs)]
	]);
	const RODS = ['Goalie', 'Defence', 'Midfield', 'Attack'];
	const rods = $derived(RODS.map((name, i) => ({ name, n: c.sum.rods[i], share: struckIn(c.sum) ? c.sum.rods[i] / struckIn(c.sum) : 0 })).reverse());
	const foes = $derived(
		[...LEVELS.map((name, i) => [`CPU ${name}`, `cpu${i}`]), ['Online 1 v 1', '1v1'], ['Online 2 v 2', '2v2']].map(([name, key]) => ({ name, record: c.by[key] }))
	);
	const skills = $derived(Object.entries(c.sum.skills).sort((a, b) => b[1] - a[1]));

	const when = (at: number) => new Date(at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
	const how = (m: MatchRecord) => (m.kind == 'solo' ? 'Single player' : `Online ${m.kind.replace('v', ' v ')}${m.pair ? ` (${m.pair})` : ''}`);
</script>

<div class="book">
	<div class="tabs" role="tablist">
		<button role="tab" aria-selected={tab == 'totals'} class:on={tab == 'totals'} onclick={() => (tab = 'totals')}>Totals</button>
		<button role="tab" aria-selected={tab == 'matches'} class:on={tab == 'matches'} onclick={() => (tab = 'matches')}>Match history</button>
	</div>
	<div class="scroll">
		{#if !c.played}
			<p class="note">No matches yet. Play one to the end and it shows up here.</p>
		{:else if tab == 'totals'}
			<ul class="tiles">
				{#each tiles as [label, value] (label)}<li><small>{label}</small><b>{value}</b></li>{/each}
			</ul>
			<h3>Where your goals come from</h3>
			<ul class="bars">
				{#each rods as r (r.name)}<li><span>{r.name}</span><i><em style="width: {r.share * 100}%"></em></i><b>{r.n}</b></li>{/each}
			</ul>
			<h3>Won and lost</h3>
			<ul class="foes">
				{#each foes as f (f.name)}<li><span>{f.name}</span><b>{f.record ? `${f.record[0]} – ${f.record[1]}` : 'not played'}</b></li>{/each}
			</ul>
			{#if skills.length}
				<h3>Skill shots</h3>
				<ul class="foes">
					{#each skills as [name, n] (name)}<li><span>{name}</span><b>×{n}</b></li>{/each}
				</ul>
			{/if}
		{:else}
			<ul class="matches">
				{#each book.matches as m (m.id)}
					<li>
						<button class="match" aria-expanded={open == m.id} onclick={() => (open = open == m.id ? null : m.id)}>
							<em class:won={m.won}>{m.won ? 'W' : 'L'}</em>
							<b>{m.score[0]} – {m.score[1]}</b>
							<span>vs {m.vs}<small>{how(m)}{m.mate ? ` with ${m.mate}` : ''} · {clock(m.secs)} · {when(m.at)}{m.forfeit ? ' · forfeit' : ''}</small></span>
							<i aria-hidden="true">{open == m.id ? '▲' : '▼'}</i>
						</button>
						{#if open == m.id}<div class="detail"><MatchStats rec={m} /></div>{/if}
					</li>
				{/each}
			</ul>
			{#if c.played > book.matches.length}<p class="note">The latest {KEPT} matches are listed. Totals count them all.</p>{/if}
		{/if}
		{#if !loggedIn}<p class="note">Kept in this browser. Log in to keep your record with your account.</p>{/if}
	</div>
</div>

<style>
	.book {
		display: flex;
		flex-direction: column;
		gap: 8px;
		min-height: 0;
		flex: 0 1 auto;
	}
	.scroll {
		min-height: 0;
		overflow: auto;
	}
	.tabs {
		display: flex;
		justify-content: center;
		gap: 6px;
	}
	.tabs button {
		padding: 6px 14px;
		border: 3px solid #0b2a14;
		border-radius: 9px;
		background: #0c2a19;
		color: inherit;
		font: 800 12px system-ui, sans-serif;
		text-transform: uppercase;
		cursor: pointer;
	}
	.tabs button.on {
		border-color: #ffe14a;
		background: #1d5a33;
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	h3 {
		margin: 12px 0 6px;
		font: 900 12px 'Arial Black', 'Arial Bold', Gadget, Arial, sans-serif;
		text-transform: uppercase;
		color: #9ff08a;
	}
	.note {
		margin: 10px 0 2px;
		font-size: 12.5px;
		text-align: center;
		color: #bfe8c4;
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
		gap: 6px;
	}
	.tiles li {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		padding: 7px 4px;
		border-radius: 8px;
		background: #0c2a19;
		text-align: center;
	}
	.tiles small {
		font-size: 10.5px;
		text-transform: uppercase;
		color: #bfe8c4;
	}
	.tiles b {
		font: 900 15px 'Arial Black', 'Arial Bold', Gadget, Arial, sans-serif;
		color: #ffe14a;
	}
	.bars li {
		display: grid;
		grid-template-columns: 74px 1fr 34px;
		align-items: center;
		gap: 8px;
		padding: 3px 0;
		font-size: 13px;
	}
	.bars i {
		height: 10px;
		border-radius: 5px;
		background: #0c2a19;
		overflow: hidden;
	}
	.bars em {
		display: block;
		height: 100%;
		background: #4cc55e;
	}
	.bars b {
		text-align: right;
	}
	.foes {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
		gap: 4px 10px;
	}
	.foes li {
		display: flex;
		justify-content: space-between;
		gap: 8px;
		padding: 4px 8px;
		border-radius: 7px;
		background: #0c2a19;
		font-size: 12.5px;
	}
	.matches {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.match {
		display: grid;
		grid-template-columns: 26px 58px 1fr 14px;
		align-items: center;
		gap: 8px;
		width: 100%;
		padding: 7px 9px;
		border: 0;
		border-radius: 9px;
		background: #0c2a19;
		color: inherit;
		font: 13px system-ui, sans-serif;
		text-align: left;
		cursor: pointer;
	}
	.match:hover {
		background: #1c4a2d;
	}
	.match em {
		display: grid;
		place-items: center;
		width: 26px;
		height: 26px;
		border-radius: 7px;
		background: #b3362e;
		font: 900 13px 'Arial Black', 'Arial Bold', Gadget, Arial, sans-serif;
	}
	.match em.won {
		background: #2f9e44;
	}
	.match b {
		font: 900 15px 'Arial Black', 'Arial Bold', Gadget, Arial, sans-serif;
		white-space: nowrap;
	}
	.match span {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.match small {
		display: block;
		font-size: 11px;
		color: #bfe8c4;
	}
	.match i {
		font-style: normal;
		font-size: 10px;
		color: #9ff08a;
	}
	.detail {
		padding: 8px 2px 4px;
	}
</style>
