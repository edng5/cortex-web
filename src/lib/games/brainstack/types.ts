// Brainstack: what the browser and the server both know. Answers never appear here: the server
// makes each day's puzzles, sends a round only when it's started, and scores it.

export type Family = 'knowledge' | 'logic' | 'words' | 'eye' | 'speed' | 'sound';
export const FAMILIES: Record<Family, { name: string; blurb: string }> = {
	knowledge: { name: 'Knowledge', blurb: 'Science, places, pop culture and the past' },
	logic: { name: 'Logic', blurb: 'Grids, routes, riddles, code and chess' },
	words: { name: 'Cognition', blurb: 'Letters, languages and quick sums' },
	eye: { name: 'Visual', blurb: 'Look closely, remember well' },
	speed: { name: 'Speed', blurb: 'Quick hands and a steady eye' },
	sound: { name: 'Auditory', blurb: 'Tunes, beats and what made that noise' }
};
export const FAMILY_IDS = Object.keys(FAMILIES) as Family[];

/** How a round is played (which component draws it). */
export type Ui =
	| 'text' | 'numbers' | 'years' | 'order' | 'series' | 'sudoku' | 'nonogram' | 'who' | 'lights' | 'slide' | 'gems'
	| 'chess' | 'knight' | 'target' | 'signs' | 'biggest' | 'sprint' | 'coins' | 'letters' | 'ladder' | 'lettergrid'
	| 'flash' | 'spot' | 'choice' | 'cubes' | 'silhouette' | 'pin' | 'compass' | 'border' | 'clash' | 'algebra' | 'queens' | 'guess'
	| 'gates' | 'hanoi' | 'route' | 'draw' | 'tiles' | 'reflex' | 'snip' | 'maze' | 'steady' | 'countup' | 'echo' | 'tapback' | 'tuneup' | 'piano' | 'captcha' | 'pantry';

export interface RoundInfo {
	name: string;
	family: Family;
	ui: Ui;
	seconds: number;
	/** One line, shown before the round and while it's played. */
	rule: string;
	/** Crowd-scored: what other players answered matters (Crowd Peek works here). */
	crowd?: boolean;
	/** Only as the Capstone (the surprise on top of the stack). */
	capstone?: boolean;
	chess?: boolean;
	/** Not picked for a stack any more; kept only so a stack already made with it can be finished. */
	retired?: boolean;
	/** About somewhere in the world (one of these a day at most: they're the hardest for most people). */
	place?: boolean;
}

