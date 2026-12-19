<!-- For guests: what logging in gets them, and what it keeps safe. Only true things, and never in the way. -->
<script lang="ts">
	import { session } from '$lib/session.svelte';
	import CardFace from './CardFace.svelte';
	import Icon from './Icon.svelte';
	import type { Today } from './types';

	let { t, sfx }: { t: Today; sfx: (n: string) => void } = $props();
	const st = $derived(t.standing);
	const nth = (n: number) => `${n.toLocaleString('en-US')}${n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'}`;
	const title = $derived(st ? `You’re ${nth(st.rank)} today` : t.me.streak > 1 ? `Keep your ${t.me.streak}-day streak` : 'Log in for a free pack');
	const line = $derived(
		st
			? 'You’re on the board as a guest. Log in today and it goes up under your own name.'
			: t.me.streak > 1
				? 'It only lives in this browser for now. Log in and it’s safe, on every device.'
				: 'Everything you’ve done so far comes with you.'
	);
	function login() {
		sfx('tap');
		session.loginOpen = true;
	}
</script>

<section>
	<div class="top">
		<span class="fan" aria-hidden="true"><i><CardFace kind="shield" size={46} /></i><i><CardFace kind="hint" size={46} /></i><i><CardFace kind="pass" size={46} back /></i></span>
		<div><h3>{title}</h3><p class="small soft">{line}</p></div>
	</div>
	<ul>
		<li><Icon name="cards" size={18} /> <span><b>A free welcome pack:</b> a Streak Shield, a rare card and one more</span></li>
		<li><Icon name="plus" size={18} /> <span><b>Three cards every week,</b> not one</span></li>
		<li><Icon name="trophy" size={18} /> <span><b>Your name on the leaderboards,</b> plus leagues and friends</span></li>
	</ul>
	<button class="btn wide" onclick={login}>{st ? 'Log in and put your name on it' : 'Log in, it’s free'}</button>
</section>

<style>
	section { --key: var(--logic); padding: 16px; border-radius: 20px; background: linear-gradient(160deg, color-mix(in srgb, var(--logic) 26%, var(--panel)), var(--panel) 62%); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--logic) 60%, transparent); }
	.top { display: flex; align-items: center; gap: 14px; }
	h3 { margin: 0 0 2px; font-size: 19px; line-height: 1.2; }
	.fan { position: relative; flex: none; width: 84px; height: 74px; }
	.fan i { position: absolute; top: 2px; left: 19px; transform-origin: 50% 110%; filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.4)); }
	.fan i:nth-child(1) { transform: rotate(-17deg); }
	.fan i:nth-child(3) { transform: rotate(17deg); }
	ul { margin: 12px 0 14px; padding: 0; list-style: none; display: grid; gap: 7px; font-size: 14.5px; line-height: 1.3; }
	li { display: flex; gap: 10px; }
	li :global(svg) { flex: none; color: var(--logic); }
</style>
