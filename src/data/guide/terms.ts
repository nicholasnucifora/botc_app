/**
 * The words a new Storyteller meets, explained in our own words (checked against the official
 * glossary: https://wiki.bloodontheclocktower.com/Glossary). The guide lists them all, and
 * wherever they come up in the app they're dotted: tap one (or hover, on a computer) to see what
 * it means.
 */

export type TermGroup = 'time' | 'life' | 'teams' | 'abilities' | 'storyteller';

export const TERM_GROUPS: ReadonlyArray<{ id: TermGroup; title: string }> = [
  { id: 'time', title: 'Night and day' },
  { id: 'life', title: 'Nominations, votes and deaths' },
  { id: 'teams', title: 'Teams and characters' },
  { id: 'abilities', title: 'Abilities' },
  { id: 'storyteller', title: 'Your side of the game' },
];

export interface Term {
  id: string;
  /** As the guide lists it. */
  word: string;
  /** What it means: a sentence or two. */
  means: string;
  /** An example, where one helps. */
  example?: string;
  group: TermGroup;
  /**
   * How it's written in a character's ability or the night's reminders, to make it tappable
   * there: whole words, any case. None for words too common to dot (night, die, choose).
   */
  forms?: readonly string[];
  /** Written as a pattern instead (the setup [brackets]). */
  pattern?: RegExp;
  /** Dotted in the app's own messages too, not only in abilities. */
  everywhere?: boolean;
}

