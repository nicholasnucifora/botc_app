/**
 * Advice for new Storytellers: running a good game, and making a good bag. In our own words,
 * drawn from the official rules, glossary and Storyteller advice
 * (https://wiki.bloodontheclocktower.com/Storyteller_Advice, …/Setup, the edition pages and each
 * character's page), and in line with docs/RULES_*.md.
 */

export interface AdviceSection {
  title: string;
  points: readonly string[];
}

/** The one thing to keep in mind, at the top of the guide. */
export const THE_GOAL =
  'Aim for a close game that comes down to the last day: 3 or 4 players alive, and one execution decides who wins. Most of your choices can nudge the game that way.';

export const RUNNING_A_GAME: readonly AdviceSection[] = [
  {
    title: 'Aim for a close final day',
    points: [
      'The most exciting games are still undecided at the end, when a right or wrong execution means winning or losing.',
      'With 3 alive, executing the Demon usually means good wins, and executing anyone else means evil wins. With 4 alive, executing someone who isn’t the Demon usually loses for good too, since the Demon kills again that night. Make those last choices hard ones.',
      'You can end a game early once there’s truly no way back, like when only evil players are left.',
    ],
  },
  {
    title: 'Help the team that’s behind, quietly',
    points: [
      'If good is way ahead, help evil: give drunk or poisoned players believable wrong info, let the Recluse register as evil, let the Spy register as good.',
      'If evil is way ahead, help good: give a drunk player the truth now and then, let the Spy register as the Spy, or when the Demon attacks the Mayor, have someone else die (even a Minion).',
      'Never hand a team the win yourself, like killing the Tinker to end it, or having the Demon die instead of the Mayor. Let the players earn it.',
      'Never break the rules to make things exciting: players work things out from the rules, and a win that comes from a broken rule doesn’t feel earned.',
    ],
  },
  {
    title: 'Drunk and poisoned: make wrong info believable',
    points: [
      'Wrong info works best when it fits a story: it agrees with something evil is claiming, or points at someone who already looks suspicious. Info that’s plainly impossible tells the player they’re drunk.',
      'Think about what the town will conclude. A drunk Empath told "1" next to two good players makes one of them look evil: is that the game you want?',
      'You don’t have to lie: true info is allowed too. The app suggests the truth for sober players, and some believable wrong answers (marked) for drunk or poisoned ones. You always choose.',
    ],
  },
  {
    title: 'Back up evil’s bluffs',
    points: [
      'Evil players need you to make their lies look true. If the Demon claims to be the Slayer and shoots, nothing happens, just like a real Slayer shooting someone who isn’t the Demon.',
      'When a Spy or Recluse could register as something, pick what fits the story: a Spy claiming to be the Fortune Teller can register as the Fortune Teller.',
    ],
  },
  {
    title: 'Running the night and day',
    points: [
      'Take your time at night: mistakes come from rushing.',
      'Don’t give anything away at night. Take about the same time over every step, and keep your face the same, whether the info is true or not: a long think before answering someone, or a look at the phone and a frown, are tells players notice.',
      'Keep the day moving: the timer is there for it. Everyone talks first, then nominations.',
      'The execution ends the day: there’s only one a day, so once someone is executed, there are no more nominations and it’s night. Other deaths by day (the Slayer’s shot, say) don’t end it.',
      'Answer questions in private. Answering in public can give away who someone is ("How many players can I choose?").',
      'Before an execution, ask the player how they’d like to die. Keep it light and fun.',
    ],
  },
  {
    title: 'When you make a mistake',
    points: [
      'It happens to every Storyteller. Play on.',
      'Tell everyone you made a mistake, but not what it was. Don’t make up for it by helping the other team: players will work out what happened.',
      'Forgot to wake someone? In the morning, quietly ask them for a private word (without saying why in front of everyone), and sort it out then. The app wakes everyone in order, so it should be rare, and Undo takes back your last step.',
    ],
  },
  {
    title: 'New players',
    points: [
      'Keep it simple: nobody needs every rule in their first game.',
      'Make sure they know it’s fine to die (the dead still talk, and vote once more), that they can say anything to anyone, lies included, and that their team needs them.',
      'Let players make their own choices, even odd ones. A Monk protecting a dead player might have a plan.',
      'Ask everyone not to talk about their characters before the first night, so the Demon gets its bluffs first.',
    ],
  },
];

