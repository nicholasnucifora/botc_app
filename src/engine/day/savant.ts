import { getCharacter } from '../../data/characters';
import { getScript } from '../../data/scripts';
import { stepActor } from '../characters/bmr/woke';
import type { StepResult } from '../model/events';
import type { CompletedStep, GameState, PlayerState } from '../model/state';
import { startingAlignment, type CharacterId, type PlayerId } from '../model/types';
import { alignmentOf, characterOf, isStepOf, seatedPlayers } from '../selectors/players';
import {
  abilityStatus,
  hasAbility,
  impairment,
  vortoxWorks,
  witchCurse,
} from '../selectors/status';
import { nominationsOn } from './nominations';

/**
 * The Savant's 2 statements (1 true, 1 false), worked out from the grimoire. What the community
 * has found makes a good one is in docs/RULES_SECTS_AND_VIOLETS.md §6: statements that give the
 * Savant someone to talk to and are hard to check, and never ones that give away the Demon's type
 * (the Outsider count), prove or rule out the Vortox, name the Demon outright, or say what another
 * character would learn.
 */

export type SavantStrength = 'gentle' | 'medium' | 'strong';
export type SavantTopic = 'characters' | 'seating' | 'teams' | 'night' | 'votes' | 'story';

export const SAVANT_TOPICS: ReadonlyArray<{ id: SavantTopic; label: string }> = [
  { id: 'characters', label: 'Characters' },
  { id: 'seating', label: 'Seating' },
  { id: 'teams', label: 'Good & evil' },
  { id: 'night', label: 'Last night' },
  { id: 'votes', label: 'Yesterday’s votes' },
  { id: 'story', label: 'The story so far' },
];

/** A statement the app has checked against the grimoire. */
export interface SavantIdea {
  /** What kind of statement it is: the 2 told together shouldn't be the same kind. */
  key: string;
  topic: SavantTopic;
  strength: SavantStrength;
  truth: boolean;
  text: string;
  /** Who it names or depends on. */
  about: PlayerId[];
}

/** What the Savant may be told today. */
export type SavantRule =
  /** 1 true and 1 false: the ability working as normal. */
  | 'one-of-each'
  /** The Vortox: "Even if they are drunk or poisoned, it must be false." */
  | 'both-false'
  /** Drunk or poisoned: they might get 2 true or 2 false instead. */
  | 'any';

export function savantRule(state: GameState, savantId: PlayerId): SavantRule {
  const player = state.players[savantId];
  if (!player || abilityStatus(state, savantId).soberAndHealthy) return 'one-of-each';
  if (characterOf(player)?.team === 'townsfolk' && vortoxWorks(state)) return 'both-false';
  return impairment(state, savantId) === null ? 'one-of-each' : 'any';
}

/** How strong statements should be by now: they've earned more as the game goes on. */
export function savantStrengthFor(day: number): SavantStrength {
  return day <= 2 ? 'gentle' : day <= 4 ? 'medium' : 'strong';
}

/** How much a statement gives away. Any of them can be picked on any day. */
export const SAVANT_STRENGTHS: ReadonlyArray<{
  id: SavantStrength;
  label: string;
  meaning: string;
}> = [
  {
    id: 'gentle',
    label: 'Gentle',
    meaning:
      'Gives them a reason to go and talk to people. Won’t solve much. Best on days 1 and 2.',
  },
  {
    id: 'medium',
    label: 'Medium',
    meaning: 'Narrows things down, so they have to work out who to trust. Best on days 3 and 4.',
  },
  {
    id: 'strong',
    label: 'Strong',
    meaning: 'Can crack the game open: who’s evil, or how close the Demon is. Best from day 5.',
  },
];

/** What makes a good statement, from the people who run the Savant most. */
export const SAVANT_TIPS: readonly string[] = [
  'Make them work for it: both should sound believable, and neither should be easy to check. If one can be proved, the other is solved.',
  'Best of all, the false one fits the story evil is telling.',
  'Prefer statements that still help if they turn out to be false.',
  'Say the fact itself, not what another character would learn ("A Chef would get 1" gets very confusing with a Vortox around).',
  'Don’t talk about the Outsider count changing, or anything that proves or rules out the Vortox: both give the Demon away.',
  'Don’t name the Demon outright, and skip Demon bluffs: evil can bluff anything.',
  'Stuck? You can take your time, or ask them to come back in a few minutes.',
];

/**
 * Ideas only the Storyteller can judge, about the people in the room. The app can't check these:
 * they're a starting point to change and then mark as true or false.
 */
export const SAVANT_ROOM_IDEAS: readonly string[] = [
  'Everyone wearing glasses is good.',
  'A Minion is sitting on the couch.',
  'The Demon is wearing something black.',
  'The Demon is a woman.',
  'You spoke privately with an evil player today.',
  'An evil player has claimed to be the Sage.',
  'Two players claiming the same character are on the same team.',
];

// --- The table, as the statements see it --------------------------------------------------------

interface Table {
  state: GameState;
  me: PlayerState;
  day: number;
  random: () => number;
  /** Pick this player when choosing who to name, if possible. */
  focus: PlayerId | undefined;
  /** Everyone with a character, clockwise: Travellers and the dead too. */
  everyone: PlayerState[];
  /** Who can be named: everyone but the Savant and Travellers. */
  others: PlayerState[];
  script: readonly CharacterId[];
}

type Draft = { text: string; truth: boolean; about: PlayerState[] };

const said = (text: string, truth: boolean, about: PlayerState[] = []): Draft => ({
  text,
  truth,
  about,
});

/** Something and its opposite: one of them is true. */
const eitherWay = (
  yes: string,
  no: string,
  isTrue: boolean,
  about: PlayerState[] = [],
): Draft[] => [said(yes, isTrue, about), said(no, !isTrue, about)];

const teamOf = (p: PlayerState) => characterOf(p)?.team;
const isEvil = (p: PlayerState) => alignmentOf(p) === 'evil';
const isTownsfolk = (p: PlayerState) => teamOf(p) === 'townsfolk';
const isDemon = (p: PlayerState) => teamOf(p) === 'demon';
const characterName = (id: CharacterId) => getCharacter(id).name;
const names = (people: readonly PlayerState[]) => people.map((p) => p.name);
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

