<!-- "Something wrong?": a player says there's a mistake in a question. Enough of those, and one we haven't read is set aside. -->
<script lang="ts">
	import { post } from './api';

	let { puzzle, i, day, bench, sfx }: { puzzle: unknown; i: number; day: string; bench: boolean; sfx: (n: string) => void } = $props();
	let open = $state(false);
	let sent = $state(false);
	interface Item { q?: string; big?: string; emoji?: string; name?: string; options?: string[] }
	/** The round's questions, in words, to pick from. */
	const items = $derived.by(() => {
		const p = puzzle as { q?: string; words?: string[]; items?: Item[] };
		const list = (p.items ?? []).map((x) => [x.emoji, x.big, x.q].filter(Boolean).join(' ') || (x.options ?? []).join(', '));
		return list.length && list.every(Boolean) ? list : [p.words?.join(', ') ?? p.q ?? 'This question'];
	});
	async function send(n: number) {
		open = false;
		sent = true;
		sfx('tap');
		if (!bench) await post('flag', { i, day, n }).catch(() => {});
	}
</script>

{#if sent}<p class="soft small thanks" role="status">Thanks. We’ll look at it.</p>
{:else}<button class="ask" onclick={() => (items.length > 1 ? (open = true) : send(0))}>Spot a mistake?</button>{/if}
{#if open}
	<div class="sheet" role="dialog" aria-label="Which question is wrong?">
		<h3>Which one is wrong?</h3>
		<div class="list">{#each items as q, n (n)}<button onclick={() => send(n)}>{q}</button>{/each}</div>
		<button class="btn plain wide" onclick={() => (open = false)}>None of them</button>
	</div>
{/if}

<style>
	.ask { align-self: center; display: block; margin: 8px auto -4px; padding: 4px 10px; border: 0; background: none; color: var(--soft); font-size: 13px; text-decoration: underline; text-underline-offset: 3px; }
	.thanks { margin: 8px 0 -4px; padding: 4px; text-align: center; font-size: 13px; }
	.sheet { position: absolute; inset: auto 0 0; z-index: 8; display: flex; flex-direction: column; gap: 12px; max-height: 80cqh; padding: 18px 18px max(18px, env(safe-area-inset-bottom)); border-radius: 24px 24px 0 0; background: var(--panel-2); box-shadow: 0 -12px 40px rgba(0, 0, 0, 0.5); text-align: left; }
	h3 { margin: 0; font-size: 18px; }
	.list { display: flex; flex-direction: column; gap: 7px; min-height: 0; overflow-y: auto; }
	.list button { flex: none; }
	.list button { padding: 11px 14px; border: 0; border-radius: 12px; background: var(--panel); font-size: 15px; font-weight: 600; line-height: 1.3; text-align: left; }
	.list button:hover { background: var(--quiet); }
	.sheet .plain { --c: var(--quiet); flex: none; }
</style>