export const ROUNDS = {
	// Knowledge
	rarepick: { name: 'Rare Pick', family: 'knowledge', ui: 'text', seconds: 35, rule: 'One right answer. The rarer it is, the more it scores.', crowd: true },
	crowdmind: { name: 'Crowd Mind', family: 'knowledge', ui: 'text', seconds: 25, rule: 'Say what most people would say.', crowd: true },
	closest: { name: 'Closest Guess', family: 'knowledge', ui: 'numbers', seconds: 45, rule: 'Three numbers to guess. Closer scores more.' },
	sortit: { name: 'Sort It', family: 'knowledge', ui: 'order', seconds: 50, rule: 'Drag them into order. Every correct pair counts.' },
	higher: { name: 'Higher or Lower', family: 'knowledge', ui: 'series', seconds: 45, rule: 'Pick the bigger one, eight times.' },
	onthisday: { name: 'On This Day', family: 'knowledge', ui: 'series', seconds: 75, rule: 'Today’s date in history: events, birthdays and years.' },
	emojihits: { name: 'Emoji Hits', family: 'knowledge', ui: 'text', seconds: 45, rule: 'Name the hit song from its emoji.' },
	chartyear: { name: 'Chart Year', family: 'knowledge', ui: 'years', seconds: 45, rule: 'When did each hit come out? Closer scores more.' },
	whosang: { name: 'Who Sang It', family: 'knowledge', ui: 'series', seconds: 45, rule: 'Match each hit to its artist.' },
	news: { name: 'This Week', family: 'knowledge', ui: 'series', seconds: 60, rule: 'Questions from the last few days’ news.' },
	lab: { name: 'Lab Quiz', family: 'knowledge', ui: 'series', seconds: 60, rule: 'Six sciences, one question each.' },
	symbols: { name: 'Element Match', family: 'knowledge', ui: 'series', seconds: 45, rule: 'Match each symbol to its element.' },
	sorting: { name: 'Sorting Lab', family: 'knowledge', ui: 'series', seconds: 45, rule: 'Put each one in the right group.' },
	popquiz: { name: 'Pop Quiz', family: 'knowledge', ui: 'series', seconds: 60, rule: 'Books, games and films.' },
	flicks: { name: 'Emoji Flicks', family: 'knowledge', ui: 'series', seconds: 45, rule: 'Name the film, book or game from its emoji.' },
	whoseworld: { name: 'Whose World', family: 'knowledge', ui: 'series', seconds: 45, rule: 'Match each character to their story.' },
	myths: { name: 'Myths & Legends', family: 'knowledge', ui: 'series', seconds: 60, rule: 'Greek, Roman, Norse and Egyptian gods, and tales from everywhere else.' },
	creatures: { name: 'Creature Quiz', family: 'knowledge', ui: 'series', seconds: 60, rule: 'Animals of today, and some long gone.' },
	anatomy: { name: 'Anatomy Quiz', family: 'knowledge', ui: 'series', seconds: 60, rule: 'Bones, muscles, organs, brain and senses.' },
	health: { name: 'Health Science', family: 'knowledge', ui: 'series', seconds: 60, rule: 'Illness, medicine and healthy living.' },
	cooking: { name: 'What’s Cooking', family: 'knowledge', ui: 'pantry', seconds: 75, rule: 'Three dishes. Pick what goes in each one.' },
	pindrop: { name: 'Pin Drop', family: 'knowledge', ui: 'pin', seconds: 35, rule: 'Put a pin on the city. Closer scores more.', place: true },
	snapshot: { name: 'Snapshot', family: 'knowledge', ui: 'pin', seconds: 50, rule: 'Where was this taken? Pin it.', place: true },
	above: { name: 'From Above', family: 'knowledge', ui: 'series', seconds: 50, rule: 'Four places seen from space. Pick each one.', place: true },
	compass: { name: 'Point the Way', family: 'knowledge', ui: 'compass', seconds: 30, rule: 'Aim straight at it, over the globe.', place: true },
	outline: { name: 'Outline', family: 'knowledge', ui: 'series', seconds: 45, rule: 'Pick each country from its shape.', place: true },
	border: { name: 'Border Hop', family: 'knowledge', ui: 'border', seconds: 75, rule: 'Hop to a country that touches, again and again. Shorter trips score more, and wrong picks cost points.', place: true },
	// Logic
	gates: { name: 'Logic Gates', family: 'logic', ui: 'gates', seconds: 60, rule: 'ON and OFF flow left to right through the gates. Tap every gate that comes out on.' },
	code: { name: 'Read the Code', family: 'logic', ui: 'series', seconds: 75, rule: 'Run it in your head. What does it show?' },
	bools: { name: 'True Enough', family: 'logic', ui: 'series', seconds: 50, rule: 'AND, OR and NOT. Is the whole thing true?' },
	route: { name: 'Shortest Route', family: 'logic', ui: 'route', seconds: 50, rule: 'Draw a loop through every stop. Shorter scores more.' },
	tolls: { name: 'Cheapest Way', family: 'logic', ui: 'route', seconds: 50, rule: 'Draw a way across for the lowest total.' },
	hanoi: { name: 'Tower of Hanoi', family: 'logic', ui: 'hanoi', seconds: 90, rule: 'Move every block to the flag. Never a wide one on a narrow one.' },
	riddle: { name: 'Riddle Me', family: 'logic', ui: 'text', seconds: 60, rule: 'One riddle, one answer. A clue turns up halfway.' },
	oddword: { name: 'Odd One Out', family: 'logic', ui: 'series', seconds: 60, rule: 'Three belong together. Tap the one that doesn’t.' },
	sudoku: { name: 'Mini Sudoku', family: 'logic', ui: 'sudoku', seconds: 150, rule: '1 to 6 once in every row, column and box.' },
	picture: { name: 'Picture Grid', family: 'logic', ui: 'nonogram', seconds: 150, rule: 'Fill the runs the numbers describe.' },
	whoowns: { name: 'Who Owns What', family: 'logic', ui: 'who', seconds: 100, rule: 'Use the clues to match everyone up.' },
	switchboard: { name: 'Switchboard', family: 'logic', ui: 'lights', seconds: 75, rule: 'Turn every light off. A tap flips its neighbours too.' },
	slide: { name: 'Slide Tiles', family: 'logic', ui: 'slide', seconds: 90, rule: 'Put 1 to 8 in order. Fewer moves score more.' },
	gems: { name: 'Gem Route', family: 'logic', ui: 'gems', seconds: 60, rule: 'Collect the most gems before your steps run out.' },
	bestmove: { name: 'Best Move', family: 'logic', ui: 'chess', seconds: 75, rule: 'Play the strongest move you can find.', chess: true },
	matein2: { name: 'Mate in 2', family: 'logic', ui: 'chess', seconds: 90, rule: 'Checkmate in two moves, whatever they reply.', chess: true },
	knight: { name: 'Knight Route', family: 'logic', ui: 'knight', seconds: 60, rule: 'Get the knight to the star. Avoid attacked squares.', chess: true },
	// Cognition (words and math)
	target: { name: 'Hit the Number', family: 'words', ui: 'target', seconds: 75, rule: 'Reach the target. Close still counts, fewer numbers is better.' },
	signs: { name: 'Fill the Signs', family: 'words', ui: 'signs', seconds: 60, rule: 'Put + − × ÷ between the numbers, worked left to right.' },
	biggest: { name: 'Biggest Number', family: 'words', ui: 'biggest', seconds: 50, rule: 'Place every tile to make the largest result.' },
	sprint: { name: 'Mental Sprint', family: 'words', ui: 'sprint', seconds: 45, rule: 'As many sums as you can.' },
	coins: { name: 'Exact Change', family: 'words', ui: 'coins', seconds: 45, rule: 'Pay the exact price with the fewest coins.' },
	longest: { name: 'Longest Word', family: 'words', ui: 'letters', seconds: 50, rule: 'Make the longest word you can.' },
	rareword: { name: 'Rare Word', family: 'words', ui: 'letters', seconds: 50, rule: 'Any word of 4 letters or more. Less common words score more.', crowd: true },
	ladder: { name: 'Word Ladder', family: 'words', ui: 'ladder', seconds: 90, rule: 'Change one letter at a time. Fewer steps score more.' },
	lettergrid: { name: 'Letter Grid', family: 'words', ui: 'lettergrid', seconds: 60, rule: 'Trace words through touching letters.' },
	linker: { name: 'Linker', family: 'words', ui: 'text', seconds: 40, rule: 'Find the one word that goes with all three.' },
	codeword: { name: 'Code Word', family: 'words', ui: 'guess', seconds: 120, rule: 'Six guesses at a five-letter word. One letter is free.' },
	rhyme: { name: 'Rare Rhyme', family: 'words', ui: 'text', seconds: 35, rule: 'Rhyme with it. Less common words score more.', crowd: true },
	translate: { name: 'Phrasebook', family: 'words', ui: 'series', seconds: 45, rule: 'What does each word mean in English?' },
	fillin: { name: 'Fill the Gap', family: 'words', ui: 'series', seconds: 50, rule: 'Pick the word that finishes the sentence.' },
	// Visual
	logo: { name: 'Logo Quiz', family: 'eye', ui: 'series', seconds: 45, rule: 'Whose logo is it?' },
	meme: { name: 'Meme Check', family: 'eye', ui: 'series', seconds: 50, rule: 'Famous memes, acted out by stick figures.', retired: true },
	draw: { name: 'Quick Sketch', family: 'eye', ui: 'draw', seconds: 45, rule: 'Draw it so the judge can tell what it is.' },
	captcha: { name: 'Captcha', family: 'eye', ui: 'captcha', seconds: 75, rule: 'Read the letters, find the pictures. Prove you’re not a robot.' },
	flash: { name: 'Flash Grid', family: 'eye', ui: 'flash', seconds: 40, rule: 'Memorise the pattern, then rebuild it.' },
	spot: { name: 'Spot the Change', family: 'eye', ui: 'spot', seconds: 50, rule: 'Find the five things that differ.' },
	rotate: { name: 'Rotate Match', family: 'eye', ui: 'choice', seconds: 45, rule: 'Which one is the same shape, turned?' },
	cubes: { name: 'Count the Cubes', family: 'eye', ui: 'cubes', seconds: 40, rule: 'How many cubes, counting the hidden ones underneath?' },
	oddone: { name: 'Odd Shape Out', family: 'eye', ui: 'choice', seconds: 40, rule: 'Tap the one that doesn’t match.' },
	silhouette: { name: 'Silhouette', family: 'eye', ui: 'silhouette', seconds: 30, rule: 'Name it early, and name it exactly.' },
	// Speed
	tiles: { name: 'Key Dash', family: 'speed', ui: 'tiles', seconds: 25, rule: 'Hit the lit key in the bottom row. How many, how quickly and how cleanly all count.' },
	reflex: { name: 'Reflex', family: 'speed', ui: 'reflex', seconds: 40, rule: 'Tap the moment it lights up. Leave the red ones alone.' },
	snip: { name: 'Snip', family: 'speed', ui: 'snip', seconds: 60, rule: 'Cut the ropes so the block lands in the crate.' },
	maze: { name: 'Maze Dash', family: 'speed', ui: 'maze', seconds: 45, rule: 'Draw your way out. Faster scores more.' },
	steady: { name: 'Steady Stack', family: 'speed', ui: 'steady', seconds: 45, rule: 'Tap to drop each block squarely on the last.' },
	countup: { name: 'Count Up', family: 'speed', ui: 'countup', seconds: 40, rule: 'Tap the numbers in order, 1 to 20.' },
	// Auditory
	echo: { name: 'Echo', family: 'sound', ui: 'echo', seconds: 75, rule: 'Play the melody back. It grows each time.' },
	playback: { name: 'Play the Notes', family: 'sound', ui: 'piano', seconds: 50, rule: 'Hear a short tune, then play it back on the piano.' },
	soundid: { name: 'Name That Sound', family: 'sound', ui: 'series', seconds: 60, rule: 'What’s making that noise?' },
	tune: { name: 'Name That Tune', family: 'sound', ui: 'series', seconds: 70, rule: 'Old favourites, played on a music box.' },
	highlow: { name: 'High or Low', family: 'sound', ui: 'series', seconds: 45, rule: 'Is the second note higher or lower?' },
	tapback: { name: 'Tap It Back', family: 'sound', ui: 'tapback', seconds: 50, rule: 'Listen to the beat, then tap it yourself.' },
	tuneup: { name: 'Play the Pitch', family: 'sound', ui: 'tuneup', seconds: 50, rule: 'Slide until your note is the same as the one you heard.' },
	// Capstones: the surprise on top
	queens: { name: 'Queen’s Reach', family: 'words', ui: 'queens', seconds: 35, rule: 'How many squares can this queen move to?', capstone: true, chess: true },
	algebra: { name: 'Symbol Sums', family: 'words', ui: 'algebra', seconds: 50, rule: 'Work out what each symbol is worth.', capstone: true },
	facts: { name: 'True or False', family: 'knowledge', ui: 'series', seconds: 40, rule: 'Ten quick facts. Some are made up.', capstone: true },
	clash: { name: 'Colour Clash', family: 'speed', ui: 'clash', seconds: 30, rule: 'Tap the colour of the ink, not the word.', capstone: true },
	rareletter: { name: 'Rare Pick, with a twist', family: 'knowledge', ui: 'text', seconds: 35, rule: 'Same as Rare Pick, but mind the letter.', crowd: true, capstone: true }
} satisfies Record<string, RoundInfo>;
export type RoundId = keyof typeof ROUNDS;
export const info = (id: RoundId): RoundInfo => ROUNDS[id];
/** In practice the puzzle never changes, so the two that are about today say when they're from. */
export const PRACTICE_RULES: Partial<Record<RoundId, string>> = {
	onthisday: '21 December in history: events, birthdays and years.',
	news: 'Questions from the news of mid-December 2026.'
};
/** Needs to be heard. Players who can't listen get a quiet round in its place. */
export const needsSound = (id: RoundId | null | undefined) => !!id && ROUNDS[id].family === 'sound';

