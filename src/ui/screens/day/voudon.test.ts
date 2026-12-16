import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { dayNotices } from '../../../engine/day/notices';
import { apply, buildGame, until } from '../../../engine/testing/builders';
import { theBlock } from '../../../engine/day/nominations';
import { NominationBanner, VoteLine } from './NominationsCard';

const day = buildGame(
  [
    ['Ann', 'flowergirl'],
    ['Ben', 'towncrier'],
    ['Cat', 'savant'],
    ['Dan', 'cerenovus'],
    ['Eve', 'fanggu'],
    ['Vic', 'voudon', 'evil'],
  ],
  [...until({ kind: 'day', day: 1 }), { type: 'NominationsOpened' }],
  'sects-and-violets',
);
const voting = apply(day, {
  type: 'NominationMade',
  nominationId: 'a',
  nominatorId: 'ann',
  nomineeId: 'ben',
});
const leader = apply(voting, {
  type: 'VoteRecorded',
  nominationId: 'a',
  voterId: 'vic',
  voted: true,
});
const line = (state: typeof day) =>
  renderToStaticMarkup(
    createElement(VoteLine, {
      state,
      alive: 6,
      block: theBlock(state, 1),
    }),
  );

it('keeps the Voudon reminder alongside actual results, including a tie', () => {
  const tie = apply(
    leader,
    { type: 'NominationMade', nominationId: 'b', nominatorId: 'ben', nomineeId: 'ann' },
    { type: 'VoteRecorded', nominationId: 'b', voterId: 'vic', voted: true },
  );
  for (const state of [day, leader, tie]) {
    expect(line(state)).toContain('Only the Voudon and dead players can vote.');
    expect(line(state)).not.toMatch(/alive|replaces|puts someone|to put someone/);
  }
  expect(line(leader)).toContain('Ben is on the block with 1 vote.');
  expect(line(tie)).toContain('Tied on 1 vote. No execution.');
});

it('restores normal targets if the Voudon stops working', () => {
  const drunk = apply(day, {
    type: 'ReminderAdded',
    reminderId: 'r',
    playerId: 'vic',
    sourceCharacterId: 'sweetheart',
    sourcePlayerId: null,
    label: 'Drunk',
    expires: 'never',
  });
  expect(line(drunk)).toContain('3 votes');
  const after = line(apply(leader, { type: 'Exiled', playerId: 'vic' }));
  expect(after).toContain('Ben is on the block');
  expect(after).toContain('<strong>3</strong> replaces them');
  expect(after).not.toMatch(/Voudon|1 ties/);
});

it('shows who votes in the voting controls without a target count', () => {
  const banner = renderToStaticMarkup(
    createElement(NominationBanner, {
      state: voting,
      day: 1,
      nominating: { step: 'vote', nominationId: 'a' },
      onDone: () => {},
      onRemove: () => {},
    }),
  );
  expect(banner).toContain('Only the Voudon and dead players can vote.');
  expect(banner).not.toContain('to go on the block');
});

it('leaves the Voudon out of Things to watch', () => {
  expect(dayNotices(day).some((n) => n.characterId === 'voudon')).toBe(false);
});
