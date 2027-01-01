import { CHARACTERS, getCharacter } from '../characters';
import { getScript } from '../scripts';
import {
  MAKING_A_BAG,
  RUNNING_A_GAME,
  SCRIPT_ADVICE,
  type AdviceSection,
  type ExampleBag,
} from './advice';
import { INSTALL } from './install';
import { TERMS } from './terms';

/** Something in the guide that matches a search. */
export type GuideHit =
  | { kind: 'word'; termId: string }
  | { kind: 'character'; characterId: string }
  /** Advice, with only the points that match (all of them if the title does). */
  | { kind: 'advice'; title: string; points: readonly string[] }
  | { kind: 'example'; scriptId: string; example: ExampleBag };

/** Lower case, accents off, no apostrophes: so "devils advocate" finds "Devil’s Advocate". */
export function normalise(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’‘']/g, '')
    .replace(/[“”]/g, '"')
    .toLowerCase();
}

const ENDINGS = [
  'ations',
  'ation',
  'ates',
  'ated',
  'ate',
  'ness',
  'ments',
  'ment',
  'ings',
  'ing',
  'ions',
  'ion',
  'ers',
  'er',
  'ies',
  'es',
  'ed',
  's',
  'e',
];

/**
 * A word without its ending, so different forms of it match: madness and mad, executed and
 * execution, poisoning and poisoned. Only ever compared with another stem.
 */
export function stem(word: string): string {
  if (UNSTEMMED.has(word)) return word;
  let w = word;
  for (let pass = 0; pass < 2; pass++) {
    const ending = ENDINGS.find(
      (e) =>
        w.endsWith(e) &&
        w.length - e.length >= 3 &&
        // "pass", "bus", "his": not plurals.
        !(e === 's' && /(ss|us|is)$/.test(w)),
    );
    if (!ending) break;
    w = ending === 'ies' ? `${w.slice(0, -3)}y` : w.slice(0, -ending.length);
  }
  return w;
}

/** Words whose ending isn't one: "made" isn't a form of "mad". */
const UNSTEMMED: ReadonlySet<string> = new Set(['made']);

/** Other ways of saying it, and the nicknames players use: searching the left finds the right. */
const ALSO_KNOWN_AS: Readonly<Record<string, readonly string[]>> = {
  jinx: ['djinn'],
  jinxes: ['djinn'],
  dijin: ['djinn'],
  dijinn: ['djinn'],
  djinni: ['djinn'],
  madness: ['mad'],
  insane: ['mad'],
  crazy: ['mad'],
  drunkenness: ['drunk'],
  drunken: ['drunk'],
  registration: ['register'],
  misregister: ['register'],
  dying: ['die', 'death'],
  died: ['die', 'death'],
  death: ['die', 'dying'],
  deaths: ['die', 'dying'],
  hang: ['execut'],
  hanged: ['execut'],
  lynch: ['execut'],
  misinformation: ['false info', 'wrong info'],
  misinfo: ['false info', 'wrong info'],
  lie: ['false info', 'bluff'],
  lies: ['false info', 'bluff'],
  lying: ['false info', 'bluff'],
  neighbor: ['neighbour'],
  neighbors: ['neighbour'],
  traveler: ['traveller'],
  travelers: ['traveller'],
  revive: ['resurrect', 'back to life'],
  revived: ['resurrect', 'back to life'],
  sunset: ['dusk'],
  nightfall: ['dusk'],
  evening: ['dusk'],
  sunrise: ['dawn'],
  morning: ['dawn'],
  team: ['alignment'],
  side: ['alignment'],
  st: ['storyteller'],
  ft: ['fortune teller'],
  sw: ['scarlet woman'],
  da: ['devils advocate'],
  ww: ['washerwoman'],
  rk: ['ravenkeeper'],
  tc: ['town crier'],
  sc: ['snake charmer'],
  et: ['evil twin'],
  ph: ['pit-hag'],
  fg: ['fang gu'],
  nd: ['no dashii'],
};

/** A text to search, with its words and their stems (worked out once). */
interface Searchable {
  text: string;
  words: ReadonlySet<string>;
  stems: ReadonlySet<string>;
}

