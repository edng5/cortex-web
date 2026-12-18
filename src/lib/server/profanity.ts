// Words not allowed in public names (E.Ngine Games), nor shown in puzzles.

/** Hidden anywhere in a name (after undoing number/symbol swaps) → rejected. Kept to stems that don't occur in ordinary names. */
export const BANNED_STEMS = [
	'fuck', 'fck', 'phuck', 'shit', 'cunt', 'bitch', 'biatch', 'whore', 'slut', 'nigg', 'nigga', 'faggot', 'retard', 'molest',
	'paedo', 'pedophile', 'porn', 'pussy', 'penis', 'vagina', 'dildo', 'blowjob', 'handjob', 'boner', 'jizz', 'cumshot',
	'orgasm', 'nude', 'naked', 'hentai', 'onlyfans', 'nazi', 'hitler', 'kkk', 'jihad', 'terrorist', 'killyourself',
	'suicide', 'tranny', 'twat', 'bollock', 'bastard', 'motherf', 'asshole', 'dumbass', 'jackass', 'arsehole', 'douche',
	'cocksuck', 'dickhead', 'xxx'
];
/** Ordinary names that contain a stem above. */
export const ALLOWED = ['scunthorpe'];
/**
 * Rejected only as a whole word: they're inside innocent names (Cassie, Dickens, Titan, Essex,
 * Canal, Grape, Therapist, Torpedo, Montenegro, Raccoon, Spicy, Swanky, Thorny, Fukuda…).
 */
export const BANNED_WORDS = [
	'ass', 'arse', 'dick', 'cock', 'cum', 'tit', 'tits', 'boob', 'boobs', 'hoe', 'hoes', 'piss', 'crap', 'sex', 'sexy', 'anal', 'anus',
	'fag', 'fags', 'rape', 'raped', 'rapist', 'pedo', 'negro', 'coon', 'spic', 'gook', 'chink', 'kike', 'dyke', 'wank', 'wanker',
	'horny', 'heil', 'isis', 'kys', 'fuk', 'nut', 'nuts', 'balls', 'weed', 'meth', 'coke', 'kill', 'die', 'hate', 'nsfw'
];
/** Impersonation: the site owner, the site's AI, staff. */
export const RESERVED = ['edward', 'edwardng', 'eng', 'engine', 'engames', 'cortex', 'admin', 'administrator', 'moderator', 'mod', 'staff', 'official', 'system', 'support', 'root', 'owner', 'anthropic', 'claude', 'gemini'];

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '!': 'i', '|': 'i', '3': 'e', '4': 'a', '@': 'a', '5': 's', $: 's', '7': 't', '+': 't', '8': 'b', '9': 'g', '6': 'g', '2': 'z' };

/** Lower-case letters only, with number/symbol swaps undone ("Sh!t_L0rd" → "shitlord"). */
export function squash(s: string): string {
	return [...s.toLowerCase()].map((c) => LEET[c] ?? c).join('').replace(/[^a-z]/g, '');
}
/** Same, collapsing repeated letters too ("fuuuck" → "fuck"). */
export const unrepeat = (s: string) => s.replace(/(.)\1+/g, '$1');
