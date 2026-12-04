// Rod Rage's controls: keyboard, mouse and touch turned into orders for your rods. You work one rod
// at a time. On a computer Q and E pick it, and the mouse slides it: the left button shoots and the
// right button stops the ball. With the ball, A and D pass it back or ahead a row, and W and S pass
// it up or down the rod. On a phone the slider and buttons do the same, and the rod can also follow
// the ball by itself. Rods you aren't working guard by themselves.
import { RODS, TICK, attackDir, type Team } from './constants';
import { COCK, STRIKE, idleCmd, type Cmd, type Orders, type State } from './sim';

export interface Options {
	/** Switch to the rod nearest the ball by itself. */
	follow: boolean;
	autoLift: boolean;
}

type Source = 'keys' | 'mouse' | 'touch';

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

export class Pilot {
	/** The rod being worked. */
	private rod: number;
	/** Seconds auto-switching waits after you pick a rod yourself. */
	private lock = 0;
	private since = 1;
	private aim = 0;
	private aimFrom: number | null = null;
	/** A pass asked for, to go with the next order. */
	private pending = 0;
	private up = false;
	private down = false;
	private held = new Set<string>();
	private buttons = 0;
	/** Mouse height over the pitch (0 top … 1 bottom, on screen). */
	private mouseY = 0.5;
	/** Touch slider position (-1 … 1, on screen). */
	private touchPos = 0;
	touchKick = false;
	touchTrap = false;
	private source: Source = 'keys';
	private state: State | null = null;

	constructor(
		/** Your rods, your own goal first. */
		readonly rods: number[],
		readonly team: Team,
		public options: Options
	) {
		// Start where the ball is served: the midfield, if it's yours.
		this.rod = rods.find((i) => RODS[i].role == 'mid') ?? rods[rods.length - 1];
	}

	/** The rods being worked now. */
	get active(): number[] {
		return [this.rod];
	}

	/** Screen up and down in table terms: the view is turned round for Red. */
	private get sign() {
		return this.team == 0 ? 1 : -1;
	}

	release() {
		this.held.clear();
		this.up = this.down = this.touchKick = this.touchTrap = false;
		this.buttons = 0;
		this.pending = 0;
	}

	/** Returns true if the key is one of the game's. */
	key(code: string, down: boolean, repeat = false): boolean {
		if (down) this.held.add(code);
		else this.held.delete(code);
		// The arrows are the keyboard's way to slide (W and S pass).
		this.up = this.held.has('ArrowUp');
		this.down = this.held.has('ArrowDown');
		if (down && (this.up || this.down)) this.source = 'keys';
		const known = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyJ', 'KeyE', 'KeyK', 'KeyQ', 'KeyL', 'KeyF', 'Digit1', 'Digit2', 'Digit3', 'Digit4'];
		if (!known.includes(code)) return false;
		if (!down || repeat) return true;
		if (code == 'KeyQ' || code == 'ArrowLeft') this.shift(-1);
		else if (code == 'KeyE' || code == 'ArrowRight') this.shift(1);
		else if (code == 'KeyA') this.pending = -1;
		else if (code == 'KeyD') this.pending = 1;
		else if (code == 'KeyW') this.passAlong(-1);
		else if (code == 'KeyS') this.passAlong(1);
		else if (code == 'KeyK') {
			if (this.up || this.down) this.passAlong(this.up ? -1 : 1);
			else this.pending = 1;
		} else if (code == 'KeyL') this.pending = -1;
		else if (code.startsWith('Digit')) this.pick(this.rods[Number(code.slice(5)) - 1]);
		return true;
	}

	/** A pass along the rod, up (-1) or down (1) as you see it. */
	private passAlong(dir: number) {
		this.pending = 2 * dir * this.sign;
	}

	mouseMove(y: number) {
		this.mouseY = clamp(y, -0.1, 1.1);
		this.source = 'mouse';
	}

	/** The mouse's buttons (PointerEvent.buttons: 1 left, 2 right, 4 middle, 8 back). */
	mouseButtons(buttons: number) {
		const pressed = buttons & ~this.buttons;
		this.buttons = buttons;
		if (pressed & 4) this.pending = 1;
		if (pressed & 8) this.pending = -1;
	}

	/** Wheel: passes along the rod while it holds the ball, else picks the next rod. */
	wheel(dir: number) {
		if (this.holding(this.rod)) this.passAlong(Math.sign(dir));
		else this.shift(dir < 0 ? 1 : -1);
	}

	/** Where the working rod is on screen: -1 at the top of its slide, 1 at the bottom. */
	private rodAt() {
		return ((this.state?.rods[this.rod].off ?? 0) / RODS[this.rod].travel) * this.sign;
	}

	/** A finger moved the touch slider by this much (its whole length is 2). */
	drag(by: number) {
		if (this.source != 'touch') this.touchPos = this.rodAt();
		this.source = 'touch';
		this.touchPos = clamp(this.touchPos + by, -1, 1);
	}