const cache = new Map<string, Searchable>();
function searchable(...texts: readonly string[]): Searchable {
  const joined = texts.join(' ');
  let found = cache.get(joined);
  if (!found) {
    const text = normalise(joined);
    const words = text.split(/[^a-z0-9*]+/).filter(Boolean);
    found = { text, words: new Set(words), stems: new Set(words.map(stem)) };
    cache.set(joined, found);
  }
  return found;
}

/**
 * A word of the search is there: as typed (part of a word, while typing), in another form, or by
 * another name. One or two letters only match a whole word ("st" isn't inside "first").
 */
function found(word: string, where: Searchable): boolean {
  return (
    (word.length <= 2 ? where.words.has(word) : where.text.includes(word)) ||
    where.stems.has(stem(word)) ||
    (ALSO_KNOWN_AS[word] ?? []).some((other) =>
      // A phrase ("fortune teller") anywhere; a single word as a word ("mad" isn't in "made").
      /[\s-]/.test(other)
        ? where.text.includes(other)
        : where.words.has(other) || where.stems.has(stem(other)) || where.stems.has(other),
    )
  );
}

/** App help is a chapter in the live guide, separate from the public rules index. */
export function matchesAppInfo(query: string): boolean {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  const help = searchable(
    'Phone tips and app info',
    'Keep your phone awake',
    'Android iPhone screen battery',
    'About The Grim Hour',
    'credits app version',
    'Community Created Content Policy',
  );
  return words.length > 0 && words.every((w) => found(w, help));
}

/**
 * Searches the whole guide, and gives one list, best first: anything whose name or title matches
 * (a word, a character, a piece of advice, an example bag), then the rest. A character matches on
 * its name and what its sheet says, not on every note about it; every word of the search has to
 * be there, in any form ("madness" finds "mad").
 */
export function searchGuide(query: string): GuideHit[] {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const all = (where: Searchable) => words.every((w) => found(w, where));

  const titled: GuideHit[] = [];
  const mentioned: GuideHit[] = [];
  const add = (hit: GuideHit, title: string, ...rest: readonly string[]) => {
    if (all(searchable(title))) titled.push(hit);
    else if (all(searchable(title, ...rest))) mentioned.push(hit);
  };

  for (const term of TERMS) {
    add({ kind: 'word', termId: term.id }, term.word, term.means, term.example ?? '');
  }
  for (const character of CHARACTERS) {
    add({ kind: 'character', characterId: character.id }, character.name, character.ability);
  }

  const sections: AdviceSection[] = [
    {
      title: INSTALL.title,
      points: [
        INSTALL.why,
        `On Android: ${INSTALL.android.join(' ')}`,
        `On an iPhone: ${INSTALL.apple.join(' ')} ${INSTALL.appleNote}`,
        INSTALL.other,
      ],
    },
    ...RUNNING_A_GAME,
    ...MAKING_A_BAG,
    ...SCRIPT_ADVICE.map((a) => ({
      title: getScript(a.scriptId).name,
      points: [a.about, ...a.points],
    })),
  ];
  for (const section of sections) {
    if (all(searchable(section.title))) {
      titled.push({ kind: 'advice', title: section.title, points: section.points });
      continue;
    }
    const points = section.points.filter((p) => all(searchable(section.title, p)));
    if (points.length > 0) mentioned.push({ kind: 'advice', title: section.title, points });
  }

  for (const advice of SCRIPT_ADVICE) {
    for (const example of advice.examples) {
      add(
        { kind: 'example', scriptId: advice.scriptId, example },
        example.title,
        getScript(advice.scriptId).name,
        example.why,
        example.watch,
        ...example.characterIds.map((id) => getCharacter(id).name),
      );
    }
  }

  // In each half: characters whose sheet mentions it before words whose meaning does.
  const order: Record<GuideHit['kind'], number> = { word: 0, character: 1, advice: 2, example: 3 };
  const mentionOrder: Record<GuideHit['kind'], number> = {
    character: 0,
    word: 1,
    advice: 2,
    example: 3,
  };
  const sorted = (hits: GuideHit[], by: Record<GuideHit['kind'], number>) =>
    hits
      .map((hit, i) => ({ hit, i }))
      .sort((a, b) => by[a.hit.kind] - by[b.hit.kind] || a.i - b.i)
      .map(({ hit }) => hit);
  return [...sorted(titled, order), ...sorted(mentioned, mentionOrder)];
}