export const TERMS: readonly Term[] = [
  // ---- Night and day ----
  {
    id: 'night',
    word: 'Night',
    group: 'time',
    means:
      'Everyone closes their eyes, and you wake characters one at a time to use their ability or learn something. The game starts with a night.',
  },
  {
    id: 'night-star',
    word: 'Night*',
    group: 'time',
    means: 'The star means "each night except the first".',
    example: 'The Imp kills "each night*", so nobody dies to it on the first night.',
    forms: ['night*'],
  },
  {
    id: 'day',
    word: 'Day',
    group: 'time',
    means:
      'Eyes open: everyone talks (in private too), then nominations and votes to execute someone. In this app the day has those two parts: talking, then nominations.',
  },
  {
    id: 'dusk',
    word: 'Dusk',
    group: 'time',
    means:
      'The moment a day ends and everyone closes their eyes for the night. Anything that lasts "until dusk" ends right then.',
    example:
      'The Sailor makes someone drunk at night "until dusk": they’re drunk for the rest of that night and all of the next day, until everyone closes their eyes again.',
    forms: ['dusk'],
    everywhere: true,
  },
  {
    id: 'dawn',
    word: 'Dawn',
    group: 'time',
    means:
      'The end of the night, just before everyone opens their eyes. You say who died in the night, but not how.',
    forms: ['dawn'],
    everywhere: true,
  },

  // ---- Nominations, votes and deaths ----
  {
    id: 'dead',
    word: 'Alive and dead',
    group: 'life',
    means:
      'Dead players stay in the game: they keep talking, and win or lose with their team. But they have no ability, can’t nominate, and get one last vote for the rest of the game.',
  },
  {
    id: 'nominate',
    word: 'Nominate',
    group: 'life',
    means:
      'Calling for a vote to execute someone. Each living player may nominate once a day, and each player can be nominated once a day.',
    forms: ['nominations', 'nomination', 'nominated', 'nominates', 'nominate', 'nominator'],
  },
  {
    id: 'vote',
    word: 'Vote',
    group: 'life',
    means:
      'Raising a hand for a nomination. Living players can vote as often as they like; a dead player has just one vote left for the rest of the game.',
    forms: ['voting', 'votes', 'voted', 'vote'],
  },
  {
    id: 'block',
    word: 'On the block',
    group: 'life',
    means:
      'Who will be executed at dusk, so far: they got votes from at least half the living players, and more than anyone else today. If someone else gets the same number, nobody is on the block.',
    forms: ['on the block'],
    everywhere: true,
  },
  {
    id: 'execution',
    word: 'Execution',
    group: 'life',
    means:
      'The town’s vote to kill someone: at most one a day, and there may be none. Executed players usually die, but someone protected can be executed and live.',
    forms: ['executions', 'execution', 'executed', 'execute'],
  },
  {
    id: 'dying',
    word: 'Dying vs being executed',
    group: 'life',
    means:
      'Dying is any death: an execution, the Demon’s kill, the Slayer’s shot. An ability that says "if you die" counts them all; "dies by execution" or "if executed" counts only execution.',
    example:
      'The Saint only loses the game for good if executed. A Saint the Demon kills at night is just dead.',
    forms: ['dies by execution', 'die by execution'],
  },
  {
    id: 'exile',
    word: 'Exile',
    group: 'life',
    means:
      'How Travellers are removed: they’re never executed. Anyone can support an exile, even dead players, and it isn’t a vote: it doesn’t use up anyone’s vote, it isn’t the day’s execution, and abilities can’t change it.',
    forms: ['exiled', 'exiles', 'exile'],
    everywhere: true,
  },
  {
    id: 'neighbours',
    word: 'Neighbours',
    group: 'life',
    means:
      'The players sitting either side. "Alive neighbours" skips over dead players to the nearest living one each way.',
    forms: [
      'alive neighbors',
      'alive neighbours',
      'neighbors',
      'neighbours',
      'neighbor',
      'neighbour',
    ],
  },

  // ---- Teams and characters ----
  {
    id: 'alignment',
    word: 'Alignment',
    group: 'teams',
    means:
      'Which team a player is on: good or evil. Townsfolk and Outsiders start good, Minions and Demons evil. Some abilities change a player’s team without changing their character, or the other way round. Everyone knows their own alignment.',
    forms: ['alignments', 'alignment'],
  },
  {
    id: 'winning',
    word: 'Who wins',
    group: 'teams',
    means:
      'Good wins when the Demon dies. Evil wins when just 2 players are alive (Travellers don’t count). A few characters add other ways: the Saint, the Mayor, the Vortox, the Evil Twin, the Klutz, the Mastermind.',
  },
  {
    id: 'townsfolk',
    word: 'Townsfolk',
    group: 'teams',
    means: 'Good characters with abilities that help good. Most players are Townsfolk.',
    forms: ['townsfolk'],
  },
  {
    id: 'outsider',
    word: 'Outsider',
    group: 'teams',
    means:
      'Good characters whose abilities get in good’s way (the Drunk, the Saint…). They’re also handy characters for evil to pretend to be.',
    forms: ['outsiders', 'outsider'],
  },
  {
    id: 'minion',
    word: 'Minion',
    group: 'teams',
    means:
      'The Demon’s evil helpers, with abilities that cause trouble for good. With 7 or more players, the Minions and the Demon learn who each other are on the first night.',
    forms: ['minions', 'minion'],
  },
  {
    id: 'demon',
    word: 'Demon',
    group: 'teams',
    means:
      'The evil player good is hunting. It usually kills at night. If the Demon dies, good wins, unless something keeps the game going (like the Scarlet Woman).',
    forms: ['demons', 'demon'],
  },
  {
    id: 'traveller',
    word: 'Traveller',
    group: 'teams',
    means:
      'For people who arrive late or leave early. They pick their own character, you pick their team, and they’re exiled rather than executed. Evil Travellers learn who the Demon is.',
    forms: ['travellers', 'traveller', 'travelers', 'traveler'],
  },
  {
    id: 'fabled',
    word: 'Fabled and Loric',
    group: 'teams',
    means:
      'Characters for you, not a player. You add them openly to change the rules a little: to suit your group (Fabled) or the game (Loric).',
  },
  {
    id: 'in-play',
    word: 'In play',
    group: 'teams',
    means:
      'A character is in play if someone has it, alive or dead. Characters on the script that nobody has are not in play: the Demon’s bluffs come from those.',
    forms: ['not in play', 'in play'],
  },

  // ---- Abilities ----
  {
    id: 'ability',
    word: 'Ability',
    group: 'abilities',
    means:
      'What a character does, as written on their token. Dead, drunk or poisoned players have no ability (unless it says "even if dead", like the Spy’s and the Recluse’s).',
  },
  {
    id: 'drunk',
    word: 'Drunk',
    group: 'abilities',
    means:
      'Their ability doesn’t work, but they don’t know it: you wake them as normal, and what they learn can be wrong (you choose). The Drunk, an Outsider, is drunk all game and thinks they’re a Townsfolk.',
    forms: ['drunk'],
    everywhere: true,
  },
  {
    id: 'poisoned',
    word: 'Poisoned',
    group: 'abilities',
    means:
      'Just like drunk: no ability, they don’t know it, and what they learn can be wrong. The only difference is where it comes from: poison usually comes from evil, like the Poisoner.',
    forms: ['poisoned', 'poisons', 'poison'],
    everywhere: true,
  },
  {
    id: 'sober',
    word: 'Sober and healthy',
    group: 'abilities',
    means:
      'Not drunk (sober) and not poisoned (healthy): their ability works, so what they learn is true (unless someone registers as something else, or the Vortox is in play). The app suggests the true answer.',
    forms: ['sober and healthy', 'sober', 'healthy'],
    everywhere: true,
  },
  {
    id: 'register',
    word: 'Register as',
    group: 'abilities',
    means:
      'Counting as something they’re not, to other abilities. It doesn’t change who they really are: a Recluse that registers as evil is still good, and wins with good. It’s your call each time, and the app asks.',
    example: 'The Recluse might register as evil to the Empath, who then counts them as evil.',
    forms: [
      'registers as',
      'register as',
      'registered as',
      'registering as',
      'registers',
      'register',
      'registered',
    ],
    everywhere: true,
  },
  {
    id: 'mad',
    word: 'Mad',
    group: 'abilities',
    means:
      'Trying to convince everyone that something is true, like being a certain character. If a player told to be mad isn’t really trying (or one told not to be is), they can be punished: the Cerenovus and the Mutant can get them executed. It’s your judgement.',
    forms: ['madness', '“mad”', '"mad"', 'mad'],
    everywhere: true,
  },
  {
    id: 'choose',
    word: 'Choose',
    group: 'abilities',
    means:
      'The player decides (at night, they pick on the phone). If an ability doesn’t say "choose", you decide.',
  },
  {
    id: 'might',
    word: 'Might',
    group: 'abilities',
    means: 'You decide whether it happens, each time it could.',
    example:
      '"You might register as evil" (the Recluse): sometimes they do, when it makes the game more interesting.',
    forms: ['might'],
  },
  {
    id: 'start-knowing',
    word: 'Start knowing',
    group: 'abilities',
    means:
      'They learn it on the first night (or as soon as they become that character, if that’s later).',
    forms: ['start knowing'],
  },
  {
    id: 'once',
    word: 'Once per game',
    group: 'abilities',
    means:
      'Used up as soon as they try it, even if it did nothing because they were drunk or poisoned. If they die without using it, it’s gone.',
    forms: ['once per game'],
  },
  {
    id: 'public',
    word: 'Publicly and privately',
    group: 'abilities',
    means:
      'Publicly is in front of everyone, so everyone knows it happened. Privately is a quiet word with you or with one other player.',
    forms: ['publicly', 'public', 'privately', 'private'],
  },
  {
    id: 'safe',
    word: 'Safe',
    group: 'abilities',
    means: 'The Demon’s kill doesn’t work on them. Other deaths, like an execution, still do.',
    forms: ['safe'],
  },
  {
    id: 'resurrected',
    word: 'Resurrected',
    group: 'abilities',
    means:
      'A dead player comes back to life with their ability, even a once-per-game one they’d already used. Say who’s alive again at dawn, not why.',
    forms: ['resurrected', 'regurgitated', 'resurrect'],
  },
  {
    id: 'setup',
    word: 'Setup [brackets]',
    group: 'abilities',
    means:
      'Words in [brackets] on a token, like the Baron’s [+2 Outsiders], change what goes in the bag. The app counts them for you.',
    pattern: /\[[^\]\n]+\]/,
  },
  {
    id: 'arbitrary',
    word: 'Arbitrary deaths',
    group: 'abilities',
    means:
      'You choose who dies tonight, if anyone (when the Pit-Hag has made a Demon). Use it to keep the game close.',
    forms: ['arbitrary'],
  },

  // ---- Your side of the game ----
  {
    id: 'grimoire',
    word: 'Grimoire',
    group: 'storyteller',
    means:
      'Your secret record of the game: who has which character, who’s alive, and reminder tokens. Players never see it (except the Spy).',
    forms: ['grimoire'],
  },
  {
    id: 'reminders',
    word: 'Reminder tokens',
    group: 'storyteller',
    means:
      'Small tokens you put by a player to remember an effect: Poisoned, Red herring, No ability… The app places them for you.',
  },
  {
    id: 'bluffs',
    word: 'Bluffs',
    group: 'storyteller',
    means:
      '3 good characters that aren’t in play, shown to the Demon on the first night (with 7 or more players), so evil has safe characters to pretend to be.',
    forms: ['bluffs'],
    everywhere: true,
  },
  {
    id: 'red-herring',
    word: 'Red herring',
    group: 'storyteller',
    means:
      'The Fortune Teller’s: a good player who registers as a Demon to them, all game. You choose it when you make the bag.',
    forms: ['red herring'],
    everywhere: true,
  },
  {
    id: 'starpass',
    word: 'Starpass',
    group: 'storyteller',
    means: 'What players call the Imp killing itself: a Minion becomes the new Imp.',
    forms: ['starpass'],
    everywhere: true,
  },
  {
    id: 'your-call',
    word: 'Your call',
    group: 'storyteller',
    means:
      'Where the rules leave it to you: who the Recluse registers as, what a drunk player learns, who dies instead of the Mayor. The app always asks, and never decides for you.',
    forms: ['your call'],
    everywhere: true,
  },
  {
    id: 'false-info',
    word: 'False info',
    group: 'storyteller',
    means:
      'Wrong information you give on purpose: allowed when someone is drunk or poisoned, when a player registers as something else, and with the Vortox. Never about the rules, or about what everyone saw.',
    forms: ['false information', 'false info'],
    everywhere: true,
  },
];

