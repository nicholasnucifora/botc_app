import { describe, expect, it } from 'vitest';
import { TROUBLE_BREWING } from '../../../data/scripts';
import type { GameEvent } from '../../model/events';
import { buildNightPlan } from '../../night/plan';
import { applyEvent } from '../../reducer';
import { veteranSilenceMs } from '../../selectors/storyteller';
import { validateBag } from '../../setup/bag';
import { validateSetup } from '../../setup/validate';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { proposeDayAction } from '../../day/actions';
import { dayNotices } from '../../day/notices';

const FIVE: SeatSpec[] = [
  ['Zoe', 'imp'],
  ['Pat', 'poisoner'],
  ['Mia', 'chef'],
  ['Ben', 'empath'],
  ['Sam', 'monk'],
];

const EIGHT: SeatSpec[] = [...FIVE, ['Lee', 'soldier'], ['Kai', 'virgin'], ['Rae', 'saint']];

const add = (characterId: string): GameEvent => ({
  type: 'StorytellerCharacterAdded',
  characterId,
});

const firstNight = (seats: SeatSpec[], extra: GameEvent[]) =>
  buildNightPlan(
    buildGame(seats, [...extra, { type: 'NightStarted', night: 1 }]),
    TROUBLE_BREWING,
    1,
  ).map((s) => s.id);

describe('Fabled and Loric', () => {
  it.each(['trouble-brewing', 'sects-and-violets', 'bad-moon-rising'])(
    'Buddhist gives the first two minutes of each discussion to newer players on %s',
    (script) => {
      const day = buildGame(FIVE, until({ kind: 'day', day: 2 }), script);
      expect(veteranSilenceMs(day)).toBe(0);
      const active = apply(day, add('buddhist'));
      expect(veteranSilenceMs(active)).toBe(120_000);
      expect(veteranSilenceMs(apply(active, { type: 'NominationsOpened' }))).toBe(0);
      expect(
        veteranSilenceMs(
          apply(active, {
            type: 'StorytellerCharacterRemoved',
            characterId: 'buddhist',
          }),
        ),
      ).toBe(0);
    },
  );

  it('only Fabled and Loric can be added, once each', () => {
    const state = buildGame(FIVE, [add('toymaker')]);
    expect(state.storytellerCharacters).toEqual(['toymaker']);
    expect(() => applyEvent(state, add('toymaker'))).toThrow(/already in play/);
    expect(() => applyEvent(state, add('imp'))).toThrow(/isn't a Fabled or Loric/);
    expect(
      applyEvent(state, { type: 'StorytellerCharacterRemoved', characterId: 'toymaker' })
        .storytellerCharacters,
    ).toEqual([]);
  });

  it('Toymaker: evil players get their info even with fewer than 7 players', () => {
    expect(firstNight(FIVE, [])).not.toContain('minioninfo');
    const ids = firstNight(FIVE, [add('toymaker')]);
    expect(ids).toContain('minioninfo');
    expect(ids).toContain('demoninfo');
    // ...so the Demon needs bluffs.
    const issues = validateSetup(buildGame(FIVE, [add('toymaker')]), TROUBLE_BREWING);
    expect(issues.some((i) => i.topic === 'bluffs' && i.severity === 'error')).toBe(true);
  });

  it('Tor: no Minion or Demon info at all', () => {
    expect(firstNight(EIGHT, [])).toContain('minioninfo');
    const ids = firstNight(EIGHT, [add('tor')]);
    expect(ids).not.toContain('minioninfo');
    expect(ids).not.toContain('demoninfo');
  });

  it('get their own steps in the official night order', () => {
    const ids = firstNight(EIGHT, [add('angel'), add('stormcatcher')]);
    expect(ids).toContain('angel');
    expect(ids).toContain('stormcatcher');
    expect(ids.indexOf('angel')).toBeLessThan(ids.indexOf('minioninfo'));
    // The Doomsayer has no night slot.
    expect(firstNight(EIGHT, [add('doomsayer')])).not.toContain('doomsayer');
  });

  it('Sentinel: 1 more or 1 fewer Outsider is also legal', () => {
    // 5 players: 3 Townsfolk, 0 Outsiders, 1 Minion, 1 Demon. Here: 2 Townsfolk + 1 Outsider.
    const bag: GameEvent = {
      type: 'BagChosen',
      characterIds: ['imp', 'poisoner', 'chef', 'empath', 'saint'],
      drunkBelieves: null,
    };
    expect(validateBag(buildGame(FIVE, [bag]), TROUBLE_BREWING)).toHaveLength(1);
    expect(validateBag(buildGame(FIVE, [bag, add('sentinel')]), TROUBLE_BREWING)).toEqual([]);
  });

  it('Ventriloquist asks at execution, preserves the execution and never carries protection over', () => {
    const discussion = buildGame(FIVE, [add('ventriloquist'), ...until({ kind: 'day', day: 1 })]);
    const notices = (s: typeof discussion) =>
      dayNotices(s).some((n) => n.characterId === 'ventriloquist');
    expect(notices(discussion)).toBe(false);
    const day = apply(discussion, { type: 'NominationsOpened' });
    expect(notices(day)).toBe(true);
    const execute = (s: typeof day, answers: Record<string, string>) =>
      proposeDayAction(s, { kind: 'execute', playerId: 'zoe' }, answers, () => 'id');
    expect(execute(day, {}).events).toEqual([]);
    const save = execute(day, { ventriloquist: 'save' });
    expect(save.win).toBeNull();
    const after = apply(day, ...save.events);
    expect(after.players.zoe!.alive).toBe(true);
    expect(notices(after)).toBe(false);
    expect(execute(after, {}).blocked).toBeTruthy();
    const next = apply(
      after,
      { type: 'NightStarted', night: 2 },
      { type: 'DawnReached', night: 2 },
      { type: 'NominationsOpened' },
    );
    expect(execute(next, { ventriloquist: 'pass' }).win?.winner).toBe('good');
  });

  it('Doomsayer: a day note while 4 or more are alive', () => {
    const day = apply(buildGame(FIVE, [add('doomsayer')]), ...until({ kind: 'day', day: 1 }));
    expect(dayNotices(day).find((n) => n.characterId === 'doomsayer')?.act?.kind).toBe('doomsayer');
  });
});