/** Rounds in a day. The last is the Capstone, worth half as much again. */
export const PER_DAY = 6;
export const CAPSTONE_WORTH = 1.5;
/** A perfect day: five rounds of 100, a Capstone of 150, and up to 10% more for speed. */
export const PERFECT = 650;

// ── Power-up cards ──
export type CardId = 'time' | 'double' | 'second' | 'shield' | 'hint' | 'peek' | 'pass' | 'fresh';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legend';
/** `when`: `auto` works by itself, and `menu` is used on the home screen. Neither comes into a round. */
export const CARDS: Record<CardId, { name: string; text: string; rarity: Rarity; odds: number; when: 'before' | 'any' | 'auto' | 'menu' }> = {
	time: { name: 'Extra Time', text: '15 more seconds on one round.', rarity: 'common', odds: 41.5, when: 'any' },
	double: { name: 'Double Points', text: 'Doubles one round’s score.', rarity: 'uncommon', odds: 14, when: 'any' },
	second: { name: 'Second Chance', text: 'See your score, then try again if you like. The better one counts.', rarity: 'uncommon', odds: 13, when: 'any' },
	shield: { name: 'Streak Shield', text: 'Works by itself: a missed day doesn’t break your streak.', rarity: 'uncommon', odds: 13, when: 'auto' },
	hint: { name: 'Hint', text: 'A nudge in the right direction.', rarity: 'rare', odds: 9, when: 'any' },
	peek: { name: 'Crowd Peek', text: 'Check how rare an answer is before you lock it in. Three checks.', rarity: 'rare', odds: 7, when: 'any' },
	pass: { name: 'Free Pass', text: 'Skip a round and take full points.', rarity: 'epic', odds: 2, when: 'any' },
	fresh: { name: 'Fresh Start', text: 'Wipes your strengths graph clean.', rarity: 'legend', odds: 0.5, when: 'menu' }
};
/** Room for a welcome pack and a week's, opened together. (A Fresh Start doesn't take any.) */
export const HAND_MAX = 6;
/** What a card that's let go is worth. */
export const CARD_XP = 40;
/** Cards in a weekly pack: three with an account, one without; and one more after a full week. */
export const packSize = (account: boolean, bonus: number) => (account ? 3 : 1) + Math.min(1, bonus);