const BY_ID = new Map(TERMS.map((t) => [t.id, t]));

export function getTerm(id: string): Term {
  const term = BY_ID.get(id);
  if (!term) throw new Error(`Unknown term: ${id}`);
  return term;
}

/** Where a text comes from: a character's ability (or reminder), or the app's own message. */
export type TermScope = 'ability' | 'app';

/** A piece of text, and the term it is if it's one to dot. */
export interface TermPiece {
  text: string;
  termId?: string;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function matcher(scope: TermScope) {
  const terms = TERMS.filter((t) => scope === 'ability' || t.everywhere);
  const forms = new Map<string, string>();
  for (const term of terms)
    for (const form of term.forms ?? []) forms.set(form.toLowerCase(), term.id);
  const patterns = terms.flatMap((t) => (t.pattern ? [{ id: t.id, pattern: t.pattern }] : []));
  const alternatives = [
    ...patterns.map((p) => p.pattern.source),
    ...[...forms.keys()].sort((a, b) => b.length - a.length).map(escape),
  ];
  return {
    regex: new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternatives.join('|')})(?![\\p{L}\\p{N}])`, 'giu'),
    termFor: (text: string) =>
      forms.get(text.toLowerCase()) ??
      patterns.find((p) => new RegExp(`^(?:${p.pattern.source})$`, 'u').test(text))?.id,
  };
}

const MATCHERS = { ability: matcher('ability'), app: matcher('app') };

/**
 * Splits a text into pieces, marking the words to dot. Each term is dotted only the first time it
 * comes up (pass the same `used` across the pieces of one message to keep it that way).
 */
export function splitTerms(
  text: string,
  scope: TermScope,
  used: Set<string> = new Set(),
): TermPiece[] {
  const { regex, termFor } = MATCHERS[scope];
  const pieces: TermPiece[] = [];
  let at = 0;
  for (const match of text.matchAll(regex)) {
    const termId = termFor(match[0]);
    if (!termId || used.has(termId)) continue;
    used.add(termId);
    if (match.index > at) pieces.push({ text: text.slice(at, match.index) });
    pieces.push({ text: match[0], termId });
    at = match.index + match[0].length;
  }
  if (at < text.length) pieces.push({ text: text.slice(at) });
  return pieces;
}
