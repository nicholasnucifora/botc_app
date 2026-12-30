import { getCharacter } from '../data/characters';
import { BAD_MOON_RISING, TROUBLE_BREWING, type Script } from '../data/scripts';
import { mixedSheets } from '../engine/testing/mixedSheets';
import {
  bagHasBluffs,
  bluffChoices,
  fortuneTellerIn,
  redHerringChoices,
  NO_EXTRAS,
  type NightOneExtras,
  type PreparedBagContents,
} from '../engine/setup/preparedBags';
import { players, type Situations } from './sample';

export type Details = Omit<PreparedBagContents, 'characterIds' | 'playerCount'> & {
  travellers?: string[];
};
export const emptyDetails: Details = {
  ...NO_EXTRAS,
  drunkBelieves: null,
  storytellerCharacters: [],
};
export interface SampleBag {
  script: Script;
  count: number;
  bag: string[];
  pins: string[];
  details: Details;
  picked: NightOneExtras;
}
export interface Saved extends SampleBag {
  maker: string;
  inUse?: boolean;
}
export function contents({
  bag,
  count,
  details,
}: Pick<SampleBag, 'bag' | 'count' | 'details'>): PreparedBagContents {
  const base = { ...details };
  delete base.travellers;
  return { ...base, characterIds: bag, playerCount: count };
}
export function cleanDetails(
  script: Script,
  count: number,
  bag: string[],
  details: Details,
): Details {
  const extra = details.storytellerCharacters;
  const clean = { ...details };
  if (!extra.includes('stormcatcher')) delete clean.stormCatcher;
  if (clean.outsiderChoices)
    clean.outsiderChoices = Object.fromEntries(
      Object.entries(clean.outsiderChoices).filter(
        ([key]) => extra.includes(key) || bag.includes(key),
      ),
    );
  const choices = bluffChoices(script, bag, extra);
  const drunkBelieves =
    bag.includes('drunk') && details.drunkBelieves && choices.includes(details.drunkBelieves)
      ? details.drunkBelieves
      : null;
  const redHerring =
    fortuneTellerIn(bag, drunkBelieves) &&
    details.redHerring &&
    redHerringChoices(bag).includes(details.redHerring)
      ? details.redHerring
      : null;
  return {
    ...clean,
    drunkBelieves,
    redHerring,
    bluffs: bagHasBluffs(count, extra) ? details.bluffs.filter((id) => choices.includes(id)) : [],
  };
}
export function makeExample(type: Situations['bag']): SampleBag {
  let script = TROUBLE_BREWING;
  let count = 10;
  let bag = players.map((p) => p.role);
  let details = { ...emptyDetails, bluffs: ['washerwoman', 'ravenkeeper', 'butler'] };
  switch (type) {
    case 'fortune':
      bag =
        'empath poisoner monk saint imp slayer drunk spy chef soldier mayor fortuneteller'.split(
          ' ',
        );
      count = 12;
      details = { ...details, redHerring: 'chef', drunkBelieves: 'librarian' };
      break;
    case 'baron':
      bag = 'chef empath monk soldier mayor butler saint recluse baron poisoner imp'.split(' ');
      count = 11;
      details = {
        ...details,
        bluffs: ['washerwoman', 'ravenkeeper', 'virgin'],
        storytellerCharacters: ['sentinel', 'buddhist', 'zenomancer'],
        outsiderChoices: { sentinel: 0 },
      };
      break;
    case 'pope':
      bag = 'chef librarian librarian monk mayor empath investigator poisoner spy imp'.split(' ');
      details = {
        ...emptyDetails,
        storytellerCharacters: ['pope', 'stormcatcher'],
        stormCatcher: 'mayor',
        bluffs: ['saint', 'librarian', 'ravenkeeper'],
      };
      break;
    case 'tips':
      script = BAD_MOON_RISING;
      count = 7;
      bag = 'grandmother sailor chambermaid innkeeper gambler assassin shabaloth'.split(' ');
      details = { ...emptyDetails, bluffs: ['professor', 'minstrel', 'fool'] };
      break;
    case 'small':
      count = 5;
      bag = 'empath chef monk poisoner imp'.split(' ');
      details = { ...emptyDetails, storytellerCharacters: ['tor'] };
      break;
    case 'draft':
      bag = ['chef', 'monk', 'imp', 'slayer'];
      details = emptyDetails;
      break;
  }
  return {
    script,
    count,
    bag,
    pins: [],
    details,
    picked: { bluffs: details.bluffs, redHerring: details.redHerring },
  };
}
export const makers = ['Robin', 'Jade', 'Finn', 'Steven'];
export function initialBags(): Saved[] {
  const jade = {
    ...makeExample('current'),
    script: mixedSheets[0]!,
    bag: 'empath chef investigator librarian undertaker clockmaker dreamer poisoner spy vortox'.split(
      ' ',
    ),
    details: { ...emptyDetails, bluffs: ['sage', 'washerwoman', 'recluse'] },
  };
  const bags: [SampleBag, string][] = [
    [makeExample('current'), 'Robin'],
    [makeExample('fortune'), 'Robin'],
    [jade, 'Jade'],
    [
      {
        ...jade,
        bag: jade.bag.map((id) => (id === 'chef' ? 'washerwoman' : id)),
        details: { ...jade.details, bluffs: ['sage', 'chef', 'recluse'] },
      },
      'Jade',
    ],
    [
      {
        ...jade,
        bag: jade.bag.map((id) => (id === 'empath' ? 'sage' : id)),
        details: { ...jade.details, bluffs: ['empath', 'washerwoman', 'recluse'] },
      },
      'Steven',
    ],
    [
      {
        ...jade,
        bag: jade.bag.map((id) => (id === 'clockmaker' ? 'sage' : id)),
        details: { ...jade.details, bluffs: ['clockmaker', 'washerwoman', 'recluse'] },
      },
      'Robin',
    ],
    [makeExample('small'), 'Finn'],
  ];
  return bags.map(([row, maker]) => {
    return {
      ...row,
      picked: NO_EXTRAS,
      maker,
    };
  });
}
// Home and the host chooser only receive this public summary. Never pass through roles.
export function readyFor(saved: Saved[], script: Script, count: number) {
  const byMaker = new Map<string, number>();
  for (const b of saved)
    if (!b.inUse && b.script.id === script.id && b.count === count)
      byMaker.set(b.maker, (byMaker.get(b.maker) ?? 0) + 1);
  return Array.from(byMaker, ([name, total]) => ({ name, total }));
}
export const drunkChoices = (script: Script, bag: string[], details: Details) =>
  bluffChoices(script, bag, details.storytellerCharacters).filter(
    (id) => getCharacter(id).team === 'townsfolk',
  );