// ── Grades on the curve: the share of players you finished ahead of, or level with the top of ──
export const GRADES: [number, string][] = [
	[3, 'A+'], [10, 'A'], [20, 'A−'], [32, 'B+'], [45, 'B'], [57, 'B−'], [68, 'C+'], [80, 'C'], [90, 'C−'], [100, 'D']
];
export const gradeFor = (topPct: number) => GRADES.find(([p]) => topPct <= p)?.[1] ?? 'D';
/** A or better (for the A streak). */
export const isA = (g: string | null | undefined) => !!g && g.startsWith('A');

export const TIERS = [
	{ at: 100, name: 'Perfect' },
	{ at: 95, name: 'Superb' },
	{ at: 80, name: 'Brilliant' },
	{ at: 60, name: 'Strong' },
	{ at: 35, name: 'Solid' },
	{ at: 1, name: 'A start' },
	{ at: 0, name: 'Missed' }
];
export const tierFor = (base: number) => TIERS.find((t) => base >= t.at)!.name;

export const LEAGUES = ['Pebble', 'Slate', 'Marble', 'Quartz', 'Amber', 'Jade', 'Opal', 'Diamond'];

/** Block looks (the stack's skin), unlocked by level. Looks only, never an advantage. */
export const SKINS: { id: string; name: string; level: number }[] = [
	{ id: 'classic', name: 'Classic', level: 1 },
	{ id: 'glass', name: 'Glass', level: 3 },
	{ id: 'stripe', name: 'Candy stripe', level: 5 },
	{ id: 'brick', name: 'Brick', level: 8 },
	{ id: 'wood', name: 'Timber', level: 12 },
	{ id: 'neon', name: 'Neon', level: 16 },
	{ id: 'marble', name: 'Marble', level: 22 },
	{ id: 'gold', name: 'Gold leaf', level: 30 }
];
/** XP needed to reach a level from the one before: a little more each time. */
export const xpForLevel = (lv: number) => 250 + (lv - 1) * 60;
export function levelOf(xp: number): { level: number; into: number; need: number } {
	let level = 1;
	while (xp >= xpForLevel(level)) xp -= xpForLevel(level++);
	return { level, into: xp, need: xpForLevel(level) };
}

