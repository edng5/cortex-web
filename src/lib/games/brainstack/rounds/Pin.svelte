<!-- Pin places on the world map: three cities in turn, or where a picture was taken. -->
<script lang="ts">
	import WorldMap from './WorldMap.svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, sfx }: RoundProps = $props();
	let got = $state<([number, number] | null)[]>([]);
	let pin = $state<[number, number] | null>(null);
	let big = $state(false);
	const n = $derived(p.items.length);
	const at = $derived(Math.min(got.length, n - 1));
	const one = $derived(n === 1);
	function place(a: [number, number]) {
		pin = a;
		sfx('move');
		set(one ? pin : [...got, pin], one || got.length === n - 1);
	}
	function next() {
		got = [...got, pin];
		pin = null;
		sfx('lock');
		set(got, false);
	}
	const rv = $derived(result?.reveal as { pins: { name: string; at: [number, number]; got: [number, number] | null }[]; credit?: string; page?: string } | undefined);
</script>

{#if p.pic}
	<button class="photo" class:big={big && !rv} onclick={() => ((big = !big), sfx('tap'))} aria-label={big ? 'Make the picture smaller' : 'Make the picture bigger'}><img src="/api/brainstack/pic?id={p.pic}" alt="The place to find" draggable="false" /></button>
{/if}
{#if !rv}
	<p class="ask">{#if !one}<span class="soft num of">{at + 1} of {n}</span>{/if}<b>{p.items[at].name}</b>{#if p.items[at].hint}<span class="soft">, {p.items[at].hint}</span>{/if}</p>
{/if}
{#if !big || rv}
	<WorldMap {pin} live={live && !rv} spots={rv?.pins ?? []} crowd={result?.crowd?.pins ?? []} onpin={place} />
{/if}
{#if !rv && !one && got.length < n - 1}
	<button class="btn next" class:idle={!pin} onclick={() => pin && next()}>{pin ? 'Next city' : 'Tap the map'}</button>
{/if}
{#if rv?.credit}<p class="soft credit"><a href={rv.page} target="_blank" rel="noopener noreferrer">{rv.credit}</a></p>{:else if rv && result?.crowd?.total}<p class="soft credit">Purple dots: where others pinned.</p>{/if}

<style>
	.photo { flex: 1 1 190px; min-height: 130px; max-height: 280px; margin-bottom: 8px; padding: 0; border: 0; border-radius: 22px; overflow: hidden; background: var(--dark); }
	.photo.big { max-height: none; flex: 1; }
	img { display: block; width: 100%; height: 100%; object-fit: cover; }
	.big img { object-fit: contain; }
	.ask { padding: 2px 2px 8px; font-size: 18px; }
	.ask b { font-size: 21px; }
	.of { margin-right: 8px; }
	.next { align-self: center; margin-top: 10px; min-height: 46px; padding: 0 26px 3px; font-size: 16px; }
	.credit { font-size: 12px; padding-top: 6px; text-align: center; }
	.credit a { color: inherit; }
</style>
