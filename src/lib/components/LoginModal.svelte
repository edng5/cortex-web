<!-- Log in: Google, or a 4-digit code sent by email. No passwords. -->
<script lang="ts">
	import { portal } from '$lib/actions/portal';
	import Modal from './Modal.svelte';
	import { session } from '$lib/session.svelte';
	import { page } from '$app/state';

	let email = $state('');
	let sending = $state(false);
	let result = $state<{ ok: boolean; message: string; devCode?: string } | null>(null);
	/** The emailed code, as typed (digits only). */
	let code = $state('');
	let checking = $state(false);
	let codeError = $state('');
	let codeInput = $state<HTMLInputElement>();

	async function sendCode(e?: SubmitEvent) {
		e?.preventDefault();
		if (!email.trim() || sending) return;
		sending = true;
		result = await session.sendEmailCode(email.trim());
		sending = false;
		code = '';
		codeError = '';
		if (result.ok) setTimeout(() => codeInput?.focus());
	}

	async function checkCode(e?: SubmitEvent) {
		e?.preventDefault();
		if (code.length !== 4 || checking) return;
		checking = true;
		const r = await session.verifyEmailCode(email.trim(), code);
		if (!r.ok) {
			checking = false;
			codeError = r.message;
			code = '';
			codeInput?.focus();
		}
	}

	function typed() {
		code = code.replace(/\D/g, '').slice(0, 4);
		codeError = '';
		if (code.length === 4) checkCode();
	}

	function startOver() {
		result = null;
		code = '';
		codeError = '';
	}
</script>

<!-- Moved to the end of the page and above the games pop-up (80), so the online games can ask you
     to log in from inside a game. -->
<div use:portal>
<Modal title="Log in" width="420px" z={96} onclose={() => (session.loginOpen = false)}>
	{#if page.url.pathname.startsWith('/speakeaseai')}
		<p class="lead">Log in to play <strong>Phrase Quest, Scenarios and the Dictionary</strong>, with your progress saved across your devices.</p>
	{:else if session.gameId === 'brainstack'}
		<p class="lead">Log in for your <strong>free welcome pack</strong>, and to put your name on the Brainstack leaderboards.</p>
	{:else}
		<p class="lead">Log in to ask Cortex up to <strong>10 questions a day</strong>.</p>
	{/if}

	{#if !session.auth.ready}
		<p class="warn">Login isn't configured on this server yet.</p>
	{:else}
		{#if session.auth.google}
			<a class="google" href="/auth/google?next={encodeURIComponent(page.url.pathname + page.url.search)}">
				<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
					<path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
					<path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
					<path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
					<path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
				</svg>
				Continue with Google
			</a>
			<div class="or"><span>or</span></div>
		{/if}

		{#if result?.ok}
			<form onsubmit={checkCode}>
				<p class={result.devCode ? 'dev' : 'sent'}>{result.message}</p>
				<label for="login-code">Enter the 4-digit code</label>
				<div class="row">
					<input
						id="login-code"
						class="code"
						bind:this={codeInput}
						bind:value={code}
						oninput={typed}
						inputmode="numeric"
						autocomplete="one-time-code"
						pattern="[0-9]*"
						maxlength="4"
						placeholder="••••"
						disabled={checking}
					/>
					<button type="submit" disabled={checking || code.length !== 4}>{checking ? 'Signing in…' : 'Sign in'}</button>
				</div>
				{#if codeError}<p class="err">{codeError}</p>{/if}
				<p class="again">
					<button type="button" class="link" onclick={() => sendCode()} disabled={sending}>{sending ? 'Sending…' : 'Send a new code'}</button>
					·
					<button type="button" class="link" onclick={startOver}>Use a different email</button>
				</p>
			</form>
		{:else}
			<form onsubmit={sendCode}>
				<label for="login-email">Email me a sign-in code</label>
				<div class="row">
					<input
						id="login-email"
						type="email"
						bind:value={email}
						placeholder="you@example.com"
						autocomplete="email"
						required
						maxlength="254"
					/>
					<button type="submit" disabled={sending || !email.trim()}>{sending ? 'Sending…' : 'Send code'}</button>
				</div>
				{#if result && !result.ok}<p class="err">{result.message}</p>{/if}
			</form>
		{/if}
		<p class="fine">No password needed. You'll stay signed in on this device for 30 days.</p>
	{/if}
</Modal>
</div>

<style>
	.lead {
		margin: 0 0 18px;
		color: #cbd5e1;
	}
	.google {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		padding: 11px 14px;
		border-radius: 10px;
		background: #fff;
		color: #1f2937;
		font-weight: 600;
		text-decoration: none;
	}
	.google:hover {
		background: #f1f5f9;
	}
	.or {
		display: flex;
		align-items: center;
		gap: 10px;
		margin: 16px 0;
		color: var(--muted);
		font-size: 0.8rem;
	}
	.or::before,
	.or::after {
		content: '';
		flex: 1;
		height: 1px;
		background: rgba(148, 163, 184, 0.2);
	}
	label {
		display: block;
		font-size: 0.85rem;
		color: var(--muted);
		margin-bottom: 6px;
	}
	.row {
		display: flex;
		gap: 8px;
	}
	input {
		flex: 1;
		min-width: 0;
		padding: 10px 12px;
		border-radius: 10px;
		border: 1px solid rgba(148, 163, 184, 0.3);
		background: rgba(255, 255, 255, 0.04);
		color: var(--text);
		font: inherit;
	}
	button {
		padding: 10px 14px;
		border-radius: 10px;
		border: none;
		background: #0ea5e9;
		color: #fff;
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}
	button:disabled {
		opacity: 0.5;
		cursor: default;
	}
	.sent {
		padding: 12px;
		border-radius: 10px;
		background: rgba(52, 211, 153, 0.1);
		border: 1px solid rgba(52, 211, 153, 0.4);
		color: #a7f3d0;
	}
	.sent,
	.dev {
		margin: 0 0 14px;
		font-size: 0.88rem;
	}
	.dev {
		padding: 12px;
		border-radius: 10px;
		background: rgba(251, 191, 36, 0.08);
		border: 1px solid rgba(251, 191, 36, 0.45);
		color: #fde68a;
	}
	.code {
		font-size: 1.3rem;
		letter-spacing: 0.5em;
		text-align: center;
		font-variant-numeric: tabular-nums;
	}
	.again {
		margin: 10px 0 0;
		font-size: 0.82rem;
		color: var(--muted);
	}
	.link {
		padding: 0;
		background: none;
		color: #7dd3fc;
		font-weight: 500;
		text-decoration: underline;
	}
	.err,
	.warn {
		color: #fca5a5;
		font-size: 0.88rem;
	}
	.fine {
		margin: 16px 0 0;
		font-size: 0.78rem;
		color: var(--muted);
	}
</style>