export const BADGES: Record<string, { name: string; text: string }> = {
	first: { name: 'Foundation', text: 'Finish your first stack' },
	streak7: { name: 'Week one', text: 'A 7-day streak' },
	streak30: { name: 'Monthly', text: 'A 30-day streak' },
	streak100: { name: 'Hundred high', text: 'A 100-day streak' },
	streak365: { name: 'A whole year', text: 'A 365-day streak' },
	aplus: { name: 'Top of the curve', text: 'Finish a day with an A+' },
	a5: { name: 'Straight As', text: 'Five days in a row at A− or better' },
	perfect: { name: 'Flawless', text: 'Score 100 in any round' },
	three: { name: 'Hat-trick', text: 'Three rounds of 95 or more in one day' },
	capstone: { name: 'Capped off', text: 'Score 100 on a Capstone' },
	logic: { name: 'Cold logic', text: 'Score 100 in a Logic round' },
	mate: { name: 'Mating net', text: 'Solve a Mate in 2' },
	bullseye: { name: 'Bullseye', text: 'Pin a place within 25 km' },
	rare: { name: 'One of a kind', text: 'Give an answer rarer than 98% of players' },
	crowd: { name: 'Hive mind', text: 'Match the crowd’s favourite answer' },
	quick: { name: 'Lightning', text: 'Score 90 or more with over half the clock left' },
	allsix: { name: 'All-rounder', text: 'Play a round from all six families' },
	fivehundred: { name: 'Skyscraper', text: 'Score 500 or more in a day' },
	epic: { name: 'Golden ticket', text: 'Pull a Free Pass from a pack' },
	clean: { name: 'Bare hands', text: 'Finish in the top 10% without using a card' }
};

