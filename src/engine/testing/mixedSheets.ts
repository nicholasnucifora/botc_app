import { customScriptSchema } from '../../data/scripts/custom';

// Regression fixtures only. Deliberately stressful combinations, not recommendations for play.
const lists = [
  [
    'Night Shift',
    'washerwoman librarian investigator empath chef oracle mathematician chambermaid clockmaker dreamer sage fortuneteller undertaker',
    'recluse drunk lunatic goon',
    'poisoner spy cerenovus pithag',
    'vortox pukka nodashii imp',
  ],
  [
    'Changing Hands',
    'snakecharmer philosopher empath slayer sage grandmother professor gambler virgin exorcist monk clockmaker innkeeper',
    'barber recluse drunk goon',
    'pithag scarletwoman eviltwin poisoner',
    'fanggu imp zombuul vigormortis',
  ],
  [
    'Stay of Execution',
    'pacifist fool sailor minstrel mayor virgin soldier tealady monk innkeeper philosopher towncrier flowergirl',
    'saint moonchild klutz mutant',
    'mastermind devilsadvocate witch scarletwoman',
    'zombuul vigormortis vortox po',
  ],
  [
    'Head Count',
    'mathematician seamstress dreamer chambermaid chef empath fortuneteller ravenkeeper exorcist artist monk gossip clockmaker',
    'drunk goon lunatic recluse saint sweetheart',
    'godfather baron poisoner spy',
    'vigormortis fanggu imp pukka',
  ],
  [
    'Second Chances',
    'professor grandmother sage ravenkeeper undertaker fool empath sailor slayer gambler chambermaid exorcist philosopher',
    'sweetheart barber klutz moonchild',
    'assassin mastermind scarletwoman pithag',
    'shabaloth zombuul imp vigormortis',
  ],
  [
    'After Midnight',
    'juggler artist savant snakecharmer empath towncrier flowergirl mathematician gambler gossip courtier fortuneteller slayer',
    'butler mutant tinker goon',
    'witch cerenovus godfather spy',
    'vortox pukka po fanggu',
  ],
  [
    'Borrowed Time',
    'innkeeper sailor soldier monk tealady mayor professor exorcist pacifist philosopher oracle dreamer empath',
    'drunk lunatic barber tinker',
    'pithag assassin mastermind poisoner',
    'zombuul shabaloth nodashii vigormortis',
  ],
  [
    'The Last Vote',
    'flowergirl towncrier slayer mayor virgin juggler sage fool minstrel pacifist undertaker clockmaker gambler',
    'butler saint moonchild klutz',
    'witch eviltwin cerenovus devilsadvocate',
    'imp vortox fanggu zombuul',
  ],
  [
    'One Witness',
    'washerwoman dreamer sailor empath philosopher tealady',
    'recluse drunk',
    'spy pithag',
    'imp',
  ],
  [
    'No Outsiders',
    'investigator soldier monk slayer dreamer chambermaid chef empath clockmaker',
    '',
    'witch scarletwoman assassin',
    'imp vigormortis',
  ],
  ['Thin Ice', 'empath gambler sage', 'drunk saint', 'poisoner', 'imp'],
  [
    'A Narrow Escape',
    'professor sage innkeeper sailor slayer clockmaker',
    'recluse saint goon',
    'baron godfather',
    'vigormortis fanggu',
  ],
  [
    'False Dawn',
    'librarian empath investigator sage courtier clockmaker',
    'drunk recluse',
    'pithag spy',
    'vortox pukka',
  ],
  [
    'Hard Choices',
    'virgin chef undertaker sage grandmother artist sailor',
    'drunk goon',
    'godfather poisoner',
    'fanggu zombuul',
  ],
] as const;
export const mixedSheets = lists.map(([name, ...groups], i) =>
  customScriptSchema.parse({
    id: 'custom-' + (i + 1).toString(16).padStart(32, '0'),
    name,
    characterIds: groups.filter(Boolean).join(' ').split(' '),
  }),
);
