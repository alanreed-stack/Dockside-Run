// City grid size and small shared helpers.
export const N = 9, BLOCK = 360, ROAD = 110, SIZE = N * BLOCK + ROAD;

/** Centre line of the k-th road (same for x and y). */
export const road = (i: number) => i * BLOCK + ROAD / 2;

// Seeded random for the city layout, so the map is the same every run.
let seed = 7;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export const R = (a: number, b: number) => a + Math.random() * (b - a);
export const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const pick = <V>(a: V[]): V => a[(Math.random() * a.length) | 0];
export const $ = (id: string) => document.getElementById(id)!;