// ── What the server sends ──
/** One piece of a drawn scene (Meme Check): a stick figure, an emoji, words, a box or a line. */
export type Bit =
	| { k: 'm'; x: number; y: number; s?: number; rot?: number; a?: number[]; l?: number[]; c?: string; dress?: string; hair?: 1 | 2; glasses?: boolean; light?: boolean; look?: number; face?: 'smile' | 'sad' | 'shout' | 'shock' | 'flat' | 'smirk' | 'whistle' | 'sing' | 'none' }
	| { k: 'e'; t: string; x: number; y: number; s: number; rot?: number; flip?: boolean }
	| { k: 't'; t: string; x: number; y: number; s: number; c?: string }
	| { k: 'r'; x: number; y: number; w: number; h: number; c: string; r?: number }
	| { k: 'l'; d: string; w: number; c?: string };
/** Notes to play: pitch (MIDI number, or a fraction of one), when and how long (ms). */
export type Note = [pitch: number, at: number, ms: number];
export interface RoundResult {
	i: number;
	id: RoundId;
	/** 0 to 100, before the speed bonus, the Capstone and cards. */
	base: number;
	speed: number;
	score: number;
	card: CardId | null;
	/** What you answered, in words. */
	you: string;
	/** The best answer, in words. */
	best: string;
	note?: string;
	/** Share of players you beat in this round (0 to 99), speed included. */
	beat: number;
	/** Nobody has done better in it today. */
	top?: boolean;
	/** Anything the round's component draws in the reveal (the real spot, the solution…). */
	reveal?: unknown;
	/** Where everyone else's pins went, or the most common answers. */
	crowd?: { pins?: [number, number][]; top?: { a: string; n: number }[]; total: number };
}
export interface Standing {
	total: number;
	topPct: number;
	grade: string;
	rank: number;
	players: number;
	/** Few players so far: the curve is partly an estimate. */
	estimated: boolean;
	/** The curve itself: share of players in each score band, low to high. */
	curve: number[];
}
export interface Card {
	id: number;
	kind: CardId;
}
export interface Today {
	day: string;
	/** Stack number (1 = the first day). */
	no: number;
	resetsAt: number;
	now: number;
	/** Each round's family, and which round it is up to the next one to play. The Capstone's a
	    surprise until then. */
	lineup: { family: Family | null; id?: RoundId }[];
	results: RoundResult[];
	/** A round that's been started and not answered yet. */
	openRound: number | null;
	finished: boolean;
	standing: Standing | null;
	cardUsed: boolean;
	me: Me;
	players: number;
	yesterday: { grade: string; rank: number; players: number; total: number } | null;
}
export interface Me {
	signedIn: boolean;
	name: string | null;
	streak: number;
	best: number;
	aStreak: number;
	/** The streak is safe for today (today's stack is finished). */
	safe: boolean;
	shields: number;
	xp: number;
	level: number;
	into: number;
	need: number;
	days: number;
	skin: string;
	hand: Card[];
	/** From a pack, with the hand full: they choose what to let go before these can come in. */
	waiting: Card[];
	packReady: boolean;
	/** The welcome pack is waiting: one for each account, the first time it's here. */
	welcome: boolean;
	nextPackAt: number;
	bonusCards: number;
	/** New for the bell: friend requests, new friends and reactions. */
	news: number;
	/** Only friends can see their stats. */
	private: boolean;
	/** Their name's turned off: other players see "Anonymous" (friends still see it). */
	anon: boolean;
	/** On the members' list: may start their progress over. */
	vip?: boolean;
	league: { tier: number; name: string } | null;
}
export interface StartedRound {
	i: number;
	id: RoundId;
	endsAt: number;
	now: number;
	seconds: number;
	puzzle: unknown;
	card: CardId | null;
	hint?: string;
	peeks?: number;
	/** Second Chance: the first try's score (`waiting`: still deciding whether to go again). */
	retry?: { base: number; waiting: boolean };
	/** Rounds played a guess at a time: what came back for each so far. */
	steps?: unknown[];
}
export interface FinishInfo {
	standing: Standing;
	xp: number;
	levelUp: number | null;
	skin: string | null;
	streak: number;
	shieldUsed: boolean;
	badges: string[];
}

