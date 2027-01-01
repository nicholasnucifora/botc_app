import { shuffle } from '../setup/randomDeal';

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
