/**
 * The words a new Storyteller meets that aren't obvious, explained in our own words (checked
 * against the official glossary: https://wiki.bloodontheclocktower.com/Glossary). The guide lists
 * them, and its search finds them.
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
}

export const TERMS: readonly Term[] = [
  // ---- Night and day ----
  {
    id: 'first-night',
    word: 'First night',
    group: 'time',
    means:
      'The night the game starts with. Some characters only act on it, others never do. With 7 or more players, the Minions and the Demon learn who each other are, and the Demon gets 3 bluffs.',
  },
  {
    id: 'dusk',
    word: 'Dusk',
    group: 'time',
    means:
      'The moment a day ends (after the execution, or once nominations are over without one) and everyone closes their eyes for the night. Anything that lasts "until dusk" ends right then.',
    example:
      'The Sailor makes someone drunk at night "until dusk": they’re drunk for the rest of that night and all of the next day, until everyone closes their eyes again.',
  },
  {
    id: 'dawn',
    word: 'Dawn',
    group: 'time',
    means:
      'The end of the night, just before everyone opens their eyes. You say who died in the night, but not how.',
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
  },
  {
    id: 'vote',
    word: 'Vote',
    group: 'life',
    means:
      'Raising a hand for a nomination. A dead player usually has one vote left. During nominations, double-tap a dead player to spend or restore that vote. If you count hands in the app, it tracks dead votes for you.',
  },
  {
    id: 'block',
    word: 'On the block',
    group: 'life',
    means:
      'A nominee needs at least half the living players, rounded up, and more votes than anyone else. Living Travellers count towards that minimum. A dead vote adds to the tally without raising the minimum. A tie leaves nobody on the block.',
  },
  {
    id: 'execution',
    word: 'Execution',
    group: 'life',
    means:
      'The town’s vote to kill someone. There’s at most one a day (there may be none), and it ends the day: once someone is executed there are no more nominations, and night falls. Executed players usually die, but someone protected can be executed and live.',
    example:
      'The Virgin’s nominator is executed on the spot, and that’s the end of the day. (The Butcher, a Traveller, can nominate again after the day’s execution.)',
  },
  {
    id: 'dying',
    word: 'Dying vs being executed',
    group: 'life',
    means:
      'Dying is any death: an execution, the Demon’s kill, the Slayer’s shot. Only an execution ends the day: someone the Slayer shoots dies, and the day carries on. An ability that says "if you die" counts every death; "dies by execution" or "if executed" counts only execution.',
    example:
      'The Saint only loses the game for good if executed. A Saint the Demon kills at night is just dead.',
  },
  {
    id: 'exile',
    word: 'Exile',
    group: 'life',
    means:
      'A Traveller can be exiled with support from at least half of everyone in the game, living and dead. Supporting exile costs no vote token. If the Traveller dies, they get one dead vote and stop counting towards the minimum for execution. Exile leaves the day’s execution available.',
  },
  {
    id: 'neighbours',
    word: 'Neighbours',
    group: 'life',
    means:
      'The players sitting either side. "Alive neighbours" skips over dead players to the nearest living one each way.',
  },

  // ---- Teams and characters ----
  {
    id: 'alignment',
    word: 'Alignment',
    group: 'teams',
    means:
      'Which team a player is on: good or evil. Townsfolk and Outsiders start good, Minions and Demons evil. Some abilities change a player’s team without changing their character, or the other way round. Everyone knows their own alignment.',
  },
  {
    id: 'winning',
    word: 'Who wins',
    group: 'teams',
    means:
      'Normally good wins when the Demon dies. For evil’s two-player win, count living non-Travellers, including the Demon. A Traveller’s team makes no difference. Some characters change how a game ends.',
    example:
      'The Demon, two Townsfolk and four Travellers are alive. That’s final three, even though seven people are alive. If one Townsfolk dies and the Demon lives, evil wins. If a Traveller dies instead, all three still count.',
  },
  {
    id: 'townsfolk',
    word: 'Townsfolk',
    group: 'teams',
    means: 'Good characters with abilities that help good. Most players are Townsfolk.',
  },
  {
    id: 'outsider',
    word: 'Outsider',
    group: 'teams',
    means:
      'Good characters whose abilities get in good’s way (the Drunk, the Saint…). They’re also handy characters for evil to pretend to be.',
  },
  {
    id: 'minion',
    word: 'Minion',
    group: 'teams',
    means: 'The Demon’s evil helpers, with abilities that cause trouble for good.',
  },
  {
    id: 'demon',
    word: 'Demon',
    group: 'teams',
    means:
      'The evil player good is hunting. It usually kills at night. If the Demon dies, good wins, unless something keeps the game going (like the Scarlet Woman).',
  },
  {
    id: 'traveller',
    word: 'Traveller',
    group: 'teams',
    means:
      'Travellers can usually nominate and vote. Count them for execution votes while alive. Leave them out of the final two, even if they’re good. The same applies to players returning through Hindu. Announce their character and keep their team private. Evil Travellers learn who the Demon is.',
    example:
      'Someone has to go after an hour? Make them a Traveller when you choose the characters: "Add a Traveller" asks who it’s for.',
  },
  {
    id: 'fabled',
    word: 'Fabled and Loric',
    group: 'teams',
    means:
      'The Storyteller announces these rules to everyone. Choose all Loric and most Fabled before play. During the game, open Fabled & Loric in the private grimoire to add the Fiddler, Doomsayer, Hell’s Librarian or Ferryman when available.',
  },
  {
    id: 'in-play',
    word: 'In play',
    group: 'teams',
    means:
      'A character is in play if someone has it, alive or dead. Characters on the script that nobody has are not in play: the Demon’s bluffs come from those.',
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
  },
  {
    id: 'poisoned',
    word: 'Poisoned',
    group: 'abilities',
    means:
      'Just like drunk: no ability, they don’t know it, and what they learn can be wrong. The only difference is where it comes from: poison usually comes from evil, like the Poisoner.',
  },
  {
    id: 'sober',
    word: 'Sober and healthy',
    group: 'abilities',
    means:
      'Not drunk (sober) and not poisoned (healthy): their ability works, so what they learn is true (unless someone registers as something else, or the Vortox is in play). The app suggests the true answer.',
  },
  {
    id: 'register',
    word: 'Register as',
    group: 'abilities',
    means:
      'Counting as something they’re not, to other abilities. It doesn’t change who they really are: a Recluse that registers as evil is still good, and wins with good. It’s your call each time, and the app asks.',
    example: 'The Recluse might register as evil to the Empath, who then counts them as evil.',
  },
  {
    id: 'mad',
    word: 'Mad (madness)',
    group: 'abilities',
    means:
      'Trying to convince everyone that something is true, like being a certain character. If a player told to be mad isn’t really trying (or one told not to be is), they can be punished: the Cerenovus and the Mutant can get them executed. It’s your judgement.',
  },
  {
    id: 'might',
    word: 'Might',
    group: 'abilities',
    means: 'In an ability, "might" means you decide whether it happens, each time it could.',
    example:
      '"You might register as evil" (the Recluse): sometimes they do, when it makes the game more interesting.',
  },
  {
    id: 'once',
    word: 'Once per game',
    group: 'abilities',
    means:
      'Used up as soon as they try it, even if it did nothing because they were drunk or poisoned. If they die without using it, it’s gone.',
  },
  {
    id: 'safe',
    word: 'Safe',
    group: 'abilities',
    means: 'The Demon’s kill doesn’t work on them. Other deaths, like an execution, still do.',
  },
  {
    id: 'resurrected',
    word: 'Resurrected',
    group: 'abilities',
    means:
      'A dead player comes back to life with their ability, even a once-per-game one they’d already used. Say who’s alive again at dawn, not why.',
  },
  {
    id: 'setup',
    word: 'Setup [brackets]',
    group: 'abilities',
    means:
      'Words in [brackets] on a token, like the Baron’s [+2 Outsiders], change what goes in the bag. The app counts them for you.',
  },
  {
    id: 'arbitrary',
    word: 'Arbitrary deaths',
    group: 'abilities',
    means:
      'You choose who dies tonight, if anyone (when the Pit-Hag has made a Demon). Use it to keep the game close.',
  },

  // ---- Your side of the game ----
  {
    id: 'grimoire',
    word: 'Grimoire',
    group: 'storyteller',
    means:
      'Your secret record of the game: who has which character, who’s alive, and reminder tokens. Players never see it (except the Spy).',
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
  },
  {
    id: 'red-herring',
    word: 'Red herring',
    group: 'storyteller',
    means:
      'The Fortune Teller’s: a good player who registers as a Demon to them, all game. You choose it when you make the bag.',
  },
  {
    id: 'starpass',
    word: 'Starpass',
    group: 'storyteller',
    means: 'What players call the Imp killing itself: a Minion becomes the new Imp.',
  },
  {
    id: 'your-call',
    word: 'Your call',
    group: 'storyteller',
    means:
      'Where the rules leave it to you: who the Recluse registers as, what a drunk player learns, who dies instead of the Mayor. The app always asks, and never decides for you.',
  },
  {
    id: 'false-info',
    word: 'False info',
    group: 'storyteller',
    means:
      'Wrong information you give on purpose: allowed when someone is drunk or poisoned, when a player registers as something else, and with the Vortox. Never about the rules, or about what everyone saw.',
  },
];