// ── Other players, friends and the feed ──
export type Relation = 'you' | 'friend' | 'asked' | 'asks' | 'none';
export type Strengths = Partial<Record<Family, { avg: number; n: number }>>;
export type Person = { id: string; name: string; relation: Relation; level: number; skin: string; league: string; tier: number } & (
	| { private: true }
	| { private: false; streak: number; longest: number; days: number; best: number; families: Strengths; /** Yours, to set beside theirs. */ mine: Strengths; top: RoundId | null; /** Every day they've finished. */ calendar: { day: string; grade: string }[]; today: string; badges: string[] }
);
/** What friends can say to each other's news. */
export const REACTS = ['🔥', '👏', '🤯', '💜', '😂'] as const;
export interface Who { id: string; name: string }
export interface FeedItem {
	id: number; at: number; no: number; today: boolean; who: Who; you: boolean;
	kind: 'day' | 'podium' | 'league' | 'pull' | 'badge';
	data: { best?: boolean; streak?: number; level?: number; skin?: string; badges?: string[]; rank?: number; players?: number; tier?: number; card?: CardId };
	total?: number; grade?: string;
	/** Today's score, hidden until you've finished yours. */
	shut?: boolean;
	reacts: { emoji: string; n: number; mine: boolean; names: string[] }[];
}
export interface Feed {
	asks: { who: Who; level: number; at: number }[];
	fresh: ({ kind: 'friend'; who: Who; at: number } | { kind: 'react'; who: Who; emoji: string; at: number; to: FeedItem['kind']; event: number })[];
	items: FeedItem[];
	more: boolean;
}
