<!-- One chess move to find, or two for a mate. The side to move is always at the bottom. -->
<script lang="ts">
	import { fromFen, legalMoves, play as make, squareName, type ChessState, type Move } from '$lib/games/chess/rules';
	import Icon from '../Icon.svelte';
	import Board from './Board.svelte';
	import type { RoundProps } from './round';

	let { puzzle: p, result, live, set, submit, sfx }: RoundProps = $props();
	// svelte-ignore state_referenced_locally
	const first = fromFen(p.fen);
	const me = first.turn;
	let now = $state.raw<ChessState>(first);
	let picked = $state<number | null>(null);
	let done = $state<string[]>([]);
	let last = $state<{ from: number; to: number } | null>(null);
	let busy = $state(false);
	const need = $derived(p.mode === 'mate2' ? 2 : 1);
	const uci = (m: Move) => squareName(m.from) + squareName(m.to) + (m.promo ?? '');
	const from = (u: string) => legalMoves(now).find((m) => uci(m) === u)!;
	const open = $derived(live && !busy && done.length < need);
	const moves = $derived(open && picked !== null ? legalMoves(now).filter((m) => m.from === picked) : []);
	function pick(s: number) {
		if (!open) return;
		const m = moves.find((x) => x.to === s && (!x.promo || x.promo === 'q'));
		if (!m) {
			const c = now.board[s];
			picked = c !== '.' && (c === c.toUpperCase()) === (me === 'w') && s !== picked ? s : null;
			if (picked !== null) sfx('tap');
			return;
		}
		const u = uci(m);
		now = make(now, m);
		last = m;
		picked = null;
		done = [...done, u];
		sfx('move');
		set(done, done.length >= need);
		if (p.mode !== 'mate2' || done.length > 1) return;
		const r = p.replies[u];
		if (!r) return void (set(done, true), submit(done)); // already mate, or no reply: that's the answer
		busy = true;
		setTimeout(() => {
			const x = from(r);
			now = make(now, x);
			last = x;
			busy = false;
			sfx('move');
		}, 520);
	}
	function reset() {
		now = first;
		done = [];
		last = null;
		picked = null;
		set(null, false);
		sfx('tick2');
	}
	const rv = $derived(result?.reveal as { line?: string; best?: string; first?: string } | undefined);
	const sq = (u: string) => [(8 - +u[1]) * 8 + 'abcdefgh'.indexOf(u[0]), (8 - +u[3]) * 8 + 'abcdefgh'.indexOf(u[2])];
	const marks = $derived.by(() => {
		const out: Record<number, string> = {};
		const u = rv?.best ?? rv?.first;
		if (u) {
			const [a, b] = sq(u);
			out[a] = 'good';
			out[b] = 'best';
			return out;
		}
		if (last) {
			out[last.from] = 'from';
			out[last.to] = 'to';
		}
		if (picked !== null) out[picked] = 'from';
		return out;
	});
</script>

<p class="turn">
	{#if result}<b>{rv?.line}</b>{:else}<i class={me}></i> {me === 'w' ? 'White' : 'Black'} to play{p.mode === 'mate2' ? `, mate in two${done.length === 1 ? ': now finish it' : ''}` : ''}{/if}
</p>
<Board board={result ? first.board : now.board} flip={me === 'b'} {marks} dots={moves.map((m) => m.to)} onpick={pick} />
{#if !result && done.length && !busy}<button class="btn plain again" onclick={reset}><Icon name="undo" /> Take back</button>{/if}

<style>
	.turn { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 2px 0 6px; font-weight: 650; min-height: 30px; text-align: center; }
	.turn i { width: 16px; height: 16px; border-radius: 50%; border: 2px solid var(--ink); background: #fff; }
	.turn i.b { background: #15161a; }
	.again { align-self: center; min-height: 44px; padding: 0 18px 3px; font-size: 15px; }
</style>