export const MAKING_A_BAG: readonly AdviceSection[] = [
  {
    title: 'Where to start',
    points: [
      'Start with Trouble Brewing, and with 5 to 10 players. Bad Moon Rising and Sects & Violets come after, with 7 or more players: with fewer, some of their characters swing the game too much.',
      'Leave out Travellers and Fabled for your first game.',
      'The app works out how many Townsfolk, Outsiders, Minions and Demons you need, including characters that change it. "Random legal bag" gives you a start, with the Demon’s bluffs picked too; then swap characters in and out.',
    ],
  },
  {
    title: 'Give good something to work with',
    points: [
      'Good wins by working out who’s who, so they need ways to learn things: characters that get info, or (in Bad Moon Rising especially) that take risks to find out. With too little to go on, good is just guessing.',
      'Mix it up: characters that learn things, characters that protect, and characters that make things happen. Too much protection and nobody dies; too little info and good is lost.',
    ],
  },
  {
    title: 'Give evil something to work with',
    points: [
      'Each evil character needs something to work against. One that spoils info (by poisoning, making players drunk, or making info false) is only scary if there’s info worth spoiling.',
      'If every bit of good’s info is true, evil has only their lies. Something that can make good’s info wrong keeps evil in the game.',
      'Each Outsider makes good a bit weaker, and gives evil believable characters to claim. Characters that add Outsiders make a harder game for good.',
    ],
  },
  {
    title: 'The Demon’s bluffs',
    points: [
      '3 good characters not in play that evil can claim comfortably. Characters the town can’t easily check are easier to bluff; an Outsider makes a handy fallback.',
    ],
  },
  {
    title: 'Before you save it',
    points: [
      'Ask yourself: how could good win, and how could evil? If either side has no real way, swap something.',
      'Read up on what’s in the bag: "Tips for what’s in the bag" says what each one means for the game, and the guide has how to run each one. You only need to know the characters in play.',
    ],
  },
];

/** A bag to start from, and why it works. */
export interface ExampleBag {
  title: string;
  players: number;
  characterIds: readonly string[];
  /** The Townsfolk the Drunk thinks they are, if the Drunk is in it. */
  drunkBelieves?: string;
  why: string;
  /** What to keep in mind while running it. */
  watch: string;
  /** One of the official suggestions (Trouble Brewing's first games). */
  official?: boolean;
}

/** What each script is like, what to know when making a bag for it, and bags to start from. */
export interface ScriptAdvice {
  scriptId: string;
  /** How hard it is: Beginner, Intermediate… */
  level: string;
  about: string;
  points: readonly string[];
  examples: readonly ExampleBag[];
}

