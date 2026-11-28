// Keyboard Karaoke: hearing each other in a room. The two players' browsers connect directly
// (WebRTC), set up through the room's own messages; the voices go straight from one to the other,
// live: nothing is recorded, and nothing passes through or stays on the site's server. (Public
// STUN servers only tell each browser its own internet address, to find a way through.)
//
// The host offers, the joiner answers (each side's addresses go with its description, in one
// message). If the joiner wasn't listening yet when the offer went, it asks for another.
// Each side's microphone (with its echo) can be switched in and out without connecting again.

const STUN: RTCIceServer[] = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
/**
 * The servers that help the two browsers find each other. STUN alone fails on strict networks
 * (some mobile data, offices, campus Wi-Fi): then a TURN server passes the voices on, if the site
 * has one configured (fetched once from the site; nothing about the call is stored there).
 */
let ICE: RTCIceServer[] = STUN;
let iceLoaded: Promise<void> | null = null;
export function loadIce(): Promise<void> {
	iceLoaded ??= fetch('/api/games/karaoke?rtc=1')
		.then((r) => (r.ok ? r.json() : null))
		.then((j: { ice?: RTCIceServer[] } | null) => {
			if (j?.ice?.length) ICE = [...STUN, ...j.ice];
		})
		.catch(() => {});
	return iceLoaded;
}
export type LinkState = 'connecting' | 'connected' | 'failed' | 'closed';

/** Opus at a music-friendly bitrate, with forward error correction (patched into the SDP sent). */
function richerOpus(sdp: string): string {
	const pt = /a=rtpmap:(\d+) opus\/48000/i.exec(sdp)?.[1];
	if (!pt) return sdp;
	return sdp.replace(new RegExp(`a=fmtp:${pt} ([^\r\n]*)`), (_, params: string) => {
		const keep = params.split(';').filter((p) => p && !/^(maxaveragebitrate|useinbandfec|stereo|sprop-stereo|usedtx)=/i.test(p.trim()));
		return `a=fmtp:${pt} ${[...keep, 'maxaveragebitrate=96000', 'useinbandfec=1', 'usedtx=0', 'stereo=0'].join(';')}`;
	});
}

export class VoiceLink {
	private pc: RTCPeerConnection;
	private audio = new Audio();
	private track: MediaStreamTrack | null = null;
	/** Hearing the other player (turning voice off stops this too). */
	private hearing = true;
	closed = false;
	/** Which connection attempt this is (the host picks it; the joiner takes it from the offer). */
	readonly id: string;
	/** When it was started (ms), to give up on one that never connects. */
	readonly started = Date.now();

	constructor(
		/** Sends a message to the other player through the room. */
		private signal: (m: Record<string, unknown>) => void,
		/** The host (it makes the offer). */
		private offerer: boolean,
		/** Told when the connection comes up, drops or fails. */
		private onState: (s: LinkState) => void = () => {},
		id?: string
	) {
		this.id = id ?? Math.random().toString(36).slice(2, 10);
		this.audio.autoplay = true;
		this.pc = new RTCPeerConnection({ iceServers: ICE });
		this.pc.onconnectionstatechange = () => {
			if (this.closed) return;
			const c = this.pc.connectionState;
			this.onState(c == 'connected' ? 'connected' : c == 'failed' ? 'failed' : c == 'closed' ? 'closed' : 'connecting');
		};
		this.onState('connecting');
		this.pc.ontrack = (e) => {
			this.audio.srcObject = e.streams[0] ?? new MediaStream([e.track]);
			this.audio.muted = !this.hearing;
			void this.audio.play().catch(() => {});
		};
		if (offerer) {
			this.pc.addTransceiver('audio', { direction: 'sendrecv' });
			void this.offer();
		}
	}
	/**
	 * Sends this side's description once its addresses are all gathered (or after a few seconds),
	 * in one message: the room's messages can arrive out of order, so addresses sent one by one
	 * could come before the offer they belong to and be lost.
	 */
	private async sendDescription() {
		if (this.pc.iceGatheringState != 'complete')
			await new Promise<void>((done) => {
				const t = setTimeout(done, 3000);
				this.pc.addEventListener('icegatheringstatechange', () => {
					if (this.pc.iceGatheringState == 'complete') {
						clearTimeout(t);
						done();
					}
				});
			});
		if (this.closed) return;
		const d = this.pc.localDescription;
		if (d) this.signal({ k: 'rtc', id: this.id, sdp: { type: d.type, sdp: richerOpus(d.sdp) } });
	}
	private async offer() {
		try {
			await this.pc.setLocalDescription(await this.pc.createOffer());
			await this.sendDescription();
		} catch (err) {
			console.warn('[karaoke voice]', err);
		}
	}
	/** Messages are handled one at a time, in order. */
	private chain: Promise<void> = Promise.resolve();
	/** A message from the other player's link (only this attempt's). */
	handle(m: Record<string, unknown>) {
		if (m.id != this.id) return;
		this.chain = this.chain.then(() => this.take(m));
	}
	private async take(m: Record<string, unknown>) {
		if (this.closed || !m.sdp) return;
		try {
			const d = m.sdp as RTCSessionDescriptionInit;
			if (d.type == 'answer' && this.pc.signalingState != 'have-local-offer') return;
			await this.pc.setRemoteDescription(d);
			if (d.type == 'offer') {
				// The joiner: send back as well as receive, with the microphone if it's on already.
				const tr = this.pc.getTransceivers()[0];
				if (tr) {
					tr.direction = 'sendrecv';
					if (this.track) await tr.sender.replaceTrack(this.track);
				}
				await this.pc.setLocalDescription(await this.pc.createAnswer());
				await this.sendDescription();
			}
			await this.richer();
		} catch (err) {
			console.warn('[karaoke voice]', err);
		}
	}
	/** Lets the voice use more of the connection (clearer singing), and puts it first. */
	private async richer() {
		const sender = this.pc.getTransceivers()[0]?.sender;
		if (!sender) return;
		try {
			const p = sender.getParameters();
			if (!p.encodings?.length) return;
			p.encodings[0].maxBitrate = 96000;
			p.encodings[0].priority = 'high';
			p.encodings[0].networkPriority = 'high';
			await sender.setParameters(p);
		} catch {
			/* not supported here: the default is fine */
		}
	}
	/** Your voice to send (or null: silent). */
	async send(track: MediaStreamTrack | null) {
		this.track = track;
		const tr = this.pc.getTransceivers()[0];
		if (tr) await tr.sender.replaceTrack(track).catch(() => {});
	}
	/** Hear the other player, or not. */
	hear(on: boolean) {
		this.hearing = on;
		this.audio.muted = !on;
		if (on) void this.audio.play().catch(() => {});
	}
	/** Their voice's volume, 0..1. */
	setVolume(v: number) {
		this.audio.volume = Math.max(0, Math.min(1, v));
	}
	get connected() {
		return this.pc.connectionState == 'connected';
	}
	close() {
		if (!this.closed) this.onState('closed');
		this.closed = true;
		this.pc.close();
		this.audio.srcObject = null;
	}
}
