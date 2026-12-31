import { shuffle } from '../engine/setup/randomDeal';
import { TROUBLE_BREWING, BAD_MOON_RISING, SECTS_AND_VIOLETS } from '../data/scripts';
import { mixedSheets } from '../engine/testing/mixedSheets';
import { sheetSizes } from '../engine/setup/sheets';
import { NIGHT_SHEET } from '../data/characters';

export const catalog = [TROUBLE_BREWING, BAD_MOON_RISING, SECTS_AND_VIOLETS, ...mixedSheets].map(
  (script, i) => ({
    script,
    icon: ['imp', 'zombuul', 'vortox'][i] ?? script.characterIds[0]!,
    sizes: sheetSizes(script),
  }),
);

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

// A longer night, including Maya’s clue and Finn’s two picks.
const cast = [
  ...players.filter((p) => p.woken),
  { name: 'Finn', role: 'fortuneteller' },
  { name: 'Zoe', role: 'undertaker' },
  { name: 'Alex', role: 'butler' },
];
export const order = NIGHT_SHEET.otherNight.flatMap((id) => cast.filter((p) => p.role === id));

// Both the in-person Skip and the return from showing a clue use this order.
export function nightStep(wake: string, deadMonk: boolean, scene: Situations['night'] = 'current') {
  const timeline = order
    .map((p) => {
      if (scene === 'spy' && (p.role === 'spy' || p.role === 'poisoner'))
        return { ...p, name: p.role === 'spy' ? 'Theo' : 'Owen' };
      if (scene === 'shabaloth' && p.role === 'imp') return { ...p, role: 'shabaloth' };
      if ((scene === 'vortox' || scene === 'both') && p.role === 'imp')
        return { ...p, role: 'vortox' };
      return p;
    })
    .sort(
      (a, b) => NIGHT_SHEET.otherNight.indexOf(a.role) - NIGHT_SHEET.otherNight.indexOf(b.role),
    );
  const steps = deadMonk ? timeline.filter((p) => p.role !== 'monk') : timeline;
  const current = steps.findIndex((p) => p.role === wake);
  return {
    steps,
    timeline,
    current,
    active: steps[current]!,
    previous: steps[current - 1],
    next: steps[current + 1],
  };
}

export const guests = [...players.map((p) => p.name), 'Finn', 'Zoe', 'Alex', 'Ivy'];
// Artwork links use stable keys. R, S and T also work in older preview URLs.
export const homeScenes = [
  { key: 'R', name: 'Raven' },
  { key: 'vespers', name: 'Vespers' },
  { key: 'S', name: 'Belfry' },
  { key: 'T', name: 'Rookery' },
  { key: 'ember', name: 'Ember' },
  { key: 'hourglass', name: 'Hourglass' },
  { key: 'vigil', name: 'Vigil' },
  { key: 'midnight', name: 'Midnight' },
  { key: 'eclipse', name: 'Eclipse' },
] as const;
export const presets = {
  home: homeScenes.map((s) => s.name),
  bag: ['Brass', 'Silk', 'Pennant', 'Velvet'],
  day: ['Outline', 'Inset', 'Seal', 'Ribbon'],
  night: ['Dashes'],
  info: ['Index'],
  popups: ['Classic'],
};
export const heights: Record<number, number> = { 320: 680, 360: 800, 390: 844, 430: 932 };
export const sizes = Object.keys(heights).map(Number);
export type Page = keyof typeof presets;
// Links store the choices in this order, independent of review status.
export const pages = Object.keys(presets) as Page[];
export const finished: Page[] = ['night', 'info'];
export const maybe: Page[] = ['home', 'bag', 'day'];
export const inReview: Page[] = ['popups'];
export const situations = {
  bag: {
    current: 'My bag',
    fortune: 'Drunk & Fortune Teller',
    baron: 'Baron & Sentinel',
    pope: 'Pope & Storm Catcher',
    tips: 'Bag tips',
    small: 'Small game · Tor',
    draft: 'Unfinished bag',
  },
  day: {
    current: 'Discussion',
    busy: 'Busy grimoire',
    virgin: 'Virgin · First nomination',
    heir: 'Scarlet Woman',
    buddhist: 'Buddhist timer',
    cue: 'Buddhist · 5s to cue',
    voudon: 'Voudon vote',
    butcher: 'Butcher’s second vote',
    violets: 'Sects & Violets · Visits & votes',
    tie: 'Sects & Violets · Tied vote',
    moon: 'Bad Moon Rising · Gossip',
    final: 'Final three',
  },
  night: {
    current: 'Empath',
    start: 'Start Night 2 · Poisoner',
    tools: 'Grimoire · Fabled & Loric',
    drunk: 'The Drunk',
    spy: 'Spy & Recluse',
    fortune: 'Fortune Teller',
    shabaloth: 'Shabaloth · Ordered attacks',
    vortox: 'Vortox',
    fibbin: 'Fibbin & Fiasco',
    knaves: 'Knaves',
    both: 'Knaves & Vortox',
  },
};
export type Situations = { [K in keyof typeof situations]: keyof (typeof situations)[K] };
import type { Browse } from '../ui/Reference';
export type { Browse } from '../ui/Reference';
export const browse: Browse = { group: 'script', query: '' };
export const defaults: Situations = { bag: 'current', day: 'current', night: 'current' };
export function readSituations(params: URLSearchParams): Situations {
  function read<K extends keyof Situations>(page: K) {
    const value = params.get(page);
    return (value && Object.hasOwn(situations[page], value) ? value : 'current') as Situations[K];
  }
  return { bag: read('bag'), day: read('day'), night: read('night') };
}
export const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];

// Bluff ideas can use public names, never the game state, its roles or true statements.
export function bluffIdeas(names: string[]) {
  const [a, b, c, d, e, f] = shuffle(names);
  return shuffle([
    ...(b ? [a + ' and ' + b + ' are on the same team.'] : []),
    ...(d ? ['Exactly one of ' + c + ' and ' + d + ' is a Townsfolk.'] : []),
    'The Demon sits next to an Outsider.',
    'Two evil players sit next to each other.',
    ...(e ? ['Neither neighbour of ' + e + ' is a Minion.'] : []),
    'An Outsider sits between two Townsfolk.',
    ...(d ? ['A Minion is closer to ' + c + ' than to ' + d + '.'] : []),
    ...(b ? ['Both neighbours of ' + b + ' are good.'] : []),
    ...(f
      ? [
          'At least one of ' + f + ' and ' + a + ' woke last night.',
          'One of ' + e + ', ' + f + ' and ' + d + ' is a Minion.',
        ]
      : []),
  ]);
}
