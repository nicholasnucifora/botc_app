import { describe, expect, it } from 'vitest';
import { TROUBLE_BREWING } from '../../data/scripts';
import type { GameEvent, LoggedEvent } from '../model/events';
import { seatEvents, type SeatSpec } from '../testing/builders';
import { gameRecap } from './recap';

const GAME: SeatSpec[] = [
  ['Zoe', 'imp'],
  ['Pat', 'poisoner'],
  ['Mia', 'chef'],
  ['Em', 'empath'],
  ['Sam', 'drunk', 'monk'],
];

/** A log where each inner list is one Storyteller action. */
function logOf(actions: GameEvent[][]): LoggedEvent[] {
  let seq = 0;
  return actions.flatMap((events, i) =>
    events.map((event) => ({ seq: ++seq, action: i + 1, at: '2026-10-06T00:00:00Z', event })),
  );
}

const LOG = logOf([
  seatEvents(GAME),
  [{ type: 'NightStarted', night: 1 }],
  [{ type: 'NightStepCompleted', night: 1, stepId: 'dusk', result: { kind: 'done' } }],
  [
    {
      type: 'ReminderAdded',
      reminderId: 'p1',
      playerId: 'em',
      label: 'Poisoned',
      sourceCharacterId: 'poisoner',
      sourcePlayerId: 'pat',
      expires: 'dusk',
    },
    {
      type: 'NightStepCompleted',
      night: 1,
      stepId: 'poisoner',
      result: { kind: 'choice', playerIds: ['em'] },
    },
  ],
  [{ type: 'NightStepCompleted', night: 1, stepId: 'chef', result: { kind: 'number', value: 1 } }],
  [
    {
      type: 'NightStepCompleted',
      night: 1,
      stepId: 'empath',
      result: { kind: 'number', value: 2 },
    },
  ],
  [{ type: 'DawnReached', night: 1 }],
  [{ type: 'Executed', playerId: 'mia' }],
  [{ type: 'NightStarted', night: 2 }],
  [
    { type: 'PlayerDied', playerId: 'em', cause: 'demon' },
    {
      type: 'NightStepCompleted',
      night: 2,
      stepId: 'imp',
      result: { kind: 'choice', playerIds: ['em'] },
    },
  ],
  [{ type: 'DawnReached', night: 2 }],
  [{ type: 'GameEnded', winner: 'evil', reason: 'Only 2 players are alive.' }],
]);

describe('game recap', () => {
  const recap = gameRecap(LOG, TROUBLE_BREWING);
  const lines = recap.map((e) => `${e.title}: ${e.lines.join(' ')}${e.note ? ` [${e.note}]` : ''}`);

  it('tells the game in order, one short beat per action, skipping routine steps', () => {
    expect(lines).toEqual([
      'The grimoire: ',
      'Poisoner: Pat poisoned Em (Empath).',
      'Chef: Mia learned 1 pair of evil players.',
      'Empath: Em learned 2 evil neighbours. [Em was poisoned: no effect, info may be false.]',
      'Execution: Mia (Chef) was executed.',
      'Imp: Zoe attacked Em (Empath), who died.',
      'Game over: Evil wins: Only 2 players are alive.',
    ]);
  });

  it('says who ran the game and whose prepared bag it was, as they were then', () => {
    const noted = logOf([
      [
        ...seatEvents(GAME),
        { type: 'StorytellerSet', rosterId: 'f-nick', name: 'Nick' },
        { type: 'PreparedBagChosen', bagId: 'b1', preparedBy: 'f-ed', preparedByName: 'Ed' },
      ],
      [{ type: 'StorytellerSet', rosterId: 'f-ed', name: 'Ed' }],
      [{ type: 'NightStarted', night: 1 }],
    ]);
    expect(gameRecap(noted, TROUBLE_BREWING)[0]!.lines).toEqual([
      'Storyteller: Ed.',
      "The characters came from Ed's prepared bag.",
    ]);
  });

  it('older games, which noted neither, say nothing about them', () => {
    expect(recap[0]!.lines).toEqual([]);
  });

  it('shows the grimoire as it was at each point', () => {
    const execution = recap.find((e) => e.title === 'Execution')!;
    expect(execution.state.players.mia!.alive).toBe(false);
    expect(execution.state.players.em!.alive).toBe(true);
    expect(execution.phase).toEqual({ kind: 'day', day: 1 });
    expect(recap.find((e) => e.title === 'Imp')!.playerIds).toEqual(['zoe', 'em']);
  });
});
