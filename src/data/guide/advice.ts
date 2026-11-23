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
      'At night, act the same whether a player is real or bluffing: the same pause, the same hand movements.',
    ],
  },
  {
    title: 'Running the night and day',
    points: [
      'Take your time at night: mistakes come from rushing.',
      'Keep the day moving: the timer is there for it. Everyone talks first, then nominations.',
      'Answer questions in private. Answering in public can give away who someone is ("How many players can I choose?").',
      'Before an execution, ask the player how they’d like to die. Keep it light and fun.',
    ],
  },
  {
    title: 'When you make a mistake',
    points: [
      'It happens to every Storyteller. Play on.',
      'Tell everyone you made a mistake, but not what it was. Don’t make up for it by helping the other team: players will work out what happened.',
      'Forgot to wake someone? Take them aside in the morning and sort it out then. And in the app, Undo takes back your last step.',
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
      'The app works out how many Townsfolk, Outsiders, Minions and Demons you need, including characters that change it (the Baron, the Godfather…). "Random legal bag" gives you a start; then swap characters in and out.',
    ],
  },
  {
    title: 'Give good something to work with',
    points: [
      'Good wins by working out who’s who, so they need characters that learn things (like the Empath or the Fortune Teller). With too little to go on, good is just guessing.',
      'Mix it up: characters that learn things, characters that protect, and characters that make things happen (a Slayer’s shot, the Virgin). Too much protection and nobody dies; too little info and good is lost.',
    ],
  },
  {
    title: 'Give evil something to work with',
    points: [
      'Each Minion needs something to work against. The Poisoner is only scary if there’s info worth poisoning; the Spy’s disguise matters most against characters that check who’s good or evil.',
      'If every bit of good’s info is true, evil has only their lies. A little misinformation (the Poisoner, the Spy, the Drunk, the Recluse) keeps evil in the game.',
      'Each Outsider makes good a bit weaker, and gives evil believable characters to claim. More Outsiders (the Baron, the Fang Gu) makes a harder game for good.',
    ],
  },
  {
    title: 'Bluffs, the Drunk and the red herring',
    points: [
      'Bluffs: 3 good characters not in play that evil can claim comfortably. Characters the town can’t easily check are easier to bluff; an Outsider makes a handy fallback.',
      'The Drunk thinks they’re a Townsfolk of your choice. An info character makes the most interesting confusion, since you decide what they learn.',
      'The Fortune Teller’s red herring: a good character who’ll look like a Demon to them all game. One that can’t easily prove itself makes the most doubt.',
    ],
  },
  {
    title: 'Before you save it',
    points: [
      'Ask yourself: how could good win, and how could evil? If either side has no real way, swap something.',
      'Read the abilities of what’s in the bag (Show abilities). You only need to know the characters in play, and the tips below say what each one means for the game.',
    ],
  },
];

/** What each script is like, and what to know when making a bag for it. */
export interface ScriptAdvice {
  scriptId: string;
  /** How hard it is: Beginner, Intermediate… */
  level: string;
  about: string;
  points: readonly string[];
  /** A bag for a first game, from the official advice. */
  firstBag?: { characterIds: readonly string[]; drunkBelieves?: string; why: string };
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
    ],
    firstBag: {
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
      why: 'For 8 players: lots of info gets everyone talking straight away, and it’s forgiving for evil players still learning to bluff. Remember to give the Drunk (who thinks they’re the Investigator) wrong info.',
    },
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
  },
];

