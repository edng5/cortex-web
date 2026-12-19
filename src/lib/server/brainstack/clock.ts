// Brainstack's day: one reset for the whole world, at 1 am Eastern Time (New York and Toronto, summer and winter).
// A stack belongs to the date it starts on there, and runs till 1 am the next morning.
const DAY = 86_400_000, HOUR = 3_600_000;
/** The first stack (number 1): the day it launched. */
export const FIRST_DAY = '2026-12-18';
const eastern = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
/** The date in New York at a moment. */
const dateThere = (ms: number) => {
	const p = Object.fromEntries(eastern.formatToParts(ms).map((x) => [x.type, x.value]));
	return `${p.year}-${p.month}-${p.day}`;
};
/** The day a moment falls in. (Before 1 am is still the night before.) */
export const dayOf = (ms: number) => dateThere(ms - HOUR);
export const dayNow = () => dayOf(Date.now());
/** When a day's stack starts. (The clocks there change at 2 am, so midnight and an hour is always 1 am.) */
export const startOf = (day: string) => {
	const summer = Date.parse(day) + 4 * HOUR; // midnight there in summer; in winter it's 11 pm, the day before
	return (dateThere(summer) === day ? summer : summer + HOUR) + HOUR;
};
export const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
export const stackNo = (day: string) => Math.max(1, daysBetween(FIRST_DAY, day) + 1);
export const resetAt = (day: string) => startOf(addDays(day, 1));
/** The Monday a day's week starts on (packs and leagues go by week). */
export const weekOf = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
