import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { it, expect, vi } from 'vitest';
import { buildGame } from '../../../engine/testing/builders';
import { grimoireSeat } from '../../components/grimoireSeat';
import { ZenomancerCard, ZenomancerGoals } from './Zenomancer';

const state = buildGame(
  [
    ['Josh', 'washerwoman'],
    ['Eve', 'imp'],
  ],
  [
    { type: 'StorytellerCharacterAdded', characterId: 'zenomancer' },
    { type: 'NightStarted', night: 1 },
    { type: 'ZenomancerGoalSet', playerId: 'josh', goal: 'Make the group laugh.', given: true },
    { type: 'ZenomancerGoalSet', playerId: 'eve', goal: 'Start a chant.', given: true },
  ],
);
vi.mock('../../useGame', () => ({ useGame: () => ({ state }) }));

it('keeps goal details and marks in private Storyteller views', () => {
  const html = renderToStaticMarkup(createElement(ZenomancerGoals, { open: vi.fn(), dusk: true }));
  expect(html).toContain('Make the group laugh.');
  expect(html).toContain('Start a chant.');
  const player = state.players.josh!;
  expect(grimoireSeat(player, 0, state, true).reminders).toContainEqual(
    expect.objectContaining({ label: 'Goal' }),
  );
  expect(grimoireSeat(player, 0, state).reminders).toBeUndefined();
});

it.each(['goal', 'clue'] as const)('shows only the chosen private %s and its owner', (kind) => {
  const html = renderToStaticMarkup(
    createElement(ZenomancerCard, {
      player: state.players.josh!,
      message: { kind, playerId: 'josh', text: 'A <b>private</b> note.' },
      onDone: vi.fn(),
    }),
  );
  expect(html).toContain('Josh');
  expect(html).toContain('A &lt;b&gt;private&lt;/b&gt; note.');
  expect(html).toContain('hold to continue');
  expect(html).not.toMatch(
    /Washerwoman|\bImp\b|\bEve\b|chant|laugh|Undo|Grimoire|In progress|Goal achieved/i,
  );
});
