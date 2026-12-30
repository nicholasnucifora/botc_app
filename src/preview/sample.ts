import { NIGHT_SHEET } from '../data/characters';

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

// A longer, independent sample night. Only Maya's clue has a player handoff.
const cast = [
  ...players.filter((p) => p.woken),
  { name: 'Finn', role: 'fortuneteller' },
  { name: 'Zoe', role: 'undertaker' },
  { name: 'Alex', role: 'butler' },
];
export const order = NIGHT_SHEET.otherNight.flatMap((id) => cast.filter((p) => p.role === id));

// Both the in-person Skip and the return from showing a clue use this order.
export function nightStep(wake: string, deadMonk: boolean) {
  const steps = deadMonk ? order.filter((p) => p.role !== 'monk') : order;
  const current = steps.findIndex((p) => p.role === wake);
  return {
    steps,
    current,
    active: steps[current]!,
    previous: steps[current - 1],
    next: steps[current + 1],
  };
}

export const guests = [...players.map((p) => p.name), 'Finn', 'Zoe', 'Alex', 'Ivy'];
export const backgrounds = ['Clean', 'Cotton', 'Parchment', 'Margins'] as const;
export const presets = {
  home: ['Hourglass', 'Belfry', 'Eclipse', 'Wings'],
  bag: ['Classic', 'Book', 'Bitter', 'Folio'],
  day: ['Gilt', 'Bell', 'Bookmark', 'Ribbon'],
  night: ['Dashes', 'Bare', 'Recess', 'Dials'],
};
export const heights: Record<number, number> = { 320: 680, 360: 800, 390: 844, 430: 932 };
export const sizes = Object.keys(heights).map(Number);
export const artStyles = [
  'Skyline',
  'Raven',
  'Celestial',
  'Seal',
  'Lantern',
  'Belfry',
  'Riverside',
  'Rose window',
  'Blue hour',
  'High town',
  'Midnight',
  'Mist',
  'Embers',
  'Moonrise',
];
export const artKeys = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N'];
export const defaultArt = 0; // Skyline stays put while comparing masthead icons.
export type Page = keyof typeof presets;
export const pages = Object.keys(presets) as Page[];
export const letters = ['A', 'B', 'C', 'D'];