function joined(items: readonly string[], word: 'and' | 'or'): string {
  return items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} ${word} ${items[items.length - 1]}`;
}

function shuffle<T>(t: Pick<Table, 'random'>, list: readonly T[]): T[] {
  return [...list]
    .map((v) => ({ v, k: t.random() }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.v);
}

function pickOne<T>(t: Table, list: readonly T[]): T | undefined {
  return list[Math.floor(t.random() * list.length)];
}

/** Some players at random, always including the focus if they're in the list. */
function sample(t: Table, people: readonly PlayerState[], n: number): PlayerState[] {
  const mixed = shuffle(t, people);
  return [...mixed.filter((p) => p.id === t.focus), ...mixed.filter((p) => p.id !== t.focus)].slice(
    0,
    n,
  );
}

/** A number, and a believable wrong one next to it. */
function numbered(
  t: Table,
  truth: number,
  min: number,
  max: number,
  render: (n: number) => string,
  about: PlayerState[] = [],
): Draft[] {
  const wrong = pickOne(
    t,
    [truth - 1, truth + 1].filter((n) => n >= min && n <= max),
  );
  return [
    said(render(truth), true, about),
    ...(wrong === undefined ? [] : [said(render(wrong), false, about)]),
  ];
}

function holderOf(t: Table, id: CharacterId): PlayerState | undefined {
  return t.everyone.find((p) => p.characterId === id);
}

const inPlay = (t: Table, id: CharacterId) => holderOf(t, id) !== undefined;

/** They know their own character, so it's no use telling them about it. */
function notMine(t: Table, id: CharacterId): boolean {
  const { characterId, believedCharacterId, gainedAbility } = t.me;
  return id !== characterId && id !== believedCharacterId && id !== gainedAbility;
}

function onScript(t: Table, ids: readonly CharacterId[]): CharacterId[] {
  return ids.filter((id) => t.script.includes(id) && notMine(t, id));
}

function scriptRoles(t: Table, teams: ReadonlyArray<string>): CharacterId[] {
  return t.script.filter((id) => teams.includes(getCharacter(id).team) && notMine(t, id));
}

/** Characters unlikely to come out in the open, so statements about them stay hard to check. */
const QUIET_TOWNSFOLK = ['sage', 'snakecharmer', 'philosopher', 'seamstress'];
const QUIET_OUTSIDERS = ['mutant', 'sweetheart', 'barber'];
const quietRoles = (t: Table) => onScript(t, [...QUIET_TOWNSFOLK, ...QUIET_OUTSIDERS]);

function neighbours(t: Table, p: PlayerState): PlayerState[] {
  const n = t.everyone.length;
  const i = t.everyone.findIndex((x) => x.id === p.id);
  const both = [t.everyone[(i + 1) % n]!, t.everyone[(i - 1 + n) % n]!];
  return [...new Set(both)].filter((x) => x.id !== p.id);
}

/** The lines of neighbouring players round the circle who all pass the test. */
function linesOf(t: Table, test: (p: PlayerState) => boolean): PlayerState[][] {
  const n = t.everyone.length;
  const start = t.everyone.findIndex((p) => !test(p));
  if (start < 0) return n > 0 ? [[...t.everyone]] : [];
  const lines: PlayerState[][] = [];
  let line: PlayerState[] = [];
  for (let k = 1; k <= n; k++) {
    const p = t.everyone[(start + k) % n]!;
    if (test(p)) {
      line.push(p);
    } else {
      if (line.length > 0) lines.push(line);
      line = [];
    }
  }
  return lines;
}

const longest = (lines: readonly PlayerState[][]) => Math.max(0, ...lines.map((l) => l.length));

/**
 * The shortest and longest the longest line of `count` such players could be, sitting anywhere
 * (so a wrong number is always one that's possible).
 */
function lineRange(t: Table, count: number): [min: number, max: number] {
  const rest = t.everyone.length - count;
  return [rest > 0 ? Math.ceil(count / rest) : count, count];
}

function seatsApart(t: Table, a: PlayerState, b: PlayerState): number {
  const gap = Math.abs(t.everyone.indexOf(a) - t.everyone.indexOf(b));
  return Math.min(gap, t.everyone.length - gap);
}

const startedAs = (t: Table, p: PlayerState) =>
  t.state.characterChanges.find((c) => c.playerId === p.id)?.from ?? p.characterId;

// --- What happened last night ------------------------------------------------------------------

const lastNight = (t: Table): CompletedStep[] =>
  t.state.completedSteps.filter((s) => s.night === t.day);

const stepFor = (t: Table, id: CharacterId) => lastNight(t).find((s) => s.stepId === id);

/** Only players chosen by a player, excluding the Storyteller's decisions. */
function chosenAt(step: CompletedStep): PlayerId[] {
  if (isStepOf(step.stepId, 'barista') || isStepOf(step.stepId, 'cacklejack')) return [];
  const { result }: { result: StepResult } = step;
  return result.kind === 'choice' ||
    result.kind === 'yesno' ||
    result.kind === 'pair' ||
    result.kind === 'picked'
    ? result.playerIds
    : [];
}

/** Who a step woke, going by who has that ability. A step id can be "dreamer-philosopher". */
function actorAt(t: Table, step: CompletedStep): PlayerState | undefined {
  return stepActor(t.state, step.stepId);
}

/** Yesterday's nominations, when the Storyteller recorded them. */
const yesterday = (t: Table) => nominationsOn(t.state, t.day - 1);
/** Whether votes were recorded on all of them, so "nobody voted" can be trusted. */
const votesKnown = (t: Table) => {
  const noms = yesterday(t);
  return noms.length > 0 && noms.every((n) => n.voterIds.length > 0);
};

const player = (t: Table, id: PlayerId) => t.state.players[id]!;

// --- The statements ------------------------------------------------------------------------------

interface Template {
  key: string;
  topic: SavantTopic;
  strength: SavantStrength;
  /** The first day it makes sense (it needs something to have happened). */
  from?: number;
  make(t: Table): Draft[];
}

/** "Exactly N of the characters that do this are in play": says a lot without pointing at anyone. */
function group(key: string, ids: readonly CharacterId[], what: (one: boolean) => string): Template {
  return {
    key,
    topic: 'characters',
    strength: 'gentle',
    make(t) {
      const roles = onScript(t, ids);
      if (roles.length < 3) return [];
      const n = roles.filter((id) => inPlay(t, id)).length;
      const list = roles.map(characterName).join(', ');
      return numbered(t, n, 0, roles.length, (k) =>
        k === 0
          ? `No characters that ${what(false)} are in play (${list}).`
          : `Exactly ${k} ${plural(k, 'character', 'characters')} that ${what(k === 1)} ${plural(k, 'is', 'are')} in play (${list}).`,
      );
    },
  };
}

/** "The Witch chose a good player last night." False if there's no such choice. */
function minionChose(id: CharacterId): Template {
  return {
    key: `${id}-chose`,
    topic: 'night',
    strength: 'gentle',
    make(t) {
      if (!t.script.includes(id) || !notMine(t, id)) return [];
      const step = stepFor(t, id);
      const chosen = step && chosenAt(step)[0];
      const target = chosen ? player(t, chosen) : undefined;
      const name = characterName(id);
      return [
        said(`The ${name} chose a good player last night.`, !!target && !isEvil(target)),
        said(`The ${name} chose an evil player last night.`, !!target && isEvil(target)),
      ];
    },
  };
}

/** "An evil player was nominated yesterday", and its opposite. */
function nominatedYesterday(
  key: string,
  what: string,
  test: (p: PlayerState) => boolean,
): Template {
  return {
    key,
    topic: 'votes',
    strength: 'medium',
    from: 2,
    make(t) {
      const noms = yesterday(t);
      if (noms.length === 0) return [];
      const yes = noms.some((n) => test(player(t, n.nomineeId)));
      return eitherWay(
        `${what} was nominated yesterday.`,
        `No ${what.replace(/^(An|A) /, '')} was nominated yesterday.`,
        yes,
      );
    },
  };
}

const TEMPLATES: readonly Template[] = [
  // --- Characters ---
  {
    key: 'quiet-three',
    topic: 'characters',
    strength: 'gentle',
    make(t) {
      const trio = [
        ...shuffle(t, onScript(t, QUIET_TOWNSFOLK)).slice(0, 2),
        ...shuffle(t, onScript(t, QUIET_OUTSIDERS)).slice(0, 1),
      ];
      if (trio.length < 3) return [];
      const list = joined(
        trio.map((id) => `the ${characterName(id)}`),
        'and',
      );
      const n = trio.filter((id) => inPlay(t, id)).length;
      return numbered(t, n, 0, 3, (k) =>
        k === 0
          ? `None of ${list} are in play.`
          : `Exactly ${k} of ${list} ${plural(k, 'is', 'are')} in play.`,
      );
    },
  },
  {
    key: 'good-in-play',
    topic: 'characters',
    strength: 'gentle',
    make(t) {
      const id = pickOne(t, scriptRoles(t, ['townsfolk', 'outsider']));
      if (!id) return [];
      const name = characterName(id);
      return eitherWay(`The ${name} is in play.`, `The ${name} is not in play.`, inPlay(t, id));
    },
  },
  {
    key: 'either-in-play',
    topic: 'characters',
    strength: 'gentle',
    make(t) {
      const roles = shuffle(t, scriptRoles(t, ['townsfolk', 'outsider']));
      const here = roles.filter((id) => inPlay(t, id));
      const gone = roles.filter((id) => !inPlay(t, id));
      const line = (a: CharacterId, b: CharacterId) =>
        `Either the ${characterName(a)} or the ${characterName(b)} is in play.`;
      const out: Draft[] = [];
      const other = roles.find((id) => id !== here[0]);
      if (here[0] && other) out.push(said(line(here[0], other), true));
      if (gone[0] && gone[1]) out.push(said(line(gone[0], gone[1]), false));
      return out;
    },
  },
  {
    key: 'both-in-play',
    topic: 'characters',
    strength: 'gentle',
    make(t) {
      const roles = shuffle(t, scriptRoles(t, ['townsfolk', 'outsider']));
      const here = roles.filter((id) => inPlay(t, id));
      const gone = roles.filter((id) => !inPlay(t, id));
      const line = (a: CharacterId, b: CharacterId) =>
        `Both the ${characterName(a)} and the ${characterName(b)} are in play.`;
      const out: Draft[] = [];
      if (here[0] && here[1]) out.push(said(line(here[0], here[1]), true));
      if (here[0] && gone[0]) out.push(said(line(here[0], gone[0]), false));
      return out;
    },
  },
  group(
    'group-demon-change',
    ['fanggu', 'pithag', 'barber', 'snakecharmer'],
    () => 'can change who the Demon is',
  ),
  group(
    'group-droison',
    ['nodashii', 'vigormortis', 'sweetheart', 'snakecharmer', 'philosopher'],
    () => 'can make someone drunk or poisoned',
  ),
  group('group-numbers', ['clockmaker', 'mathematician', 'oracle', 'juggler'], (one) =>
    one ? 'learns a number' : 'learn a number',
  ),
  group('group-yes-no', ['flowergirl', 'towncrier', 'seamstress', 'artist'], (one) =>
    one ? 'learns a yes or no' : 'learn a yes or no',
  ),
  {
    key: 'one-of-three-is',
    topic: 'characters',
    strength: 'medium',
    make(t) {
      const roles = shuffle(t, quietRoles(t));
      const out: Draft[] = [];
      const line = (three: PlayerState[], id: CharacterId) =>
        said(
          `One of ${joined(names(shuffle(t, three)), 'or')} is the ${characterName(id)}.`,
          three.some((p) => p.characterId === id),
          three,
        );
      const held = roles.find((id) => {
        const holder = holderOf(t, id);
        return holder && holder.id !== t.me.id;
      });
      if (held) {
        const holder = holderOf(t, held)!;
        const rest = sample(
          t,
          t.others.filter((p) => p.id !== holder.id),
          2,
        );
        if (rest.length === 2) out.push(line([holder, ...rest], held));
      }
      const unheld = roles[0];
      if (unheld) {
        const three = sample(
          t,
          t.others.filter((p) => p.characterId !== unheld),
          3,
        );
        if (three.length === 3) out.push(line(three, unheld));
      }
      return out;
    },
  },
  {
    key: 'none-of-three-is',
    topic: 'characters',
    strength: 'medium',
    make(t) {
      const id = pickOne(t, scriptRoles(t, ['minion']));
      if (!id) return [];
      const name = characterName(id);
      const line = (three: PlayerState[]) =>
        said(
          `None of ${joined(names(shuffle(t, three)), 'or')} is the ${name}.`,
          !three.some((p) => p.characterId === id),
          three,
        );
      const out: Draft[] = [];
      const clear = sample(
        t,
        t.others.filter((p) => p.characterId !== id),
        3,
      );
      if (clear.length === 3) out.push(line(clear));
      const holder = holderOf(t, id);
      if (holder && holder.id !== t.me.id) {
        const rest = sample(
          t,
          t.others.filter((p) => p.id !== holder.id),
          2,
        );
        if (rest.length === 2) out.push(line([holder, ...rest]));
      }
      return out;
    },
  },
  {
    key: 'minion-in-play',
    topic: 'characters',
    strength: 'medium',
    make(t) {
      const id = pickOne(t, scriptRoles(t, ['minion']));
      if (!id) return [];
      const name = characterName(id);
      return eitherWay(`The ${name} is in play.`, `The ${name} is not in play.`, inPlay(t, id));
    },
  },
  {
    key: 'demon-not-in-play',
    topic: 'characters',
    strength: 'strong',
    make(t) {
      const id = pickOne(t, scriptRoles(t, ['demon']));
      return id ? [said(`The ${characterName(id)} is not in play.`, !inPlay(t, id))] : [];
    },
  },
  {
    key: 'evil-townsfolk',
    topic: 'characters',
    strength: 'medium',
    from: 2,
    make: (t) => [
      said(
        'There is an evil Townsfolk.',
        t.everyone.some((p) => isTownsfolk(p) && isEvil(p)),
      ),
    ],
  },
  {
    key: 'good-minion',
    topic: 'characters',
    strength: 'medium',
    from: 2,
    make: (t) => [
      said(
        'There is a good Minion.',
        t.everyone.some((p) => teamOf(p) === 'minion' && !isEvil(p)),
      ),
    ],
  },

  // --- Seating ---
  {
    key: 'longest-townsfolk',
    topic: 'seating',
    strength: 'medium',
    make(t) {
      const count = t.everyone.filter(isTownsfolk).length;
      if (count === 0) return [];
      const [min, max] = lineRange(t, count);
      return numbered(
        t,
        longest(linesOf(t, isTownsfolk)),
        min,
        max,
        (k) =>
          `The longest unbroken line of Townsfolk is ${k} ${plural(k, 'player', 'players')} long.`,
      );
    },
  },
  {
    key: 'longest-good',
    topic: 'seating',
    strength: 'medium',
    make(t) {
      const good = (p: PlayerState) => !isEvil(p);
      const count = t.everyone.filter(good).length;
      if (count === 0) return [];
      const [min, max] = lineRange(t, count);
      return numbered(
        t,
        longest(linesOf(t, good)),
        min,
        max,
        (k) =>
          `The longest unbroken line of good players is ${k} ${plural(k, 'player', 'players')} long.`,
      );
    },
  },
  {
    key: 'you-in-longest',
    topic: 'seating',
    strength: 'medium',
    make(t) {
      const lines = linesOf(t, isTownsfolk);
      const top = longest(lines);
      const winners = lines.filter((l) => l.length === top);
      // "The" longest line only makes sense if there's just one.
      if (top < 2 || winners.length !== 1) return [];
      return eitherWay(
        'You are sitting in the longest unbroken line of Townsfolk.',
        'You are not sitting in the longest unbroken line of Townsfolk.',
        winners[0]!.includes(t.me),
      );
    },
  },
  {
    key: 'townsfolk-pairs',
    topic: 'seating',
    strength: 'gentle',
    make(t) {
      const seats = t.everyone.length;
      const count = t.everyone.filter(isTownsfolk).length;
      if (count === 0 || seats < 3) return [];
      const pairs = t.everyone.filter(
        (p, i) => isTownsfolk(p) && isTownsfolk(t.everyone[(i + 1) % seats]!),
      ).length;
      return numbered(
        t,
        pairs,
        Math.max(0, 2 * count - seats),
        seats > count ? count - 1 : count,
        (k) =>
          k === 0
            ? 'No two Townsfolk are sitting next to each other.'
            : `Exactly ${k} ${plural(k, 'pair', 'pairs')} of Townsfolk ${plural(k, 'is', 'are')} sitting next to each other.`,
      );
    },
  },
  {
    key: 'three-types',
    topic: 'seating',
    strength: 'gentle',
    make(t) {
      const seats = t.everyone.length;
      if (seats < 3) return [];
      const spots = t.everyone.filter((p, i) => {
        const types = [p, t.everyone[(i + 1) % seats]!, t.everyone[(i + 2) % seats]!].map(teamOf);
        return new Set(types).size === 3 && !types.includes('traveller');
      }).length;
      return numbered(t, spots, 0, seats, (k) =>
        k === 0
          ? 'Nowhere round the circle are 3 players in a row all different character types.'
          : `There ${plural(k, 'is', 'are')} exactly ${k} ${plural(k, 'spot', 'spots')} round the circle where 3 players in a row are all different character types.`,
      );
    },
  },
  {
    key: 'minions-together',
    topic: 'seating',
    strength: 'medium',
    make(t) {
      const minions = t.everyone.filter((p) => teamOf(p) === 'minion');
      if (minions.length < 2) return [];
      const together = minions.some((m) => neighbours(t, m).some((n) => teamOf(n) === 'minion'));
      return minions.length === 2
        ? eitherWay(
            'The Minions are sitting next to each other.',
            'The Minions are not sitting next to each other.',
            together,
          )
        : eitherWay(
            'At least two Minions are sitting next to each other.',
            'No two Minions are sitting next to each other.',
            together,
          );
    },
  },
  {
    key: 'evil-together',
    topic: 'seating',
    strength: 'medium',
    make: (t) =>
      eitherWay(
        'Two evil players are sitting next to each other.',
        'No two evil players are sitting next to each other.',
        t.everyone.some((p) => isEvil(p) && neighbours(t, p).some(isEvil)),
      ),
  },
  {
    key: 'outsiders-by-minion',
    topic: 'seating',
    strength: 'gentle',
    make(t) {
      const outsiders = t.everyone.filter((p) => teamOf(p) === 'outsider');
      const n = outsiders.filter((o) =>
        neighbours(t, o).some((x) => teamOf(x) === 'minion'),
      ).length;
      return numbered(t, n, 0, Math.max(outsiders.length, 1), (k) =>
        k === 0
          ? 'No Outsider has a Minion next to them.'
          : `Exactly ${k} ${plural(k, 'Outsider has', 'Outsiders have')} a Minion next to them.`,
      );
    },
  },
  {
    key: 'outsiders-by-townsfolk',
    topic: 'seating',
    strength: 'gentle',
    make(t) {
      const outsiders = t.everyone.filter((p) => teamOf(p) === 'outsider');
      const n = outsiders.filter((o) => neighbours(t, o).every(isTownsfolk)).length;
      return numbered(t, n, 0, Math.max(outsiders.length, 1), (k) =>
        k === 0
          ? 'No Outsider has Townsfolk on both sides.'
          : `Exactly ${k} ${plural(k, 'Outsider has', 'Outsiders have')} Townsfolk on both sides.`,
      );
    },
  },
  {
    key: 'two-characters-near',
    topic: 'seating',
    strength: 'medium',
    make(t) {
      const roles = shuffle(t, [...quietRoles(t), ...scriptRoles(t, ['minion'])]);
      const here = roles.filter((id) => inPlay(t, id));
      const gone = roles.filter((id) => !inPlay(t, id));
      const line = (a: CharacterId, b: CharacterId, k: number) =>
        k === 1
          ? `The ${characterName(a)} and the ${characterName(b)} are sitting next to each other.`
          : `The ${characterName(a)} and the ${characterName(b)} are sitting within ${k} seats of each other.`;
      const out: Draft[] = [];
      const [a, b] = here;
      if (a && b) {
        const pa = holderOf(t, a)!;
        const pb = holderOf(t, b)!;
        const apart = seatsApart(t, pa, pb);
        out.push(said(line(a, b, apart), true, [pa, pb]));
        if (apart > 1) out.push(said(line(a, b, apart - 1), false, [pa, pb]));
      }
      if (a && gone[0]) {
        const pa = holderOf(t, a)!;
        out.push(said(line(a, gone[0], 2), false, [pa]));
      }
      return out;
    },
  },
  {
    key: 'role-by-evil',
    topic: 'seating',
    strength: 'medium',
    make(t) {
      const roles = shuffle(t, quietRoles(t));
      const line = (id: CharacterId, k: number) =>
        `There is a ${characterName(id)}, and they are sitting next to ${k === 0 ? 'no evil players' : `exactly ${k} evil ${plural(k, 'player', 'players')}`}.`;
      const out: Draft[] = [];
      const held = roles.find((id) => inPlay(t, id));
      if (held) {
        const holder = holderOf(t, held)!;
        const n = neighbours(t, holder).filter(isEvil).length;
        out.push(...numbered(t, n, 0, 2, (k) => line(held, k), [holder]));
      }
      const gone = roles.find((id) => !inPlay(t, id));
      if (gone) out.push(said(line(gone, 1), false));
      return out;
    },
  },
  {
    key: 'demon-by-outsider',
    topic: 'seating',
    strength: 'strong',
    make(t) {
      const demons = t.everyone.filter((p) => isDemon(p) && p.alive);
      if (demons.length === 0) return [];
      const near = demons.some((d) => neighbours(t, d).some((n) => teamOf(n) === 'outsider'));
      return demons.length === 1
        ? eitherWay(
            'The Demon is sitting next to an Outsider.',
            'The Demon is not sitting next to an Outsider.',
            near,
          )
        : eitherWay(
            'A Demon is sitting next to an Outsider.',
            'No Demon is sitting next to an Outsider.',
            near,
          );
    },
  },
  {
    key: 'demon-townsfolk-neighbours',
    topic: 'seating',
    strength: 'strong',
    make(t) {
      const demons = t.everyone.filter((p) => isDemon(p) && p.alive);
      if (demons.length !== 1) return [];
      const n = neighbours(t, demons[0]!).filter(isTownsfolk).length;
      return numbered(t, n, 0, 2, (k) =>
        k === 0
          ? 'The Demon is not sitting next to any Townsfolk.'
          : `The Demon is sitting next to exactly ${k} Townsfolk.`,
      );
    },
  },

  // --- Good and evil ---
  {
    key: 'your-neighbours-alike',
    topic: 'teams',
    strength: 'gentle',
    make(t) {
      const pair = neighbours(t, t.me);
      if (pair.length < 2) return [];
      return eitherWay(
        'Your neighbours are the same alignment.',
        'Your neighbours are different alignments.',
        isEvil(pair[0]!) === isEvil(pair[1]!),
        pair,
      );
    },
  },
  {
    key: 'your-evil-neighbour',
    topic: 'teams',
    strength: 'gentle',
    make(t) {
      const pair = neighbours(t, t.me);
      return eitherWay(
        'You have an evil neighbour.',
        'Both of your neighbours are good.',
        pair.some(isEvil),
        pair,
      );
    },
  },
  {
    key: 'your-townsfolk-neighbours',
    topic: 'teams',
    strength: 'gentle',
    make(t) {
      const pair = neighbours(t, t.me);
      return numbered(
        t,
        pair.filter(isTownsfolk).length,
        0,
        pair.length,
        (k) =>
          k === 0
            ? 'Neither of your neighbours is a Townsfolk.'
            : k === 2
              ? 'Both of your neighbours are Townsfolk.'
              : 'Exactly 1 of your neighbours is a Townsfolk.',
        pair,
      );
    },
  },
  {
    key: 'nearest-evil',
    topic: 'teams',
    strength: 'medium',
    make(t) {
      const n = t.everyone.length;
      const at = t.everyone.indexOf(t.me);
      const stepsTo = (dir: 1 | -1) => {
        for (let k = 1; k < n; k++) {
          if (isEvil(t.everyone[(at + dir * k + n * k) % n]!)) return k;
        }
        return null;
      };
      const clockwise = stepsTo(1);
      const anti = stepsTo(-1);
      if (clockwise === null || anti === null || clockwise === anti) return [];
      return eitherWay(
        'Your nearest evil player is clockwise from you.',
        'Your nearest evil player is anticlockwise from you.',
        clockwise < anti,
      );
    },
  },
  {
    key: 'one-of-three-evil',
    topic: 'teams',
    strength: 'medium',
    make(t) {
      const evil = t.others.filter(isEvil);
      const good = t.others.filter((p) => !isEvil(p));
      const line = (three: PlayerState[]) =>
        said(
          `Exactly 1 of ${joined(names(shuffle(t, three)), 'and')} is evil.`,
          three.filter(isEvil).length === 1,
          three,
        );
      const out: Draft[] = [];
      if (evil.length >= 1 && good.length >= 2) {
        out.push(line([...sample(t, evil, 1), ...sample(t, good, 2)]));
      }
      const focusEvil = evil.some((p) => p.id === t.focus);
      if (good.length >= 3 && !focusEvil) out.push(line(sample(t, good, 3)));
      else if (evil.length >= 2 && good.length >= 1) {
        out.push(line([...sample(t, evil, 2), ...sample(t, good, 1)]));
      }
      return out;
    },
  },
  {
    key: 'more-evil-here',
    topic: 'teams',
    strength: 'medium',
    make(t) {
      const six = sample(t, t.others, 6);
      if (six.length < 6) return [];
      const mixed = shuffle(t, six);
      const a = mixed.slice(0, 3);
      const b = mixed.slice(3);
      const evil = (group: PlayerState[]) => group.filter(isEvil).length;
      const line = (x: PlayerState[], y: PlayerState[]) =>
        said(
          `There are more evil players among ${joined(names(x), 'and')} than among ${joined(names(y), 'and')}.`,
          evil(x) > evil(y),
          six,
        );
      return [line(a, b), line(b, a)];
    },
  },
  {
    key: 'same-alignment',
    topic: 'teams',
    strength: 'medium',
    make(t) {
      const [a, b] = sample(t, t.others, 2);
      if (!a || !b) return [];
      return eitherWay(
        `${a.name} and ${b.name} are the same alignment.`,
        `${a.name} and ${b.name} are different alignments.`,
        isEvil(a) === isEvil(b),
        [a, b],
      );
    },
  },
  {
    key: 'neighbour-of-someone',
    topic: 'teams',
    strength: 'medium',
    make(t) {
      const [someone] = sample(t, t.others, 1);
      if (!someone) return [];
      return eitherWay(
        `At least one of ${someone.name}’s neighbours is evil.`,
        `Both of ${someone.name}’s neighbours are good.`,
        neighbours(t, someone).some(isEvil),
        [someone],
      );
    },
  },
  {
    key: 'is-evil',
    topic: 'teams',
    strength: 'strong',
    make(t) {
      // Never the Demon: the wiki says not to name them directly.
      const [bad] = sample(
        t,
        t.others.filter((p) => isEvil(p) && !isDemon(p)),
        1,
      );
      const [good] = sample(
        t,
        t.others.filter((p) => !isEvil(p)),
        1,
      );
      return [
        ...(bad ? [said(`${bad.name} is evil.`, true, [bad])] : []),
        ...(good ? [said(`${good.name} is evil.`, false, [good])] : []),
      ];
    },
  },
  {
    key: 'is-minion',
    topic: 'teams',
    strength: 'strong',
    make(t) {
      const [minion] = sample(
        t,
        t.others.filter((p) => teamOf(p) === 'minion'),
        1,
      );
      const [good] = sample(
        t,
        t.others.filter((p) => !isEvil(p)),
        1,
      );
      return [
        ...(minion ? [said(`${minion.name} is a Minion.`, true, [minion])] : []),
        ...(good ? [said(`${good.name} is a Minion.`, false, [good])] : []),
      ];
    },
  },
  {
    key: 'started-demon-or-good',
    topic: 'teams',
    strength: 'strong',
    make(t) {
      const startedDemon = (p: PlayerState) => {
        const first = startedAs(t, p);
        return !!first && getCharacter(first).team === 'demon';
      };
      const line = (p: PlayerState) =>
        `Either ${p.name} started as the Demon, or ${p.name} is good.`;
      const [good] = sample(
        t,
        t.others.filter((p) => !isEvil(p)),
        1,
      );
      const [bad] = sample(
        t,
        t.others.filter((p) => isEvil(p) && !startedDemon(p)),
        1,
      );
      return [
        ...(good ? [said(line(good), true, [good])] : []),
        ...(bad ? [said(line(bad), false, [bad])] : []),
      ];
    },
  },
  {
    key: 'demon-one-of-three',
    topic: 'teams',
    strength: 'strong',
    make(t) {
      const demons = t.others.filter(isDemon);
      const rest = t.others.filter((p) => !isDemon(p));
      const allDemons = t.everyone.filter(isDemon);
      const one = allDemons.length === 1 ? 'the Demon' : 'a Demon';
      const line = (three: PlayerState[]) =>
        said(
          `One of ${joined(names(shuffle(t, three)), 'or')} is ${one}.`,
          three.some(isDemon),
          three,
        );
      const out: Draft[] = [];
      if (demons.length > 0 && rest.length >= 2) {
        out.push(line([...sample(t, demons, 1), ...sample(t, rest, 2)]));
      }
      if (rest.length >= 3) out.push(line(sample(t, rest, 3)));
      return out;
    },
  },

  // --- Last night ---
  {
    key: 'charmer-chose',
    topic: 'night',
    strength: 'gentle',
    make(t) {
      if (!t.script.includes('snakecharmer') || !notMine(t, 'snakecharmer')) return [];
      // They found the Demon and swapped: everyone involved knows, and the teams have moved.
      const swapped = t.state.characterChanges.some(
        (c) => c.cause === 'snakecharmer' && c.phase.kind === 'night' && c.phase.night === t.day,
      );
      if (swapped) return [];
      const kinds = { townsfolk: 'a Townsfolk', outsider: 'an Outsider', minion: 'a Minion' };
      const step = stepFor(t, 'snakecharmer');
      const chosen = step && chosenAt(step)[0];
      const team = chosen ? teamOf(player(t, chosen)) : undefined;
      const line = (kind: string) => `The Snake Charmer chose ${kind} last night.`;
      const out: Draft[] = [];
      const isKnown = team === 'townsfolk' || team === 'outsider' || team === 'minion';
      if (isKnown) out.push(said(line(kinds[team]), true));
      const wrong = pickOne(
        t,
        Object.entries(kinds).filter(([k]) => k !== team),
      );
      if (wrong) out.push(said(line(wrong[1]), false));
      return out;
    },
  },
  minionChose('witch'),
  minionChose('cerenovus'),
  {
    key: 'evil-chose-self',
    topic: 'night',
    strength: 'gentle',
    make(t) {
      if (!onScript(t, ['witch', 'cerenovus']).length) return [];
      const did = lastNight(t).some((s) => {
        const actor = actorAt(t, s);
        return !!actor && isEvil(actor) && chosenAt(s).includes(actor.id);
      });
      return eitherWay(
        'An evil player chose themself last night.',
        'No evil player chose themself last night.',
        did,
      );
    },
  },
  {
    key: 'neighbours-chosen',
    topic: 'night',
    strength: 'gentle',
    make(t) {
      const pair = neighbours(t, t.me);
      const chosen = pair.filter((n) =>
        lastNight(t).some((s) => chosenAt(s).includes(n.id) && actorAt(t, s)?.id !== n.id),
      ).length;
      return numbered(
        t,
        chosen,
        0,
        pair.length,
        (k) =>
          k === 0
            ? 'Neither of your neighbours was chosen by another player last night.'
            : k === 2
              ? 'Both of your neighbours were chosen by other players last night.'
              : 'Exactly 1 of your neighbours was chosen by another player last night.',
        pair,
      );
    },
  },
  {
    key: 'once-used',
    topic: 'night',
    strength: 'gentle',
    make(t) {
      const used = t.everyone.filter(
        (p) =>
          (p.characterId === 'philosopher' && p.gainedAbility !== null) ||
          t.state.reminders.some(
            (r) =>
              r.playerId === p.id &&
              r.label === 'No Ability' &&
              ['seamstress', 'artist'].includes(r.sourceCharacterId),
          ),
      ).length;
      return numbered(t, used, 0, used + 1, (k) =>
        k === 0
          ? 'No once-per-game abilities have been used.'
          : `Exactly ${k} once-per-game ${plural(k, 'ability has', 'abilities have')} been used.`,
      );
    },
  },
  {
    key: 'shown-a-number',
    topic: 'night',
    strength: 'gentle',
    make(t) {
      const n = lastNight(t).filter((s) => s.result.kind === 'number').length;
      return numbered(t, n, 0, n + 1, (k) =>
        k === 0
          ? 'Nobody was shown a number last night.'
          : `Exactly ${k} ${plural(k, 'player was', 'players were')} shown a number last night.`,
      );
    },
  },
  {
    key: 'declined',
    topic: 'night',
    strength: 'gentle',
    make: (t) => [
      said(
        'Last night, a player chose not to use their ability.',
        lastNight(t).some((s) => s.result.kind === 'declined'),
      ),
    ],
  },
  {
    key: 'townsfolk-chose-evil',
    topic: 'night',
    strength: 'medium',
    make(t) {
      const choosers = lastNight(t).flatMap((s) => {
        const actor = actorAt(t, s);
        return actor && isTownsfolk(actor) && chosenAt(s).length > 0 ? [s] : [];
      });
      if (choosers.length === 0) return [];
      const n = choosers.filter((s) => chosenAt(s).some((id) => isEvil(player(t, id)))).length;
      return numbered(t, n, 0, choosers.length + 1, (k) =>
        k === 0
          ? 'No Townsfolk chose an evil player last night.'
          : `Exactly ${k} Townsfolk chose an evil player last night.`,
      );
    },
  },
  {
    key: 'changed-character',
    topic: 'night',
    strength: 'medium',
    from: 2,
    make: (t) =>
      eitherWay(
        'A player changed character last night.',
        'No player changed character last night.',
        t.state.characterChanges.some((c) => c.phase.kind === 'night' && c.phase.night === t.day),
      ),
  },
  {
    key: 'you-cursed',
    topic: 'night',
    strength: 'medium',
    make: (t) =>
      t.script.includes('witch') && notMine(t, 'witch')
        ? [said('You are cursed by the Witch.', witchCurse(t.state, t.me.id))]
        : [],
  },

  // --- Yesterday's votes ---
  nominatedYesterday('evil-nominated', 'An evil player', isEvil),
  nominatedYesterday('outsider-nominated', 'An Outsider', (p) => teamOf(p) === 'outsider'),
  {
    key: 'character-nominated',
    topic: 'votes',
    strength: 'gentle',
    from: 2,
    make(t) {
      const noms = yesterday(t);
      if (noms.length === 0) return [];
      const did = (id: CharacterId) =>
        noms.some((n) => player(t, n.nominatorId).characterId === id);
      const roles = shuffle(t, scriptRoles(t, ['townsfolk', 'outsider']));
      const line = (id: CharacterId) => `The ${characterName(id)} nominated yesterday.`;
      const yes = roles.find(did);
      const no = roles.find((id) => !did(id));
      return [
        ...(yes ? [said(line(yes), true, [holderOf(t, yes)!])] : []),
        ...(no ? [said(line(no), false)] : []),
      ];
    },
  },
  {
    key: 'outsider-voted',
    topic: 'votes',
    strength: 'medium',
    from: 2,
    make(t) {
      if (!votesKnown(t)) return [];
      const voted = yesterday(t)
        .flatMap((n) => n.voterIds)
        .some((id) => teamOf(player(t, id)) === 'outsider');
      return eitherWay('An Outsider voted yesterday.', 'No Outsiders voted yesterday.', voted);
    },
  },
  {
    key: 'evil-voted',
    topic: 'votes',
    strength: 'medium',
    from: 2,
    make(t) {
      if (!votesKnown(t)) return [];
      const voters = new Set(yesterday(t).flatMap((n) => n.voterIds));
      const n = [...voters].filter((id) => isEvil(player(t, id))).length;
      return numbered(t, n, 0, t.everyone.filter(isEvil).length, (k) =>
        k === 0
          ? 'No evil players voted yesterday.'
          : `Exactly ${k} evil ${plural(k, 'player', 'players')} voted yesterday.`,
      );
    },
  },
  {
    key: 'demon-voted',
    topic: 'votes',
    strength: 'medium',
    from: 2,
    make(t) {
      // Not if the Flowergirl learns this anyway.
      if (inPlay(t, 'flowergirl') || !votesKnown(t)) return [];
      const voted = yesterday(t).some((n) => n.demonVoterIds.length > 0);
      return eitherWay('A Demon voted yesterday.', 'No Demon voted yesterday.', voted);
    },
  },
  {
    key: 'minion-nominated',
    topic: 'votes',
    strength: 'medium',
    from: 2,
    make(t) {
      // Not if the Town Crier learns this anyway.
      if (inPlay(t, 'towncrier') || yesterday(t).length === 0) return [];
      return eitherWay(
        'A Minion nominated yesterday.',
        'No Minion nominated yesterday.',
        yesterday(t).some((n) => n.byMinion),
      );
    },
  },

  // --- The story so far ---
  {
    key: 'dead-evil',
    topic: 'story',
    strength: 'medium',
    from: 2,
    make(t) {
      // Not if the Oracle learns this anyway.
      const dead = t.everyone.filter((p) => !p.alive);
      if (dead.length === 0 || inPlay(t, 'oracle')) return [];
      return numbered(
        t,
        dead.filter(isEvil).length,
        0,
        Math.min(dead.length, t.everyone.filter(isEvil).length),
        (k) =>
          k === 0
            ? 'No dead players are evil.'
            : `Exactly ${k} dead ${plural(k, 'player is', 'players are')} evil.`,
      );
    },
  },
  {
    key: 'all-evil-alive',
    topic: 'story',
    strength: 'medium',
    from: 2,
    make(t) {
      const dead = t.everyone.filter((p) => !p.alive);
      if (dead.length === 0 || inPlay(t, 'oracle')) return [];
      return eitherWay(
        'All the evil players are still alive.',
        'At least one evil player is dead.',
        !dead.some(isEvil),
      );
    },
  },
  {
    key: 'first-death',
    topic: 'story',
    strength: 'medium',
    from: 2,
    make(t) {
      const first = t.state.deaths.find((d) => !d.seeming && d.cause !== 'left');
      const who = first && t.state.players[first.playerId];
      if (!who) return [];
      return eitherWay(
        'The first player to die was good.',
        'The first player to die was evil.',
        !isEvil(who),
        [who],
      );
    },
  },
  {
    key: 'death-not-demon',
    topic: 'story',
    strength: 'medium',
    from: 2,
    make(t) {
      const died = t.state.deaths.filter(
        (d) => d.phase.kind === 'night' && d.phase.night === t.day && !d.seeming,
      );
      const death = pickOne(t, died);
      const who = death && t.state.players[death.playerId];
      if (!who) return [];
      return [
        said(`${who.name} died last night, but not because of a Demon.`, death.cause !== 'demon', [
          who,
        ]),
      ];
    },
  },
  {
    key: 'changed-sides',
    topic: 'story',
    strength: 'medium',
    from: 2,
    make(t) {
      const startedOn = (p: PlayerState) => {
        const first = startedAs(t, p);
        return first ? startingAlignment(getCharacter(first).team) : null;
      };
      return [
        said(
          'A player who started good is now evil.',
          t.everyone.some((p) => startedOn(p) === 'good' && isEvil(p)),
        ),
        said(
          'A player who started evil is now good.',
          t.everyone.some((p) => startedOn(p) === 'evil' && !isEvil(p)),
        ),
      ];
    },
  },
  {
    key: 'dead-minion-ability',
    topic: 'story',
    strength: 'strong',
    from: 2,
    make(t) {
      if (!t.script.includes('vigormortis')) return [];
      const dead = t.others.filter((p) => !p.alive);
      const keeps = (p: PlayerState) => teamOf(p) === 'minion' && hasAbility(t.state, p.id);
      const line = (p: PlayerState) => `${p.name} is a dead Minion who still has their ability.`;
      const [yes] = sample(t, dead.filter(keeps), 1);
      const [no] = sample(
        t,
        dead.filter((p) => !keeps(p)),
        1,
      );
      return [
        ...(yes ? [said(line(yes), true, [yes])] : []),
        ...(no ? [said(line(no), false, [no])] : []),
      ];
    },
  },
];

// --- Getting ideas ------------------------------------------------------------------------------

/**
 * Every statement that can be made about the game right now, in a random order: some true, some
 * false. `random` decides who and what gets named. `focus` keeps only those about that player.
 */
export function savantIdeas(
  state: GameState,
  savantId: PlayerId,
  { random = Math.random, focus }: { random?: () => number; focus?: PlayerId } = {},
): SavantIdea[] {
  const me = state.players[savantId];
  if (!me) return [];
  const everyone = seatedPlayers(state).filter((p) => p.characterId);
  const t: Table = {
    state,
    me,
    day: state.phase.kind === 'day' ? state.phase.day : 0,
    random,
    focus,
    everyone,
    others: everyone.filter((p) => p.id !== me.id && teamOf(p) !== 'traveller'),
    script: getScript(state.scriptId).characterIds,
  };
  const ideas = shuffle(t, TEMPLATES).flatMap((template) =>
    template.from !== undefined && t.day < template.from
      ? []
      : template.make(t).map((draft): SavantIdea => ({
          key: template.key,
          topic: template.topic,
          strength: template.strength,
          truth: draft.truth,
          text: draft.text,
          about: draft.about.map((p) => p.id),
        })),
  );
  return focus === undefined ? ideas : ideas.filter((i) => i.about.includes(focus));
}

export interface IdeaWanted {
  truth: boolean;
  strength: SavantStrength;
  /** Kinds not to use: the other statement's, and the one being replaced. */
  notKeys?: ReadonlyArray<string | null>;
  /** Already told on an earlier visit, so not worth repeating. */
  notTexts?: readonly string[];
}

const STRENGTHS: readonly SavantStrength[] = ['gentle', 'medium', 'strong'];

/**
 * One idea that fits. Trying again from the seed it returns gives a different one. If nothing of
 * that strength is left it takes the nearest strength, and if nothing's left at all, null.
 */
export function nextSavantIdea(
  state: GameState,
  savantId: PlayerId,
  wanted: IdeaWanted,
  seed: number,
): { idea: SavantIdea | null; seed: number } {
  const next = seed + 1;
  const ideas = savantIdeas(state, savantId, { random: seededRandom(next * 7919 + 17) });
  const fits = (i: SavantIdea) => i.truth === wanted.truth && !wanted.notTexts?.includes(i.text);
  const fresh = ideas.filter((i) => fits(i) && !wanted.notKeys?.includes(i.key));
  const from = STRENGTHS.indexOf(wanted.strength);
  const byCloseness = [...STRENGTHS].sort(
    (a, b) => Math.abs(STRENGTHS.indexOf(a) - from) - Math.abs(STRENGTHS.indexOf(b) - from),
  );
  for (const list of [fresh, ideas.filter(fits)]) {
    for (const strength of byCloseness) {
      const idea = list.find((i) => i.strength === strength);
      if (idea) return { idea, seed: next };
    }
  }
  return { idea: null, seed: next };
}

/** A repeatable sequence of random numbers from a seed. */
export function seededRandom(seed: number): () => number {
  let state = Math.abs(Math.floor(seed)) % 233280;
  const step = () => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280;
  };
  // Nearby seeds start out alike: skip past that.
  step();
  step();
  return step;
}