	/** Where the touch slider's knob sits: under the finger while it drags, else with the rod. */
	knob(dragging: boolean): number {
		return clamp(dragging && this.source == 'touch' ? this.touchPos : this.rodAt(), -1, 1);
	}

	/** Touch buttons: pass forwards (0), or along the rod up (-1) / down (1). */
	touchPass(dir: number) {
		if (dir) this.passAlong(dir);
		else this.pending = 1;
	}

	/** The phone's ◀ ▶ buttons pick a rod; while yours holds the ball, ◀ passes it back instead. */
	touchShift(by: number) {
		if (by < 0 && this.holding(this.rod)) this.pending = -1;
		else this.shift(by);
	}

	private holding(rod: number) {
		return !!this.state?.balls.some((b) => b.hold?.rod == rod);
	}

	private busy(rod: number) {
		const m = this.state?.rods[rod].mode;
		return m == COCK || m == STRIKE;
	}

	/** The next rod towards your own goal (-1) or theirs (1). */
	private shift(by: number) {
		this.pick(this.rods[clamp(this.rods.indexOf(this.rod) + by, 0, this.rods.length - 1)]);
	}

	/** Take a rod yourself (not in the middle of a shot). */
	pick(rod: number | undefined) {
		if (rod === undefined || !this.rods.includes(rod) || this.busy(this.rod)) return;
		this.use(rod);
		this.lock = 2.2;
	}

	private use(rod: number) {
		if (this.rod == rod) return;
		this.rod = rod;
		this.since = 0;
		if (this.source == 'touch' && this.state) this.touchPos = this.rodAt();
	}

	/** Moves to the rod that has the ball (a pass of yours arriving), or, if asked, the one that needs it. */
	private follow(s: State) {
		this.since += TICK;
		this.lock = Math.max(0, this.lock - TICK);
		const holder = s.balls.find((b) => b.hold && this.rods.includes(b.hold.rod));
		if (holder) return this.use(holder.hold!.rod);
		if (!this.options.follow || this.lock > 0 || this.busy(this.rod) || this.rods.length < 2) return;
		const dir = attackDir(this.team);
		const cost = (i: number) => {
			let least = Infinity;
			for (const b of s.balls) {
				const x = RODS[i].x;
				const ahead = (b.x - x) * dir;
				let c: number;
				if (Math.abs(b.x - x) < 46) c = Math.abs(b.x - x) - 200;
				else if (b.vx * dir < -90) c = ahead > -40 ? ahead : 1000 - ahead;
				else c = Math.abs(b.x + b.vx * 0.14 - x) + (b.vx * dir > 160 && ahead > 46 ? 500 : 0);
				if (b.pass?.rod == i) c -= 600;
				least = Math.min(least, c);
			}
			return least;
		};
		let best = this.rod;
		for (const i of this.rods) if (cost(i) < cost(best)) best = i;
		if (best != this.rod && this.since > 0.16 && cost(best) < cost(this.rod) - 26) this.use(best);
	}

	/** Puts your orders for the step about to happen into `out`. */
	orders(s: State, out: Orders) {
		this.state = s;
		this.follow(s);
		const i = this.rod;
		const c: Cmd = idleCmd();
		const has = (...codes: string[]) => codes.some((x) => this.held.has(x));
		c.k = has('Space') || !!(this.buttons & 1) || this.touchKick;
		c.t = has('ShiftLeft', 'ShiftRight', 'KeyJ') || !!(this.buttons & 2) || this.touchTrap;
		c.l = has('KeyF');
		c.al = this.options.autoLift;
		// (A pass asked for while the ball is still travelling along the rod waits for it to arrive.)
		if (!s.balls.some((b) => b.hold?.rod == i && b.hold.from >= 0)) {
			c.a = this.pending;
			this.pending = 0;
		}
		const push = (this.down ? 1 : 0) - (this.up ? 1 : 0);
		const want = this.source == 'mouse' ? clamp((this.mouseY - 0.5) * 2.35, -1, 1) : this.touchPos;
		if (this.holding(i) && (c.k || s.rods[i].mode == COCK)) {
			// Holding the ball and winding up: the same movement aims instead of sliding.
			if (this.source == 'keys') {
				this.aim = clamp(this.aim + push * this.sign * TICK * 2.3, -1, 1);
				c.curl = push * this.sign;
			} else {
				this.aimFrom ??= want;
				const aim = clamp((want - this.aimFrom) * 2.4 * this.sign, -1, 1);
				c.curl = Math.abs(aim - this.aim) > 0.045 ? Math.sign(aim - this.aim) : 0;
				this.aim = aim;
			}
			c.aim = this.aim;
			c.y = s.rods[i].off;
		} else {
			this.aim = 0;
			this.aimFrom = null;
			if (this.source == 'keys') c.m = push * this.sign;
			else c.y = want * RODS[i].travel * this.sign;
		}
		out[i] = c;
	}
}
