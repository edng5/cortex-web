<!-- What each gate does, as a table: which wires coming in make it ON. Shown before Logic Gates starts, and under it. -->
<script lang="ts">
	let { kinds = ['AND', 'OR', 'XOR', 'NOT'] }: { kinds?: string[] } = $props();
	/** Is it on with both wires on, one on, and neither? */
	const ON: Record<string, [boolean, boolean, boolean]> = { AND: [true, false, false], OR: [true, true, false], XOR: [false, true, false] };
	const SAY: Record<string, string> = { AND: 'needs both', OR: 'needs one or both', XOR: 'needs exactly one', NOT: 'one wire: flips it' };
	const two = $derived(['AND', 'OR', 'XOR'].filter((k) => kinds.includes(k)));
</script>

{#snippet lamp(on: boolean)}<i class="lamp" class:on></i>{/snippet}
{#snippet out(on: boolean)}<span class="out" class:on>{on ? 'ON' : 'off'}</span>{/snippet}

<table>
	<thead>
		<tr><th>Wires in</th>{#each [[true, true], [true, false], [false, false]] as [a, b], i (i)}<th aria-label={['both on', 'one on', 'both off'][i]}>{@render lamp(a)}{@render lamp(b)}</th>{/each}</tr>
	</thead>
	<tbody>
		{#each two as k (k)}<tr><th><b>{k}</b> <span>{SAY[k]}</span></th>{#each ON[k] as v, i (i)}<td>{@render out(v)}</td>{/each}</tr>{/each}
		{#if kinds.includes('NOT')}<tr><th><b>NOT</b> <span>{SAY.NOT}</span></th><td colspan="3" class="flip">{@render lamp(true)} {@render out(false)} <em></em> {@render lamp(false)} {@render out(true)}</td></tr>{/if}
	</tbody>
</table>

<style>
	table { width: min(100%, 390px); margin: 0 auto; border-spacing: 0 2px; font-size: 13.5px; line-height: 1.2; }
	th { text-align: left; font-weight: 500; color: var(--soft); padding: 3px 6px 3px 10px; border-radius: 10px 0 0 10px; }
	thead th { padding-block: 0; font-size: 12.5px; }
	thead th:not(:first-child), td { width: 58px; text-align: center; padding: 3px 2px; }
	tbody th, td { background: var(--panel); }
	tr > :last-child { border-radius: 0 10px 10px 0; }
	b { color: var(--ink); font-weight: 800; margin-right: 3px; }
	.lamp { display: inline-block; width: 11px; height: 11px; margin: 0 2px; border-radius: 50%; box-shadow: inset 0 0 0 2px var(--soft); vertical-align: -1px; }
	.lamp.on { background: var(--knowledge); box-shadow: 0 0 8px color-mix(in srgb, var(--knowledge) 60%, transparent); }
	.out { color: var(--soft); opacity: 0.75; }
	.out.on { display: inline-block; padding: 1px 8px; border-radius: 7px; background: var(--knowledge); color: var(--dark); font-weight: 800; opacity: 1; }
	.flip em { display: inline-block; width: 18px; }
</style>
