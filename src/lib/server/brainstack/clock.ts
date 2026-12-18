// Brainstack's day: one reset for the whole world, at midnight UTC.
const DAY = 86_400_000;
/** The first stack (number 1): the day it launched. */
export const FIRST_DAY = '2026-12-18';
export const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const dayNow = () => dayOf(Date.now());
export const addDays = (day: string, n: number) => dayOf(Date.parse(day) + n * DAY);
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
export const stackNo = (day: string) => Math.max(1, daysBetween(FIRST_DAY, day) + 1);
export const resetAt = (day: string) => Date.parse(day) + DAY;
/** The Monday a day's week starts on (packs and leagues go by week). */
export const weekOf = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
