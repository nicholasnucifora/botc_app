import { expect, it } from 'vitest';
import {
  BAD_MOON_RISING as bmr,
  SECTS_AND_VIOLETS as snv,
  TROUBLE_BREWING as tb,
} from '../../data/scripts';
import { buildGame } from '../testing/builders';
import { openingAnnouncements } from './announcements';
import { JINXES, publicJinxes, scriptExtras } from './jinxes';

it('previews whole editions without duplicating pairs or changing the game', () => {
  expect(publicJinxes(tb, bmr)).toHaveLength(0);
  expect(publicJinxes(tb, snv)).toHaveLength(3);
  expect(publicJinxes(snv, bmr)).toHaveLength(4);
  const all = publicJinxes(snv, bmr, tb);
  expect(all).toHaveLength(7);
  expect(publicJinxes(tb, bmr, snv, tb)).toEqual(all);
  expect(scriptExtras(tb, ['djinn', 'angel'])).toEqual(['angel']);
  expect(
    scriptExtras({ ...tb, characterIds: [...tb.characterIds, ...snv.characterIds] }, [
      'djinn',
      'angel',
    ]),
  ).toEqual(['angel', 'djinn']);
});

it('announces every official pair just once with both names, even when neither was dealt', () => {
  const setup = buildGame([]);
  for (const { first, second, reason } of JINXES) {
    const script = { ...tb, characterIds: [second.id, first.id] };
    const lines = openingAnnouncements(setup, script);
    expect(lines).toHaveLength(1);
    expect(lines[0]?.rules).toEqual([`${first.name} and ${second.name} · ${reason}`]);
    expect(openingAnnouncements(setup, { ...script, characterIds: [first.id] })).toEqual([]);
  }
});

it('keeps the same public announcement with zero, one or both characters in the bag', () => {
  const sheet = { ...tb, characterIds: [...tb.characterIds, 'sage'] };
  const expected = openingAnnouncements(buildGame([]), sheet);
  expect(expected[0]?.rules).toHaveLength(1);
  expect(openingAnnouncements(buildGame([['Jo', 'recluse']]), sheet)).toEqual(expected);
  expect(
    openingAnnouncements(
      buildGame([
        ['Jo', 'recluse'],
        ['Sal', 'sage'],
      ]),
      sheet,
    ),
  ).toEqual(expected);
  expect(
    openingAnnouncements(
      buildGame([
        ['Jo', 'recluse'],
        ['Sal', 'sage'],
      ]),
      tb,
    ),
  ).toEqual([]);
});
