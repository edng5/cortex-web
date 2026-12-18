// What every round's component is given. It keeps its own state while it's played, calls `set`
// whenever the answer changes, and shows the solution once `result` arrives.
import type { RoundId, RoundResult } from '../types';

export interface RoundProps {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	puzzle: any;
	id: RoundId;
	result: RoundResult | null;
	/** The clock is running: answers count. */
	live: boolean;
	/** Share of the clock left (0 to 1), and in milliseconds. */
	left: number;
	leftMs: number;
	sfx: (name: string) => void;
	/** The answer so far. `ready`: it can be locked in; 'part': there's more to do, so locking it in
	    takes a second tap. */
	set: (value: unknown, ready?: boolean | 'part') => void;
	/** Lock it in now (with this answer, if given). */
	submit: (value?: unknown) => void;
	/** Give the big button another job for now ("Guess"), or null to have it lock the answer in. */
	act: (a: { label: string; run: () => void } | null) => void;
	/** Rounds played a guess at a time: those so far, and sending another (it throws if refused). */
	steps: unknown[];
	step: (input: string) => Promise<unknown>;
	/** Crowd Peek in play: checks left, and checking a typed answer. */
	check: { left: number; run: (text: string) => void } | null;
}
