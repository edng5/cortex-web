<!--
  Brainstack's logo: a brain built from six courses of blocks, one colour for each family of
  puzzle, and the name in letters drawn for it (no font needed).
-->
<script lang="ts">
	let { word = true, size = 40 }: { word?: boolean; size?: number } = $props();
</script>

{#snippet mark()}
	<g><rect x="30" y="0" width="27" height="14.4" rx="5.6" fill="#b98aff"/><rect x="59" y="0" width="22" height="14.4" rx="5.6" fill="#b98aff"/><rect x="14" y="16.4" width="33" height="14.4" rx="5.6" fill="#45a3ff"/><rect x="49" y="16.4" width="22" height="14.4" rx="5.6" fill="#45a3ff"/><rect x="73" y="16.4" width="20" height="14.4" rx="5.6" fill="#45a3ff"/><rect x="5" y="32.8" width="25" height="14.4" rx="5.6" fill="#ffbe2e"/><rect x="32" y="32.8" width="37" height="14.4" rx="5.6" fill="#ffbe2e"/><rect x="71" y="32.8" width="29" height="14.4" rx="5.6" fill="#ffbe2e"/><rect x="2" y="49.199999999999996" width="36" height="14.4" rx="5.6" fill="#37d688"/><rect x="40" y="49.199999999999996" width="24" height="14.4" rx="5.6" fill="#37d688"/><rect x="66" y="49.199999999999996" width="37" height="14.4" rx="5.6" fill="#37d688"/><rect x="8" y="65.6" width="23" height="14.4" rx="5.6" fill="#ff6f5e"/><rect x="33" y="65.6" width="31" height="14.4" rx="5.6" fill="#ff6f5e"/><rect x="66" y="65.6" width="34" height="14.4" rx="5.6" fill="#ff6f5e"/><rect x="46" y="82" width="18" height="14.4" rx="5.6" fill="#ff7dc0"/><rect x="66" y="82" width="27" height="14.4" rx="5.6" fill="#ff7dc0"/></g>
{/snippet}

{#if word}
	<svg viewBox="0 0 560 98" height={size} role="img" aria-label="Brainstack">
		{@render mark()}
		<g transform="translate(130 80)">
			<g fill="none" stroke="currentColor" stroke-width="11.5" stroke-linecap="round" stroke-linejoin="round"><path transform="translate(0.0)" d="M0-58V0M0-17a17 17 0 1 0 34 0a17 17 0 1 0-34 0"/><path transform="translate(52.5)" d="M0 0V-34M0-17A17 17 0 0 1 15-33.900"/><path transform="translate(80.0)" d="M0-17a17 17 0 1 0 34 0a17 17 0 1 0-34 0M34-34V0"/><path transform="translate(137.5)" d="M0-34V0"/><path transform="translate(161.0)" d="M0 0V-34M0-17A17 17 0 0 1 34-17V0"/><path transform="translate(213.5)" d="M25-27.500C22.500-32 18-34 13-34C5.500-34 1.500-30.500 1.500-25.500C1.500-19.500 7.500-18 13.500-17C20-16 26.500-14.500 26.500-8.500C26.500-3 21 0 13.500 0C7 0 2-2.500 0-7"/><path transform="translate(258.5)" d="M5-50V-11A11 11 0 0 0 16 0H19M-5-34H18"/><path transform="translate(289.0)" d="M0-17a17 17 0 1 0 34 0a17 17 0 1 0-34 0M34-34V0"/><path transform="translate(341.5)" d="M30.500-27.500A17 17 0 1 0 30.500-6.500"/><path transform="translate(391.0)" d="M0-58V0M24-34L1-12M9-19.500L26 0"/></g>
			<rect x="131.0" y="-60" width="13" height="13" rx="4" fill="#ffbe2e" />
		</g>
	</svg>
{:else}
	<svg viewBox="0 0 104 98" height={size} role="img" aria-label="Brainstack">{@render mark()}</svg>
{/if}

<style>
	svg {
		display: block;
		max-width: 100%;
	}
</style>