/** One tip per character on the three scripts: what it means for the game, and for your bag. */
export const CHARACTER_TIPS: Readonly<Record<string, string>> = {
  // ---- Trouble Brewing ----
  washerwoman:
    'Night 1: learns that 1 of 2 players is a certain Townsfolk. Easy to run; a Spy can show up as a Townsfolk to her.',
  librarian:
    'Night 1: learns that 1 of 2 players is a certain Outsider (or that there are none). Spots the Drunk; a Spy can show up as an Outsider.',
  investigator:
    'Night 1: learns that 1 of 2 players is a certain Minion. A Recluse can show up as a Minion to them.',
  chef: 'Night 1: how many pairs of evil players sit next to each other. The Spy and the Recluse can change the count.',
  empath:
    'Each night: how many of their alive neighbours are evil. Strong info, so the Poisoner’s favourite target.',
  fortuneteller:
    'Each night: picks 2 players and learns if either is a Demon. Comes with a red herring, a good player who looks like a Demon to them.',
  undertaker:
    'Each night after an execution: learns the executed player’s character. Needs executions; the Spy and the Recluse can show up as something else.',
  monk: 'Each night after the first: protects a player from the Demon. Nights with no death set the town guessing.',
  ravenkeeper:
    'If they die at night, they learn one player’s character. Gives the Demon a reason not to kill them, so it’s often kept quiet.',
  virgin:
    'The first time a Townsfolk nominates them, that player is executed on the spot, proving both good. The Drunk doesn’t count as a Townsfolk; the Spy might.',
  slayer:
    'Once a game, shoots a player in public: the Demon dies. A Recluse might die to it too (your call).',
  soldier:
    'The Demon can’t kill them. A popular claim for evil, and a reason for a night with no death.',
  mayor:
    'With 3 alive and no execution, good wins. If the Demon attacks them, you may have someone else die instead: a handy way to balance the game.',
  butler:
    'Picks a Master each night and may only vote when the Master does. Simple to run, and an easy claim for evil.',
  drunk:
    'Thinks they’re a Townsfolk (you pick which, from those not in play) and learns whatever you like. An info character makes for the most interesting doubt.',
  recluse:
    'Might register as evil, a Minion or the Demon to good’s abilities (and the Slayer). Use it now and then to sow doubt, not every time.',
  saint: 'If executed, good loses. Raises the stakes of every execution.',
  poisoner:
    'Poisons a player each night (until dusk tomorrow), so their info can be wrong. Only scary with info characters to poison: pair it with them.',
  spy: 'Sees the grimoire every night and might register as good. Strongest against characters that check who’s good or evil, or who’s who.',
  scarletwoman:
    'Becomes the Demon if the Demon dies while 5 or more are alive, so an early Slayer shot or execution won’t end the game.',
  baron:
    'Adds 2 Outsiders instead of 2 Townsfolk: less info for good. Hard on good with few players.',
  imp: 'Kills each night after the first. Can kill itself to make a Minion the new Imp (a starpass).',

  // ---- Bad Moon Rising ----
  grandmother:
    'Night 1: learns a good player and their character. If the Demon kills that player, she dies too.',
  sailor:
    'Each night picks a player: one of them is drunk until dusk (your call). Can’t die while sober: the Demon can only kill them on a night they’re drunk.',
  chambermaid:
    'Each night: picks 2 players and learns how many woke tonight for their own ability.',
  exorcist:
    'Each night after the first: if they pick the Demon, the Demon learns who they are and doesn’t wake tonight.',
  innkeeper:
    'Each night after the first: 2 players can’t die tonight, but 1 of them is drunk until dusk.',
  gambler:
    'Each night after the first: guesses a player’s character, and dies if wrong. Deaths that aren’t the Demon’s keep everyone guessing.',
  gossip:
    'May make a public statement each day: if it’s true, someone dies tonight. You judge whether it’s true, and who dies.',
  courtier:
    'Once a game: names a character, who’s drunk for 3 nights and 3 days. A big threat to the Demon.',
  professor: 'Once a game, at night: brings a dead Townsfolk back to life.',
  minstrel:
    'If a Minion is executed and dies, everyone else is drunk until dusk tomorrow, the Demon too: no kill that night, but no reliable info either.',
  tealady:
    'While both her alive neighbours are good, they can’t die. Makes 2 players hard to kill; the Demon has to work round her.',
  pacifist:
    'Executed good players might not die (your call): a way to help good when they’re behind.',
  fool: 'The first time they die, they don’t. A safe claim, and the Demon may waste a kill.',
  goon: 'The first player each night to choose them is drunk until dusk, and the Goon joins that player’s team. Can switch sides.',
  lunatic:
    'Thinks they’re the Demon: you fake their kills (nothing happens), and the real Demon learns who they are and whom they picked.',
  tinker: 'Might die at any time (your call): a death you can use to keep the game tense.',
  moonchild:
    'When they learn they died, they pick a living player in public: if that player is good, they die tonight.',
  godfather:
    'Night 1: learns which Outsiders are in play. If an Outsider died today, kills a player tonight. Adds or removes 1 Outsider (your choice).',
  devilsadvocate:
    'Each night picks a living player who won’t die if executed tomorrow. Can save the Demon from an execution.',
  assassin:
    'Once a game, kills a player at night, whatever protects them. Strong against a town full of protection.',
  mastermind:
    'If the Demon is executed, play 1 more day: whoever is executed then, their team loses (and if nobody is, good wins).',
  zombuul:
    'Only kills after a day when nobody died. The first time it dies, it lives on but seems dead.',
  pukka: 'Each night poisons a player, who dies the night after. Slow kills, and poisoned info.',
  shabaloth:
    'Kills 2 players each night after the first, and one it chose last night might come back to life (your call). Lots of deaths.',
  po: 'May kill nobody, then kills 3 the next night. A quiet night doesn’t mean it’s safe.',

  // ---- Sects & Violets ----
  clockmaker:
    'Night 1: how many steps from the Demon to its nearest Minion. Simple info that’s hard to fake well.',
  dreamer:
    'Each night: picks a player and is shown 2 characters, 1 good and 1 evil, one of them theirs. Strong, so a target.',
  snakecharmer:
    'Each night picks a player: if it’s the Demon, they swap characters and teams, and the old Demon is poisoned. A good player can become the Demon.',
  mathematician:
    'Each night: how many players’ abilities went wrong since dawn because of another character. Tells good how much misinformation is about; the app helps you count.',
  flowergirl:
    'Each night after the first: whether a Demon voted today. Record the votes on the Day screen and the app works it out.',
  towncrier:
    'Each night after the first: whether a Minion nominated today. Record nominations on the Day screen and the app works it out.',
  oracle:
    'Each night after the first: how many dead players are evil. Gets stronger as the game goes on.',
  savant:
    'May visit you each day: you tell them 2 things, 1 true and 1 false. Takes some thought; the Day screen’s Savant tool suggests some.',
  seamstress: 'Once a game: learns whether 2 players are on the same team.',
  philosopher:
    'Once a game: picks a good character and gains its ability. If someone has that character, they’re drunk.',
  artist:
    'Once a game: asks you any yes/no question in private. Answer truthfully (or "I don’t know"), unless they’re drunk or poisoned, or the Vortox is in play.',
  juggler:
    'On their first day, guesses up to 5 players’ characters in public; that night, learns how many were right.',
  sage: 'If the Demon kills them, they learn it’s one of 2 players.',
  mutant:
    'Mustn’t claim to be an Outsider: if they do, you may execute them. Evil loves to make the Mutant slip.',
  sweetheart: 'When they die, someone is drunk for the rest of the game (you choose who).',
  barber:
    'If they die, the Demon may swap 2 players’ characters that night. Chaos for good, so the Demon may want them dead.',
  klutz:
    'When they learn they died, they must pick a living player in public: if that player is evil, good loses.',
  eviltwin:
    'Learns a good player, who learns them back. If that good twin is executed, evil wins; while both live, good can’t win.',
  witch:
    'Each night curses a player: if they nominate tomorrow, they die. Stops working once only 3 are alive.',
  cerenovus:
    'Each night tells a player to be "mad" that they’re a good character tomorrow, or risk execution (your judgement). Muddies good’s claims.',
  pithag:
    'Each night after the first: turns a player into a character that’s not in play. If it makes a Demon, you choose who dies that night.',
  fanggu:
    'Kills each night after the first. The first Outsider it kills becomes the Fang Gu instead, and the old one dies. Adds 1 Outsider.',
  vigormortis:
    'Kills each night after the first. Minions it kills keep their ability and poison a Townsfolk neighbour. Removes 1 Outsider.',
  nodashii:
    'Kills each night after the first. Its nearest Townsfolk on each side are poisoned, so wrong info points to where it sits.',
  vortox:
    'Kills each night after the first. Every Townsfolk’s info is false, and if nobody is executed in a day, evil wins. Plan wrong answers for every info character.',
};
