<!-- How Logic Gates works, on its Play screen: read before the clock starts. -->
<script lang="ts">
	import GateKey from './GateKey.svelte';
</script>

<ol>
	<li><span>The switches on the left are <b class="on">ON</b> or <b class="off">OFF</b>. Each gate looks at the wires coming in from its left, and comes out on or off:</span></li>
</ol>
<GateKey />
<ol start="2">
	<li><span>Go left to right, a column at a time. Tap a gate if it’s on: its wires light up for the next one.</span></li>
	<li><span>Find every gate that’s on. Tapping one that’s off costs you one.</span></li>
</ol>

<style>
	ol { width: min(100%, 390px); margin: 0 auto; padding: 0; list-style: none; counter-reset: n; text-align: left; font-size: 14.5px; line-height: 1.35; display: grid; gap: 6px; }
	ol[start='2'] { counter-reset: n 1; }
	li { counter-increment: n; display: flex; gap: 10px; }
	li::before { content: counter(n); flex: none; display: grid; place-items: center; width: 21px; height: 21px; border-radius: 50%; background: var(--panel-2); font-size: 12px; font-weight: 800; }
	.on, .off { padding: 1px 6px; border-radius: 6px; font-size: 12.5px; }
	.on { background: var(--knowledge); color: var(--dark); }
	.off { background: var(--panel-2); color: var(--soft); }
</style>
