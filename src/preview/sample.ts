// Fictional, independent snapshots. Nothing here is a saved game or a rule.
export const players = [
  { name: 'Maya', role: 'empath', woken: true },
  { name: 'Theo', role: 'poisoner', woken: true },
  { name: 'Isla', role: 'monk', woken: true },
  { name: 'Leo', role: 'investigator', dead: true },
  { name: 'Ella', role: 'imp', woken: true },
  { name: 'Felix', role: 'slayer' },
  { name: 'Jade', role: 'soldier' },
  { name: 'Owen', role: 'spy', woken: true },
  { name: 'Nina', role: 'chef', dead: true },
  { name: 'Sam', role: 'mayor' },
];

export const guests = [...players.map((p) => p.name), 'Finn', 'Zoe', 'Alex', 'Ivy'];
export const presets = {
  home: ['Curfew', 'Lamplight', 'Vespers', 'Last Bell'],
  bag: ['Wash', 'Inset', 'Pairs', 'Horizon'],
  day: ['Ivory', 'Ink', 'Portraits', 'Bare'],
  night: ['Portraits', 'Thread', 'Dusk', 'Compact'],
};
export const heights: Record<number, number> = { 320: 680, 360: 800, 390: 844, 430: 932 };
export const sizes = Object.keys(heights).map(Number);
export const artStyles = ['Skyline', 'Raven', 'Celestial', 'Seal', 'Lantern'];
export const artKeys = ['A', 'B', 'C', 'D', 'E'];
export const defaultArt = [0, 4, 2, 3];
export type Page = keyof typeof presets;
export const pages = Object.keys(presets) as Page[];
export const letters = ['A', 'B', 'C', 'D'];
