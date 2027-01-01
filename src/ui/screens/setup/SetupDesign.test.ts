import { createElement } from 'react';
import { renderToStaticMarkup as render } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { create } from 'zustand';
import * as game from '../../../app/gameStore';
import * as deal from '../../../app/handout';
import { buildGame, apply } from '../../../engine/testing/builders';
import { SeatMarks } from '../../components/SeatMarks';
import { GrimoireView } from '../../components/GrimoireView';
import { useRedesign } from '../../redesign';
import { HandoutScreen } from '../handout/HandoutScreen';
import { SetupScreen } from './SetupScreen';

vi.mock('../../redesign', () => ({ useRedesign: vi.fn(), toggleRedesign: vi.fn() }));

const state = buildGame(
  [
    ['Zac', 'flowergirl'],
    ['Harry', 'witch'],
    ['Ed', 'dreamer'],
    ['Connor', 'juggler'],
    ['Nick', 'seamstress'],
    ['Ticia', 'oracle'],
    ['Lenny', 'savant'],
    ['Dom', 'artist'],
    ['Josh', 'eviltwin'],
    ['Bernie', 'vortox'],
  ],
  [
    { type: 'StorytellerSet', name: 'Michael', rosterId: null },
    { type: 'BluffsSet', characterIds: ['barber', 'mathematician', 'snakecharmer'] },
  ],
  'sects-and-violets',
);
const paired = apply(state, { type: 'TwinChosen', ownerId: 'josh', playerId: 'zac' });
const gameId = state.id;
const initial = game.useGameStore.getInitialState();
const blank = deal.useHandout.getInitialState();
function current(state: typeof paired) {
  vi.spyOn(game, 'useGameStore').mockImplementation(create(() => ({ ...initial, state })));
}
function draw(stage: ReturnType<typeof deal.newHandout>['stage']) {
  vi.spyOn(deal, 'useHandout').mockImplementation(
    create(() => ({
      ...blank,
      progress: { ...deal.newHandout(gameId), stage, again: stage === 'shown' },
    })),
  );
}
beforeEach(() => {
  vi.mocked(useRedesign).mockReturnValue(true);
  current(state);
});
afterEach(() => vi.restoreAllMocks());

it.each(['bag', 'grimoire', 'prep', 'review'] as const)(
  'keeps the same setup navigation on %s in New and preserves Classic',
  (step) => {
    const view = () => render(createElement(SetupScreen, { gameId, step }));
    const html = view();
    expect(html).toMatch(
      /redesigned.*game-header.*Game setup.*Sects &amp; Violets.*New design.*Undo.*Setup steps/,
    );
    expect(html).toContain('aria-current="step"');
    if (step === 'grimoire') {
      expect(html).toContain('setup-host');
      expect(html).not.toContain('eviltwin_e.webp');
    }
    if (step === 'prep') expect(html).toMatch(/Evil Twin.*Demon bluffs/);
    if (step === 'review') expect(html).not.toContain('Start night 1');
    vi.mocked(useRedesign).mockReturnValue(false);
    expect(view()).toContain('screen-header');
    expect(view()).not.toMatch(/redesigned|setup-host/);
  },
);
it('uses the real twin selection to unlock review', () => {
  current(paired);
  const html = render(createElement(SetupScreen, { gameId, step: 'review' }));
  expect(html).toMatch(/Setup looks good.*Start night 1/);
});
it('keeps the private deal controls on either side of handout, away from players', () => {
  const view = () => render(createElement(HandoutScreen, { gameId }));
  expect(view()).toMatch(/game-header.*Hand out characters.*New design.*Zac.*Pass it on.*Instant/);
  for (const stage of ['reveal', 'pass', 'shown', 'handback', 'returning', 'done'] as const) {
    draw(stage);
    if (stage === 'done') expect(view()).toMatch(/game-header.*Ready for night 1.*New design/);
    else expect(view()).not.toMatch(/New design|game-header|Evil Twin|Demon bluffs|Josh|Bernie/);
  }
});
it('keeps stacked marks on tappable seats and lists their sources on pickers', () => {
  const table = (game: typeof paired) =>
    render(
      createElement(GrimoireView, {
        state: game,
        nightTable: true,
        onPlayerTap: () => {},
        showGoals: true,
      }),
    );
  expect(table(paired)).toContain('>Twin<');
  expect(table(paired)).not.toContain('all-day-marks');
  expect(render(createElement(SeatMarks, { state: paired, player: paired.players.zac! }))).toMatch(
    /Twin.*Evil Twin/,
  );
  const stack = apply(paired, { type: 'RedHerringSet', playerId: 'zac' });
  expect(table(stack)).not.toContain('all-day-marks');
  expect(table(stack)).toMatch(/mini-mark right.*Red herring.*>Twin</);
  expect(render(createElement(GrimoireView, { state: stack, nightTable: true }))).toContain(
    'Tap a seat for details',
  );
  expect(
    render(createElement(GrimoireView, { state: stack, nightTable: true, onPlayerTap: () => {} })),
  ).toMatch(/all-day-marks.*Twin.*Red herring/);
});
