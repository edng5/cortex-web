<!-- Connect Wildbytes: Cortex Core (the Windows game) to your account, and see which PCs are signed in. -->
<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { session } from '$lib/session.svelte';
	import LoginModal from '$lib/components/LoginModal.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	$effect.pre(() => session.init({ user: data.user, quota: null, auth: data.auth }));
	// Signed in through the pop-up: reload this page's data (the device list).
	$effect(() => {
		if (session.user && !data.user) void invalidateAll();
	});
	let code = $state('');
	$effect.pre(() => {
		if (!code && data.code) code = data.code;
	});
	const when = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
</script>

<svelte:head><title>Connect Wildbytes: Cortex Core</title></svelte:head>

<main class="wb-pair">
	<img class="logo" src="/wildbytes_title.svg" alt="Wildbytes: Cortex Core" />
	{#if form?.connected}
		<section class="card ok">
			<h1>Connected</h1>
			<p>Go back to the game: it signs in by itself in a moment. You can close this page.</p>
		</section>
	{:else if !data.user}
		<section class="card">
			<h1>Sign in to play online</h1>
			<p>Sign in with your account on this site, then connect the game with the code it shows you.</p>
			<button class="big" onclick={() => (session.loginOpen = true)}>Sign in</button>
		</section>
	{:else}
		<section class="card">
			<h1>Connect the game</h1>
			<p>Check this is the code showing in <b>your own</b> Wildbytes game, then connect it to your account{data.user.nickname ? ` (${data.user.nickname})` : ''}.</p>
			<form method="POST" action="?/connect" use:enhance>
				<input name="code" bind:value={code} placeholder="ABCD-EFGH" maxlength="12" autocomplete="off" spellcheck="false" aria-label="Code from the game" />
				<button class="big" type="submit" disabled={code.replace(/[^a-z0-9]/gi, '').length != 8}>Connect this PC</button>
			</form>
			{#if form?.error}<p class="err">{form.error}</p>{/if}
			<p class="warn">Never enter a code someone else sent you: it would let their PC play as you.</p>
		</section>
	{/if}
	{#if data.user && data.devices.length}
		<section class="card">
			<h2>PCs signed in</h2>
			<ul>
				{#each data.devices as d (d.id)}
					<li>
						<span><b>{d.label}</b><small>connected {when(d.created)} · last played {when(d.lastUsed)}</small></span>
						<form method="POST" action="?/signout" use:enhance><input type="hidden" name="id" value={d.id} /><button>Sign out</button></form>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</main>
{#if session.loginOpen}<LoginModal />{/if}

<style>
	.wb-pair { min-height: 100vh; display: flex; flex-direction: column; align-items: center; gap: 18px; padding: 48px 16px; background: radial-gradient(80% 60% at 50% 20%, #2c1d6e, #0b0820); color: #ece9ff; font-family: 'Segoe UI', system-ui, sans-serif; box-sizing: border-box; }
	.logo { width: min(440px, 90vw); }
	.card { width: min(460px, 100%); background: rgba(20, 16, 52, 0.85); border: 1px solid rgba(167, 139, 250, 0.35); border-radius: 16px; padding: 22px 24px; box-sizing: border-box; }
	.card.ok { border-color: #22d3ee; }
	h1 { margin: 0 0 8px; font-size: 22px; }
	h2 { margin: 0 0 10px; font-size: 16px; }
	p { margin: 6px 0; line-height: 1.45; color: #c9c3f0; }
	form { display: flex; gap: 10px; margin: 14px 0 6px; flex-wrap: wrap; }
	input[name='code'] { flex: 1; min-width: 160px; font: 700 22px/1 'Bahnschrift', 'Segoe UI', sans-serif; letter-spacing: 0.18em; text-transform: uppercase; text-align: center; padding: 10px; border-radius: 10px; border: 1px solid #6d28d9; background: #120e30; color: #fff; }
	button { cursor: pointer; border-radius: 10px; border: 1px solid #6d28d9; background: #1e1b4b; color: #ece9ff; padding: 8px 14px; font: 600 14px 'Segoe UI', sans-serif; }
	button.big { background: linear-gradient(90deg, #7c3aed, #0891b2); border: 0; padding: 11px 18px; font-size: 15px; }
	button:disabled { opacity: 0.45; cursor: default; }
	.err { color: #fca5a5; }
	.warn { font-size: 13px; color: #a5a0d0; }
	ul { list-style: none; margin: 0; padding: 0; }
	li { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 0; border-top: 1px solid rgba(167, 139, 250, 0.18); }
	li form { margin: 0; }
	small { display: block; color: #a5a0d0; font-size: 12px; }
</style>