export const SCRIPT_ADVICE: readonly ScriptAdvice[] = [
  {
    scriptId: 'trouble-brewing',
    level: 'Beginner',
    about:
      'The place to start. A hunt for one Demon, the Imp, with plenty of information for good. Evil wins by lying well, helped by misinformation from the Poisoner, the Spy, the Drunk and the Recluse.',
    points: [
      'Good can trust most of their info most of the time, so misinformation is what keeps evil in it. A bag without the Poisoner, the Spy, the Drunk or the Recluse is a hard game for evil.',
      'Killing the Demon isn’t always the end: the Scarlet Woman can take over, and the Imp can kill itself to make a Minion the new Imp.',
      'The Soldier, the Monk and the Mayor make nights with no death, which give evil good cover stories.',
      'The Drunk thinks they’re a Townsfolk of your choice (one not in play). An info character makes the most interesting confusion, since you decide what they learn.',
      'The Fortune Teller’s red herring: a good player who’ll look like a Demon to them all game. One that can’t easily prove themself makes the most doubt.',
    ],
    examples: [
      {
        title: 'A first game',
        players: 8,
        characterIds: [
          'chef',
          'empath',
          'fortuneteller',
          'undertaker',
          'virgin',
          'drunk',
          'scarletwoman',
          'imp',
        ],
        drunkBelieves: 'investigator',
        why: 'Lots of info gets everyone talking straight away, and it’s forgiving for evil players still learning to bluff.',
        watch:
          'Give the Drunk (who thinks they’re the Investigator) wrong info. They’re not a Townsfolk, so they can’t set off the Virgin.',
        official: true,
      },
      {
        title: 'A quieter game',
        players: 8,
        characterIds: [
          'empath',
          'fortuneteller',
          'ravenkeeper',
          'slayer',
          'mayor',
          'saint',
          'poisoner',
          'imp',
        ],
        why: 'Players slowly work out whether the Saint, the Slayer and the Mayor are who they say. The Poisoner has strong info to spoil. It can end quickly if the Slayer is sharp, or the Saint isn’t.',
        watch:
          'If the Demon attacks the Mayor, you can have someone else die instead: the Ravenkeeper makes a good choice.',
        official: true,
      },
      {
        title: 'Deeper logic',
        players: 8,
        characterIds: [
          'washerwoman',
          'fortuneteller',
          'undertaker',
          'slayer',
          'virgin',
          'recluse',
          'spy',
          'imp',
        ],
        why: 'The Recluse and the Spy make good’s info unreliable in both directions. Harder for the players, and rewarding when they untangle it.',
        watch:
          'The Recluse can register as the Demon to the Fortune Teller, the Undertaker and the Slayer; the Spy as a Townsfolk to the Virgin, the Undertaker and the Washerwoman.',
        official: true,
      },
      {
        title: 'A big group',
        players: 12,
        characterIds: [
          'washerwoman',
          'librarian',
          'investigator',
          'empath',
          'fortuneteller',
          'monk',
          'slayer',
          'butler',
          'drunk',
          'poisoner',
          'scarletwoman',
          'imp',
        ],
        drunkBelieves: 'undertaker',
        why: 'Plenty of first-night info for a big table to argue over, the Poisoner and the Drunk to spoil some of it, and the Scarlet Woman as a back-up Demon.',
        watch:
          'The Librarian can learn about the Drunk. Give the Drunk (who thinks they’re the Undertaker) wrong characters after executions.',
      },
    ],
  },
  {
    scriptId: 'bad-moon-rising',
    level: 'Intermediate',
    about:
      'A game of deaths. Demons kill more (some several a night), Minions kill too, and lots of good characters stop deaths or bring players back. Good learns little by sitting still: they have to take risks, and work out who died each night and why.',
    points: [
      'The Demon you pick changes everything: the Zombuul only kills after a day nobody died, the Pukka poisons and kills a night later, the Shabaloth kills 2 a night, and the Po can skip a night and then kill 3.',
      'Balance killing against protection. Count who can kill (the Demon, the Assassin, the Godfather, the Gossip, the Gambler, the Tinker, the Moonchild) against who stops deaths (the Tea Lady, the Innkeeper, the Sailor, the Fool, the Pacifist, the Devil’s Advocate) or stops the Demon (the Exorcist, the Courtier).',
      'With the Mastermind, executing the Demon isn’t the end: there’s one more day.',
      'Best with 7 or more players: with fewer, characters like the Shabaloth or the Goon can swing it.',
    ],
    examples: [
      {
        title: 'A first Bad Moon Rising',
        players: 8,
        characterIds: [
          'grandmother',
          'chambermaid',
          'exorcist',
          'innkeeper',
          'fool',
          'moonchild',
          'devilsadvocate',
          'pukka',
        ],
        why: 'The Pukka kills slowly (a night late), so deaths come one at a time and new players can keep up. The Grandmother and the Chambermaid give solid info, the Exorcist can track down the Demon, and the Innkeeper and the Fool keep people alive. The Devil’s Advocate can save the Demon from one execution.',
        watch:
          'The Pukka’s target is poisoned for a day before dying: give them wrong info. When the Moonchild dies, remind them to choose someone.',
      },
      {
        title: 'A Zombuul and a Godfather',
        players: 9,
        characterIds: [
          'grandmother',
          'sailor',
          'chambermaid',
          'exorcist',
          'gambler',
          'pacifist',
          'moonchild',
          'godfather',
          'zombuul',
        ],
        why: 'The Zombuul only kills after a day with no deaths, so every execution changes what happens that night, and its first death is fake. The Godfather kills after an Outsider dies by day, so the Moonchild’s death matters twice.',
        watch:
          'The Godfather took 1 Outsider out (9 players normally have 2). Announce the Zombuul as dead the first time it dies: it keeps killing.',
      },
      {
        title: 'Lots of deaths',
        players: 11,
        characterIds: [
          'chambermaid',
          'courtier',
          'professor',
          'tealady',
          'sailor',
          'gossip',
          'gambler',
          'lunatic',
          'assassin',
          'mastermind',
          'shabaloth',
        ],
        why: 'The Shabaloth kills 2 a night and the Assassin can kill anyone, against a town with ways to survive (the Tea Lady, the Sailor, the Professor) and to hit back (the Courtier can make the Demon drunk for 3 days). The Gossip and the Gambler add risky deaths, and the Lunatic gives evil a fake Demon to hide behind.',
        watch:
          'Run the Lunatic’s "kills" as if they were real (nothing happens), then show the Shabaloth who they chose. If the Shabaloth is executed, the Mastermind gives evil one more day.',
      },
    ],
  },
  {
    scriptId: 'sects-and-violets',
    level: 'Intermediate, and the wildest',
    about:
      'Good gets strong info every night, but evil can make it wrong, poison it, and change who’s who: players change characters, and even teams. Madness has players pretending. Best once your group knows the game.',
    points: [
      'Each Demon spoils the info differently: the Vortox makes every Townsfolk’s info false, the No Dashii poisons its Townsfolk neighbours, the Vigormortis poisons when it kills a Minion, and the Fang Gu jumps into an Outsider. Good wins by working out which one it is.',
      'With the Vortox, every day needs an execution, or evil wins at dusk.',
      'Outsiders here hurt good when they die (the Sweetheart, the Barber, the Klutz), so they often hide what they are, and the Mutant mustn’t say it at all.',
      'Characters change: the Pit-Hag, the Snake Charmer, the Barber and the Fang Gu can each leave players as something new. The app tells them, and keeps track.',
      'Best with 7 or more players: with fewer, characters like the Fang Gu or the Evil Twin can swing it.',
    ],
    examples: [
      {
        title: 'A first Sects & Violets',
        players: 8,
        characterIds: [
          'clockmaker',
          'dreamer',
          'flowergirl',
          'oracle',
          'seamstress',
          'sweetheart',
          'witch',
          'nodashii',
        ],
        why: 'Simple info characters and a simple Minion, so everyone can focus on the script’s big idea: the No Dashii poisons its 2 nearest Townsfolk, so wrong info points to where it sits.',
        watch:
          'Give the No Dashii’s Townsfolk neighbours wrong info. Record votes on the Day screen and the app works out the Flowergirl’s answer.',
      },
      {
        title: 'Madness and changes',
        players: 10,
        characterIds: [
          'snakecharmer',
          'mathematician',
          'towncrier',
          'savant',
          'juggler',
          'sage',
          'mutant',
          'cerenovus',
          'pithag',
          'fanggu',
        ],
        why: 'Characters change hands (the Fang Gu’s jump, the Snake Charmer’s swap, the Pit-Hag), and madness (the Cerenovus, the Mutant) has players pretending. The Mathematician, the Town Crier and the Sage give good ways to keep track.',
        watch:
          'The Fang Gu adds an Outsider (10 players normally have none). If the Pit-Hag makes a Demon, you choose who dies that night. Tell anyone whose character changes straight away (the app adds the step).',
      },
      {
        title: 'The Vortox',
        players: 9,
        characterIds: [
          'clockmaker',
          'dreamer',
          'seamstress',
          'flowergirl',
          'sage',
          'sweetheart',
          'klutz',
          'witch',
          'vortox',
        ],
        why: 'Every Townsfolk’s info is false while the Vortox lives, and a day with no execution loses the game for good. Good has to notice their info doesn’t add up, then turn it around. For a group that knows the script.',
        watch:
          'Every info character gets wrong answers (the app won’t offer the truth). The Klutz and the Sweetheart punish careless executions, so good can’t just execute anyone.',
      },
    ],
  },
];
