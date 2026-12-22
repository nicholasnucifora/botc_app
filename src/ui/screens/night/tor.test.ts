import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { runnerFor, type RunnerState } from '../../../app/nightRunner';
import { TROUBLE_BREWING as tb } from '../../../data/scripts';
import type { GameEvent } from '../../../engine/model/events';
import { nightContext } from '../../../engine/night/brief';
import { buildNightPlan, stepBehaviour } from '../../../engine/night/plan';
import { buildGame, until } from '../../../engine/testing/builders';
import { PlayerStage, ChoiceHandBack } from './PlayerStage';
import type { StepEnv } from './stepEnv';

const tor: GameEvent = { type: 'StorytellerCharacterAdded', characterId: 'tor' };
function screen(
  character: string,
  night = 1,
  extra: GameEvent[] = [tor],
  patch: Partial<RunnerState> = {},
  handBack = false,
) {
  const state = buildGame(
    [
      ['Josh', character],
      ['Dom', 'poisoner'],
      ['Lenny', 'undertaker'],
      ['Fran', 'monk'],
      ['Grace', 'soldier'],
      ['Eve', character === 'imp' ? 'empath' : 'imp'],
      ['Sarah', 'chef'],
    ],
    [...extra, ...until({ kind: 'night', night })],
  );
  const step = buildNightPlan(state, tb, night).find(
    (s) => s.actorIds.includes('josh') && s.characterId === character,
  )!;
  const env: StepEnv = {
    state,
    step,
    night,
    ctx: nightContext(state, night, state.players.josh!, () => ''),
    behaviour: stepBehaviour(step, night),
    runner: { ...runnerFor(null, state.id, night, step.id), ...patch },
    set: vi.fn(),
    complete: vi.fn(),
  };
  return renderToStaticMarkup(createElement(handBack ? ChoiceHandBack : PlayerStage, { env }));
}

it('keeps Josh’s Undertaker clue but removes his own character entirely, even from accessible labels', () => {
  const info: GameEvent = {
    type: 'StartingInfoSet',
    characterId: 'washerwoman',
    shownCharacterId: 'undertaker',
    playerIds: ['lenny', 'dom'],
  };
  expect(screen('washerwoman', 1, [info])).toContain('You are the Washerwoman');
  const card = screen('washerwoman', 1, [tor, info]);
  for (const text of ['One of these players', 'Undertaker', 'Lenny', 'Dom'])
    expect(card).toContain(text);
  expect(card).not.toMatch(/washerwoman|You are|good|evil|Undo/i);
});

it('keeps the prompt, answer and handback neutral', () => {
  const pick = screen('fortuneteller');
  expect(pick).toContain('Choose 2 players');
  const answer = screen('fortuneteller', 1, [tor], {
    choices: ['dom', 'lenny'],
    view: 'answer',
    answer: true,
  });
  expect(answer).toContain('Yes');
  for (const html of [pick, answer]) expect(html).not.toMatch(/fortune|demon|red herring|you are/i);
  const extra: GameEvent[] = [tor, { ...tor, characterId: 'toymaker' }];
  const attack = screen('imp', 2, extra);
  expect(attack).toContain('Choose a player');
  expect(attack).toContain('Not tonight');
  const pass = screen('imp', 2, extra, { declined: true }, true);
  for (const html of [attack, pass])
    expect(html).not.toMatch(/attack|kill|Toymaker|\bImp\b|you are/i);
});

it('hides the reason for a number or a zero, and conceals the Spy’s own seat and old bluffs', () => {
  const chef = screen('chef', 1, [tor], { answer: 2 });
  expect(chef).toContain('>2<');
  expect(chef).not.toMatch(/chef|pairs|evil/i);
  const zero = screen('librarian', 1, [
    tor,
    { type: 'StartingInfoSet', characterId: 'librarian', shownCharacterId: null, playerIds: [] },
  ]);
  expect(zero).toContain('>0<');
  expect(zero).not.toMatch(/librarian|outsider/i);
  const spy = screen('spy', 1, [
    tor,
    { type: 'BluffsSet', characterIds: ['mayor', 'virgin', 'slayer'] },
  ]);
  expect(spy).toMatch(/undertaker/i);
  expect(spy).not.toMatch(/\bspy\b|bluffs|mayor|virgin|slayer/i);
});
