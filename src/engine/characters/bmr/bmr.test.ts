import { dayNotices } from '../../day/notices';
import { nightTinkers, proposeTinkerDeath } from './tinker';
import { describe, expect, it } from 'vitest';
import { BAD_MOON_RISING } from '../../../data/scripts';
import { dayActors, proposeDayAction, type DayAction } from '../../day/actions';
import type { GameEvent } from '../../model/events';
import type { GameState } from '../../model/state';
import type { NightBehaviour } from '../../night/behaviour';
import { chooseCount } from '../../night/behaviour';
import { nightContext, stepNotices } from '../../night/brief';
import {
  changedTonight,
  nightPicker,
  changedTonightNote,
  choiceDecisions,
  resolveChoice,
} from '../../night/choice';
import { buildNightPlan, nightVisits, stepBehaviour, wokeForAbility } from '../../night/plan';
import type { Answers } from '../../resolution/decisions';
import { executePlayer, killPlayer } from '../../resolution/kill';
import { detectWin, duskWin } from '../../resolution/wins';
import { asSeenBy, executionOn } from '../../selectors/life';
import { alignmentOf } from '../../selectors/players';
import { abilityWorks } from '../../selectors/status';
import { legalTeamCounts } from '../../setup/counts';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { characterModule, nightBehaviour } from '../registry';

let ids = 0;
const newId = () => `r${++ids}`;

/** 10 players, clockwise from Ann. Seat 5 is the Demon (the Zombuul unless changed). */
const SEATS: SeatSpec[] = [
  ['Ann', 'grandmother'],
  ['Ben', 'sailor'],
  ['Cat', 'chambermaid'],
  ['Dan', 'godfather'],
  ['Eve', 'zombuul'],
  ['Fin', 'goon'],
  ['Gus', 'tealady'],
  ['Hal', 'assassin'],
  ['Ivy', 'innkeeper'],
  ['Jo', 'fool'],
];

const seats = (changes: Record<number, string> = {}): SeatSpec[] =>
  SEATS.map(([name, character], i) => [name, changes[i + 1] ?? character]);
const game = (changes: Record<number, string> = {}, extra: GameEvent[] = []) =>
  buildGame(seats(changes), extra, 'bad-moon-rising');
const atNight = (n: number, changes: Record<number, string> = {}, before: GameEvent[] = []) =>
  game(changes, [...until({ kind: 'night', night: n }), ...before]);
const atDay = (n: number, changes: Record<number, string> = {}, before: GameEvent[] = []) =>
  game(changes, [...until({ kind: 'day', day: n }), ...before]);

function behaviour<K extends NightBehaviour['kind']>(id: string, kind: K, night = 2) {
  const b = nightBehaviour(id, night);
  if (b?.kind !== kind) throw new Error(`${id} isn't ${kind}`);
  return b as Extract<NightBehaviour, { kind: K }>;
}

const nightOf = (state: GameState) => (state.phase.kind === 'night' ? state.phase.night : 1);
const ctxFor = (state: GameState, playerId: string) =>
  nightContext(state, nightOf(state), state.players[playerId]!, newId);

/** A player's choice at night, through the same path as the app (the Goon included). */
function chooses(
  state: GameState,
  characterId: string,
  actorId: string,
  choices: string[],
  answers: Answers = {},
  picked: string | null = null,
) {
  const b = behaviour(characterId, 'choose', nightOf(state));
  const ctx = ctxFor(state, actorId);
  return {
    decisions: choiceDecisions(ctx, b, choices, answers, picked),
    outcome: resolveChoice(ctx, b, choices, answers, picked),
  };
}

type Result = { kind: 'choice'; playerIds: string[] } | { kind: 'declined' } | { kind: 'done' };

/** Records a night step as done (effects first, like the app). */
function complete(state: GameState, stepId: string, effects: GameEvent[], result: Result) {
  return apply(state, ...effects, {
    type: 'NightStepCompleted',
    night: nightOf(state),
    stepId,
    result,
  });
}

const planIds = (state: GameState) =>
  buildNightPlan(state, BAD_MOON_RISING, nightOf(state)).map((s) => s.id);
const act = (state: GameState, action: DayAction, answers: Answers = {}) =>
  proposeDayAction(state, action, answers, newId);
const poison = (playerId: string): Extract<GameEvent, { type: 'ReminderAdded' }> => ({
  type: 'ReminderAdded',
  reminderId: `p-${playerId}`,
  playerId,
  label: 'Poisoned',
  sourceCharacterId: 'pukka',
  sourcePlayerId: null,
  expires: 'never',
});

describe('setup', () => {
  it('Godfather: 1 more or 1 fewer Outsider (never neither)', () => {
    expect(legalTeamCounts(9, ['godfather'])).toEqual([
      { townsfolk: 4, outsider: 3, minion: 1, demon: 1 },
      { townsfolk: 6, outsider: 1, minion: 1, demon: 1 },
    ]);
    // With no Outsiders to remove, only +1.
    expect(legalTeamCounts(10, ['godfather'])).toEqual([
      { townsfolk: 6, outsider: 1, minion: 2, demon: 1 },
    ]);
  });

  it('the Moonchild asks how the Recluse registers when picked and keeps older unstated choices playable', () => {
    const day = atDay(1, { 1: 'moonchild', 6: 'recluse' }, [{ type: 'Executed', playerId: 'ann' }]);
    const choose = { kind: 'moonchild' as const, moonchildId: 'ann', chosenId: 'fin' };
    expect(act(day, choose).decisions.map((d) => d.id)).toEqual(['register']);
    const b = behaviour('moonchild', 'decide');
    for (const register of ['yes', 'no']) {
      const selected = act(day, choose, { register });
      const night = apply(day, ...selected.events, { type: 'NightStarted', night: 2 });
      const ctx = ctxFor(night, 'ann');
      expect(b.decisions(ctx, {})).toEqual([]);
      expect(apply(night, ...b.resolve(ctx, {}).events).players.fin!.alive).toBe(register === 'no');
    }
    const older = apply(
      day,
      { type: 'MoonchildChose', moonchildId: 'ann', chosenId: 'fin' },
      { type: 'NightStarted', night: 2 },
    );
    expect(b.decisions(ctxFor(older, 'ann'), {})[0]?.id).toBe('register');
  });

  it('the Lunatic thinks they are the Demon in play', () => {
    const state = game({ 6: 'lunatic', 5: 'po' });
    expect(state.players.fin!.believedCharacterId).toBe('po');
  });
});

describe('Lunatic information is private to the Demon', () => {
  it('in a small game a Zombuul still meets the Lunatic, without a Minion or any bluffs', () => {
    const state = buildGame(
      seats({ 6: 'lunatic' }).slice(0, 6),
      until({ kind: 'night', night: 1 }),
      'bad-moon-rising',
    );
    const steps = buildNightPlan(state, BAD_MOON_RISING, 1);
    expect(steps.some((s) => s.kind === 'minioninfo' || s.kind === 'demoninfo')).toBe(false);
    expect(steps.filter((s) => s.kind === 'told' && s.characterId === 'lunatic')).toMatchObject([
      { actorIds: ['eve'], message: 'Fin is the Lunatic.' },
    ]);
  });
  it('an impaired Lunatic can still choose, but the Demon is not told that choice', () => {
    const state = atNight(2, { 6: 'lunatic', 5: 'po' }, [poison('fin')]);
    expect(planIds(state)).toContain('lunatic');
    const after = complete(state, 'lunatic', [], { kind: 'choice', playerIds: ['ben'] });
    expect(
      buildNightPlan(after, BAD_MOON_RISING, 2).some(
        (s) => s.kind === 'told' && s.characterId === 'lunatic',
      ),
    ).toBe(false);
  });
});

describe('Bad Moon Rising through dusk and dawn', () => {
  it('keeps two Gossip statements independent, even after the first speaker dies', () => {
    const day = game({ 1: 'gossip', 2: 'gossip' }, [
      { type: 'StorytellerCharacterAdded', characterId: 'pope' },
      ...until({ kind: 'day', day: 1 }),
    ]);
    const yes = (playerId: string, value = true): GameEvent => ({
      type: 'DayFlagSet',
      flag: 'gossipTrue',
      value,
      playerId,
    });
    const turns = (...events: GameEvent[]) =>
      planIds(apply(day, ...events, { type: 'NightStarted', night: 2 })).filter((id) =>
        id.startsWith('gossip'),
      );
    expect(turns(yes('ann'))).toEqual(['gossip']);
    expect(turns(yes('ann'), yes('ben'), yes('ann', false))).toEqual(['gossip@p2']);
    expect(turns(yes('ann'), { type: 'PlayerDied', playerId: 'ann', cause: 'other' })).toEqual([]);
    expect(turns(yes('ann'), yes('ben'))).toEqual(['gossip', 'gossip@p2']);
    expect(turns({ type: 'DayFlagSet', flag: 'gossipTrue', value: true })).toEqual([
      'gossip',
      'gossip@p2',
    ]);
  });

  it('a Courtier grandchild dying to the Demon immediately releases the Grandmother from their drink', () => {
    const n1 = atNight(1, { 2: 'courtier', 5: 'po' }, [
      {
        type: 'NightStepCompleted',
        night: 1,
        stepId: 'grandmother',
        result: { kind: 'players', playerIds: ['ben'] },
      },
    ]);
    const n2 = apply(n1, { type: 'DawnReached', night: 1 }, { type: 'NightStarted', night: 2 });
    const drunk = apply(
      n2,
      ...chooses(n2, 'courtier', 'ben', [], {}, 'grandmother').outcome.events,
    );
    expect(abilityWorks(drunk, 'ann')).toBe(false);
    const attack = chooses(drunk, 'po', 'eve', ['ben']).outcome;
    expect(attack.summary).toContain('sober and healthy again');
    const killed = apply(drunk, ...attack.events);
    expect(killed.deaths.map((d) => d.playerId)).toEqual(['ben', 'ann']);
  });

  it('the Godfather sees Outsider characters only, then gets just one kill even for two daytime deaths', () => {
    const roles = { 1: 'tinker', 6: 'moonchild' };
    const n1 = atNight(1, roles);
    const card = behaviour('godfather', 'show', 1).card(ctxFor(n1, 'dan'));
    expect(card.characters).toEqual(['tinker', 'moonchild']);
    expect(card.people).toEqual([]);
    const death: GameEvent = { type: 'PlayerDied', playerId: 'ann', cause: 'other' };
    const night = apply(
      n1,
      death,
      { type: 'DawnReached', night: 1 },
      { type: 'NightStarted', night: 2 },
    );
    expect(planIds(night)).not.toContain('godfather');
    const day = atDay(1, roles, [death, { type: 'Executed', playerId: 'fin' }]);
    const n2 = apply(day, { type: 'NightStarted', night: 2 });
    expect(planIds(n2).filter((id) => id === 'godfather')).toEqual(['godfather']);
    expect(chooseCount(behaviour('godfather', 'choose'), ctxFor(n2, 'dan'))).toBe(1);
    expect(chooses(n2, 'godfather', 'dan', ['cat']).outcome.events).toContainEqual(
      expect.objectContaining({ type: 'PlayerDied', playerId: 'cat' }),
    );
  });

  it('the Advocate can save a Minion without setting off the Minstrel. Neither Advocate nor Exorcist can repeat', () => {
    const state = atNight(2, { 1: 'exorcist', 3: 'minstrel', 8: 'devilsadvocate' });
    const n = complete(
      complete(
        state,
        'devilsadvocate',
        chooses(state, 'devilsadvocate', 'hal', ['dan']).outcome.events,
        { kind: 'choice', playerIds: ['dan'] },
      ),
      'exorcist',
      [],
      { kind: 'choice', playerIds: ['dan'] },
    );
    const day = apply(n, { type: 'DawnReached', night: 2 });
    const after = apply(day, ...act(day, { kind: 'execute', playerId: 'dan' }).events);
    expect(after.players.dan!.alive).toBe(true);
    expect(abilityWorks(after, 'eve')).toBe(true);
    const next = apply(after, { type: 'NightStarted', night: 3 });
    for (const [id, actor] of [
      ['devilsadvocate', 'hal'],
      ['exorcist', 'ann'],
    ] as const) {
      const can = behaviour(id, 'choose').canChoose!;
      expect(can(ctxFor(next, actor), 'dan')).toBe(false);
      expect(can(ctxFor(next, actor), 'eve')).toBe(true);
    }
    const d3 = apply(next, { type: 'DawnReached', night: 3 });
    expect(
      apply(d3, ...act(d3, { kind: 'execute', playerId: 'dan' }).events).players.dan!.alive,
    ).toBe(false);
  });

  it('the Mastermind wins when a good Fool is executed on the extra day and survives', () => {
    const d = atDay(1, { 8: 'mastermind', 5: 'po' });
    const extra = apply(
      d,
      ...act(d, { kind: 'execute', playerId: 'eve' }).events,
      { type: 'NightStarted', night: 2 },
      { type: 'DawnReached', night: 2 },
    );
    const executed = act(extra, { kind: 'execute', playerId: 'jo' });
    expect(apply(extra, ...executed.events).players.jo!.alive).toBe(true);
    expect(executed.win?.winner).toBe('evil');
  });

  it('the Tinker can die by choice, but poisoning and Innkeeper protection both prevent it', () => {
    const n = atNight(2, { 3: 'tinker' });
    const die = (s: GameState) =>
      behaviour('tinker', 'decide').resolve(ctxFor(s, 'cat'), { dies: 'yes' }).events;
    expect(apply(n, ...die(n)).players.cat!.alive).toBe(false);
    expect(die(apply(n, poison('cat')))).toEqual([]);
    const safe = apply(
      n,
      ...chooses(n, 'innkeeper', 'ivy', ['cat', 'ann'], { drunk: 'ann' }).outcome.events,
    );
    expect(die(safe)).toEqual([]);
    const day = apply(safe, { type: 'DawnReached', night: 2 });
    expect(
      apply(day, ...act(day, { kind: 'death', playerId: 'cat' }).events).players.cat!.alive,
    ).toBe(false);
  });

  it('a Gossip drunk by day can cause a death after sobering up, but a dead or poisoned Gossip cannot', () => {
    const d = atDay(1, { 1: 'gossip' }, [
      { ...poison('ann'), expires: 'dusk' },
      { type: 'DayFlagSet', flag: 'gossipTrue', value: true },
    ]);
    expect(abilityWorks(d, 'ann')).toBe(false);
    const n = apply(d, { type: 'NightStarted', night: 2 });
    const resolve = (s: GameState) =>
      behaviour('gossip', 'decide').resolve(ctxFor(s, 'ann'), { victim: 'cat' }).events;
    expect(apply(n, ...resolve(n)).players.cat!.alive).toBe(false);
    expect(resolve(apply(n, poison('ann')))).toEqual([]);
    expect(
      planIds(apply(n, { type: 'PlayerDied', playerId: 'ann', cause: 'demon' })),
    ).not.toContain('gossip');
  });

  it('the Gambler survives a correct guess, and protection can save a wrong one', () => {
    const n = atNight(2, { 3: 'gambler' });
    const guess = (s: GameState, role: string) =>
      apply(s, ...chooses(s, 'gambler', 'cat', ['dan'], {}, role).outcome.events).players.cat!
        .alive;
    expect(guess(n, 'godfather')).toBe(true);
    expect(guess(n, 'assassin')).toBe(false);
    const safe = apply(
      n,
      ...chooses(n, 'innkeeper', 'ivy', ['cat', 'ann'], { drunk: 'ann' }).outcome.events,
    );
    expect(guess(safe, 'assassin')).toBe(true);
  });

  it('delayed Pukka death kills the Grandmother too unless the new poison catches her first', () => {
    const n = atNight(1, { 5: 'pukka' }, [
      {
        type: 'NightStepCompleted',
        night: 1,
        stepId: 'grandmother',
        result: { kind: 'players', playerIds: ['cat'] },
      },
    ]);
    const next = apply(
      n,
      ...chooses(n, 'pukka', 'eve', ['cat']).outcome.events,
      { type: 'DawnReached', night: 1 },
      { type: 'NightStarted', night: 2 },
    );
    for (const target of ['ann', 'ben']) {
      const after = apply(next, ...chooses(next, 'pukka', 'eve', [target]).outcome.events);
      expect(after.players.cat!.alive).toBe(false);
      expect(after.players.ann!.alive).toBe(target === 'ann');
    }
  });

  it('a revived Grandmother gets the new starting clue before the Shabaloth attacks, even when seated after it', () => {
    const n = atNight(2, { 1: 'tinker', 5: 'shabaloth', 9: 'grandmother' });
    const n3 = apply(
      complete(n, 'shabaloth', chooses(n, 'shabaloth', 'eve', ['ivy', 'ann']).outcome.events, {
        kind: 'choice',
        playerIds: ['ivy', 'ann'],
      }),
      { type: 'DawnReached', night: 2 },
      { type: 'NightStarted', night: 3 },
    );
    const before = buildNightPlan(n3, BAD_MOON_RISING, 3).find((s) =>
      s.id.startsWith('before-turn-'),
    )!;
    const b = stepBehaviour(before, 3)!;
    if (b.kind !== 'decide') throw Error('Missing decision');
    const next = complete(
      n3,
      before.id,
      b.resolve(ctxFor(n3, 'eve'), { regurgitate: 'ivy' }).events,
      { kind: 'done' },
    );
    const ids = planIds(next);
    expect(ids.filter((id) => [before.id, 'grandmother', 'shabaloth'].includes(id))).toEqual([
      before.id,
      'grandmother',
      'shabaloth',
    ]);
  });
});

describe('BMR overlap between characters', () => {
  it('Assassin choosing the Goon first still kills and turns the Goon, unless already impaired', () => {
    for (const impaired of [false, true]) {
      const n = atNight(2, {}, impaired ? [poison('hal')] : []);
      const after = apply(n, ...chooses(n, 'assassin', 'hal', ['fin']).outcome.events);
      expect(alignmentOf(after.players.fin!)).toBe('evil');
      expect(after.players.fin!.alive).toBe(impaired);
      expect(planIds(after)).not.toContain('assassin');
    }
  });

  it('Courtier naming Goon triggers the Goon if first, and otherwise makes them drunk for three nights', () => {
    const n = atNight(2, { 1: 'courtier' }, [
      { type: 'AlignmentChanged', playerId: 'fin', alignment: 'evil', cause: 'goon' },
    ]);
    const first = apply(n, ...chooses(n, 'courtier', 'ann', [], {}, 'goon').outcome.events);
    expect(alignmentOf(first.players.fin!)).toBe('good');
    expect(abilityWorks(first, 'ann')).toBe(false);
    expect(abilityWorks(first, 'fin')).toBe(true);
    const already = apply(n, ...chooses(n, 'sailor', 'ben', ['fin']).outcome.events);
    const second = apply(
      already,
      ...chooses(already, 'courtier', 'ann', [], {}, 'goon').outcome.events,
    );
    expect(abilityWorks(second, 'ann')).toBe(true);
    expect(abilityWorks(second, 'fin')).toBe(false);
  });

  it('the Moonchild checks the Goon’s team by day and the Moonchild’s sobriety by night', () => {
    for (const good of [true, false]) {
      const day = atDay(1, { 1: 'moonchild' }, [
        { type: 'Executed', playerId: 'ann' },
        {
          type: 'AlignmentChanged',
          playerId: 'fin',
          alignment: good ? 'good' : 'evil',
          cause: 'goon',
        },
      ]);
      const night = apply(
        day,
        ...act(day, { kind: 'moonchild', moonchildId: 'ann', chosenId: 'fin' }).events,
        { type: 'NightStarted', night: 2 },
        {
          type: 'AlignmentChanged',
          playerId: 'fin',
          alignment: good ? 'evil' : 'good',
          cause: 'goon',
        },
      );
      const resolve = (s: GameState) =>
        apply(s, ...behaviour('moonchild', 'decide').resolve(ctxFor(s, 'ann'), {}).events);
      expect(resolve(night).players.fin!.alive).toBe(!good);
      expect(resolve(apply(night, poison('ann'))).players.fin!.alive).toBe(true);
    }
  });

  it('the Moonchild can choose once per death and only on the day they learn of it', () => {
    const day = atDay(1, { 6: 'moonchild' }, [{ type: 'Executed', playerId: 'fin' }]);
    const action = { kind: 'moonchild' as const, moonchildId: 'fin', chosenId: 'cat' };
    const picked = apply(day, ...act(day, action).events);
    expect(dayActors(picked).moonchild).toBeNull();
    expect(act(picked, action).blocked).toBeTruthy();
    const tomorrow = apply(
      day,
      { type: 'NightStarted', night: 2 },
      { type: 'DawnReached', night: 2 },
    );
    expect(dayActors(tomorrow).moonchild).toBeNull();
    const again = apply(
      picked,
      { type: 'NightStarted', night: 2 },
      { type: 'PlayerResurrected', playerId: 'fin', cause: 'shabaloth' },
      { type: 'DawnReached', night: 2 },
      { type: 'NightStarted', night: 3 },
      { type: 'PlayerDied', playerId: 'fin', cause: 'demon' },
      { type: 'DawnReached', night: 3 },
    );
    expect(dayActors(again).moonchild?.id).toBe('fin');
    expect(act(again, action).events).toHaveLength(1);
  });

  it('a self-drunk Innkeeper leaves both players unprotected, then sobers up at dusk', () => {
    const night = atNight(2);
    const s = apply(
      night,
      ...chooses(night, 'innkeeper', 'ivy', ['ivy', 'cat'], { drunk: 'ivy' }).outcome.events,
    );
    expect(abilityWorks(s, 'ivy')).toBe(false);
    for (const id of ['ivy', 'cat']) expect(killPlayer(s, id, 'demon', {}, newId).died).toBe(true);
    const day = apply(s, { type: 'DawnReached', night: 2 });
    expect(abilityWorks(day, 'ivy')).toBe(false);
    expect(abilityWorks(apply(day, { type: 'NightStarted', night: 3 }), 'ivy')).toBe(true);
  });

  it('the Pacifist may save the Fool without spending the Fool’s own protection', () => {
    const day = atDay(1, { 1: 'pacifist' });
    const saved = act(day, { kind: 'execute', playerId: 'jo' }, { pacifist: 'no' });
    expect(saved.decisions.map((d) => d.id)).toContain('pacifist');
    const after = apply(day, ...saved.events);
    expect(executionOn(after, 1)?.playerId).toBe('jo');
    expect(killPlayer(after, 'jo', 'demon', {}, newId).died).toBe(false);
    const declined = act(day, { kind: 'execute', playerId: 'jo' }, { pacifist: 'yes' });
    expect(killPlayer(apply(day, ...declined.events), 'jo', 'demon', {}, newId).died).toBe(true);
  });
});

describe('BMR timing across turns', () => {
  const nextNight = (s: GameState, n: number) =>
    apply(s, { type: 'DawnReached', night: n - 1 }, { type: 'NightStarted', night: n });
  it('keeps the previous poison dormant if the Pukka poisons themself', () => {
    const n1 = atNight(1, { 5: 'pukka' });
    const n2 = nextNight(apply(n1, ...chooses(n1, 'pukka', 'eve', ['cat']).outcome.events), 2);
    const turn = chooses(n2, 'pukka', 'eve', ['eve']).outcome;
    const n3 = nextNight(apply(n2, ...turn.events), 3);
    expect(n3.players.cat!.alive).toBe(true);
    expect(abilityWorks(n3, 'cat')).toBe(true);
    expect(abilityWorks(n3, 'eve')).toBe(false);
    expect(n3.reminders.map((r) => r.playerId)).toEqual(['cat', 'eve']);
    expect(turn.summary).toContain('earlier poison');
    expect(chooses(n3, 'pukka', 'eve', ['ann']).outcome.events).toEqual([]);
    const healthy = apply(n3, {
      type: 'ReminderAdded',
      playerId: 'eve',
      label: 'Sober & Healthy',
      sourcePlayerId: null,
      sourceCharacterId: 'barista',
      reminderId: 'coffee',
      expires: 'dusk',
    });
    const after = apply(healthy, ...chooses(healthy, 'pukka', 'eve', ['ann']).outcome.events);
    expect(after.players.cat!.alive).toBe(false);
    expect(after.players.eve!.alive).toBe(false);
  });

  it('Pukka poisons the Tea Lady before the previous target would die', () => {
    const n1 = atNight(1, { 5: 'pukka', 6: 'gossip', 8: 'courtier' });
    const n2 = nextNight(apply(n1, ...chooses(n1, 'pukka', 'eve', ['fin']).outcome.events), 2);
    expect(killPlayer(n2, 'fin', 'other', {}, newId).died).toBe(false);
    const after = apply(n2, ...chooses(n2, 'pukka', 'eve', ['gus']).outcome.events);
    expect(after.players.fin!.alive).toBe(false);
    expect(abilityWorks(after, 'gus')).toBe(false);
    expect(abilityWorks(after, 'fin')).toBe(true);
  });

  it('Pukka poison resumes after a drunk night and then clears through Innkeeper protection', () => {
    const n1 = atNight(1, { 5: 'pukka' });
    const n2 = apply(
      nextNight(apply(n1, ...chooses(n1, 'pukka', 'eve', ['cat']).outcome.events), 2),
      { ...poison('eve'), sourceCharacterId: 'poisoner', expires: 'dusk' },
    );
    expect(abilityWorks(n2, 'cat')).toBe(true);
    const n3 = nextNight(apply(n2, ...chooses(n2, 'pukka', 'eve', ['ann']).outcome.events), 3);
    expect(abilityWorks(n3, 'cat')).toBe(false);
    expect(abilityWorks(n3, 'ann')).toBe(true);
    const safe = apply(
      n3,
      ...chooses(n3, 'innkeeper', 'ivy', ['cat', 'ben'], { drunk: 'ben' }).outcome.events,
    );
    const end = apply(safe, ...chooses(safe, 'pukka', 'eve', ['hal']).outcome.events);
    expect(end.players.cat!.alive).toBe(true);
    expect(abilityWorks(end, 'cat')).toBe(true);
  });

  it('Lunatic as Pukka gets a separate first-night poison choice before the real Pukka even in a small game', () => {
    for (const size of [6, 10]) {
      const s = buildGame(
        seats({ 5: 'pukka', 6: 'lunatic' }).slice(0, size),
        until({ kind: 'night', night: 1 }),
        'bad-moon-rising',
      );
      const plan = buildNightPlan(s, BAD_MOON_RISING, 1);
      const pick = plan.find(
        (step) => step.actorIds[0] === 'fin' && stepBehaviour(step, 1)?.kind === 'choose',
      );
      expect(pick).toBeDefined();
      expect(planIds(s).indexOf(pick!.id)).toBeLessThan(planIds(s).indexOf('pukka'));
      expect(planIds(s).includes('lunatic')).toBe(size >= 7);
      const after = complete(s, pick!.id, [], { kind: 'choice', playerIds: ['ben'] });
      const told = buildNightPlan(after, BAD_MOON_RISING, 1).find(
        (step) => step.kind === 'told' && step.message?.includes('Ben'),
      );
      expect(told?.actorIds).toEqual(['eve']);
      expect(planIds(after).indexOf(told!.id)).toBeLessThan(planIds(after).indexOf('pukka'));
      expect(abilityWorks(after, 'ben')).toBe(true);
    }
  });

  it('a drunk Po can charge, keeps the charge while exorcised, then resolves attacks up to the Goon', () => {
    const n2 = atNight(2, { 3: 'exorcist', 5: 'po' }, [{ ...poison('eve'), expires: 'dusk' }]);
    const n3 = complete(
      nextNight(complete(n2, 'po', [], { kind: 'declined' }), 3),
      'exorcist',
      [],
      { kind: 'choice', playerIds: ['eve'] },
    );
    expect(buildNightPlan(n3, BAD_MOON_RISING, 3).find((s) => s.id === 'po')?.asleep).toBe(true);
    const n4 = nextNight(complete(n3, 'po', [], { kind: 'done' }), 4);
    expect(chooseCount(behaviour('po', 'choose'), ctxFor(n4, 'eve'))).toBe(3);
    const after = apply(n4, ...chooses(n4, 'po', 'eve', ['ann', 'fin', 'ivy']).outcome.events);
    expect(['ann', 'fin', 'ivy'].map((id) => after.players[id]!.alive)).toEqual([
      false,
      true,
      true,
    ]);
    expect(alignmentOf(after.players.fin!)).toBe('evil');
  });

  it('a failed Po attack does not charge, nor does an executed corpse silence the Zombuul', () => {
    const po = atNight(2, { 5: 'po' });
    const after = nextNight(
      complete(po, 'po', chooses(po, 'po', 'eve', ['ben']).outcome.events, {
        kind: 'choice',
        playerIds: ['ben'],
      }),
      3,
    );
    expect(chooseCount(behaviour('po', 'choose'), ctxFor(after, 'eve'))).toBe(1);
    const day = apply(
      atNight(1),
      { type: 'PlayerDied', playerId: 'ben', cause: 'demon' },
      { type: 'DawnReached', night: 1 },
    );
    const night = apply(day, ...act(day, { kind: 'execute', playerId: 'ben' }).events, {
      type: 'NightStarted',
      night: 2,
    });
    expect(planIds(night)).toContain('zombuul');
  });

  it('a Shabaloth regurgitation is decided before new attacks, even when the first new target is the Goon', () => {
    const n2 = atNight(2, { 3: 'exorcist', 5: 'shabaloth' }, [
      { type: 'PlayerDied', playerId: 'cat', cause: 'other' },
    ]);
    const n3 = nextNight(
      complete(n2, 'shabaloth', chooses(n2, 'shabaloth', 'eve', ['ann', 'cat']).outcome.events, {
        kind: 'choice',
        playerIds: ['ann', 'cat'],
      }),
      3,
    );
    const plan = buildNightPlan(n3, BAD_MOON_RISING, 3);
    const back = plan.find(
      (step) => step.actorIds[0] === 'eve' && stepBehaviour(step, 3)?.kind === 'decide',
    );
    expect(back).toBeDefined();
    expect(planIds(n3).indexOf(back!.id)).toBeLessThan(planIds(n3).indexOf('shabaloth'));
    const decide = stepBehaviour(back!, 3)!;
    if (decide.kind !== 'decide') throw new Error('missing regurgitation');
    const ctx = ctxFor(n3, 'eve');
    expect(decide.decisions(ctx, {})[0]?.options.map((o) => o.value)).toEqual([
      'ann',
      'cat',
      'none',
    ]);
    const returned = complete(n3, back!.id, decide.resolve(ctx, { regurgitate: 'cat' }).events, {
      kind: 'choice',
      playerIds: ['cat'],
    });
    expect(returned.players.cat!.alive).toBe(true);
    expect(planIds(returned)).not.toContain('exorcist');
    const attack = chooses(returned, 'shabaloth', 'eve', ['fin', 'cat']);
    expect(attack.decisions).toEqual([]);
    expect(apply(returned, ...attack.outcome.events).players.cat!.alive).toBe(true);
  });

  it('a Professor revival does not replay turns that already passed, but grants a later Chambermaid her turn', () => {
    const s = atNight(2, { 1: 'professor' }, [
      { type: 'PlayerDied', playerId: 'ben', cause: 'other' },
      { type: 'PlayerDied', playerId: 'cat', cause: 'other' },
    ]);
    for (const id of ['ben', 'cat']) {
      const after = complete(s, 'professor', chooses(s, 'professor', 'ann', [id]).outcome.events, {
        kind: 'choice',
        playerIds: [id],
      });
      expect(after.players[id]!.alive).toBe(true);
      expect(planIds(after).includes('sailor')).toBe(false);
      expect(planIds(after).includes('chambermaid')).toBe(id === 'cat');
    }
  });
});

describe('protection from death', () => {
  it('Tea Lady: both alive neighbours good, so they can’t die (even executed)', () => {
    // Gus (Tea Lady) sits between Fin (Goon, good) and Hal: make Hal good.
    const state = atDay(1, { 8: 'professor' });
    expect(killPlayer(state, 'fin', 'demon', {}, newId).died).toBe(false);
    const executed = act(state, { kind: 'execute', playerId: 'hal' });
    const day = apply(state, ...executed.events);
    expect(day.players.hal!.alive).toBe(true);
    expect(executionOn(day, 1)).toBeDefined();
    // With an evil neighbour, no protection.
    expect(killPlayer(atDay(1), 'fin', 'demon', {}, newId).died).toBe(true);
  });

  it('the Assassin ignores all protection', () => {
    const state = atNight(2, { 8: 'professor' });
    expect(killPlayer(state, 'fin', 'assassin', {}, newId).died).toBe(true);
    expect(killPlayer(state, 'jo', 'assassin', {}, newId).died).toBe(true);
  });

  it('Fool: the first death doesn’t happen (used up), the second does; drunk, they die', () => {
    let state = atNight(2);
    const first = killPlayer(state, 'jo', 'demon', {}, newId);
    expect(first.died).toBe(false);
    state = apply(state, ...first.events);
    expect(killPlayer(state, 'jo', 'demon', {}, newId).died).toBe(true);
    const drunk = atNight(2, {}, [poison('jo')]);
    expect(killPlayer(drunk, 'jo', 'demon', {}, newId).died).toBe(true);
  });

  it('Sailor: can’t die while sober, even executed; drunk, they can', () => {
    const state = atDay(1);
    expect(apply(state, ...executePlayer(state, 'ben', {}, newId).events).players.ben!.alive).toBe(
      true,
    );
    const drunk = atDay(1, {}, [poison('ben')]);
    expect(apply(drunk, ...executePlayer(drunk, 'ben', {}, newId).events).players.ben!.alive).toBe(
      false,
    );
  });

  it('Innkeeper: 2 safe tonight, ★ 1 of them drunk', () => {
    const state = atNight(2);
    const ask = chooses(state, 'innkeeper', 'ivy', ['ann', 'cat']);
    expect(ask.decisions[0]?.id).toBe('drunk');
    const done = apply(
      state,
      ...chooses(state, 'innkeeper', 'ivy', ['ann', 'cat'], { drunk: 'cat' }).outcome.events,
    );
    expect(abilityWorks(done, 'cat')).toBe(false);
    expect(killPlayer(done, 'ann', 'demon', {}, newId).died).toBe(false);
  });

  it("Devil's Advocate: the chosen player survives tomorrow's execution", () => {
    let state = atNight(2, { 4: 'devilsadvocate' });
    state = apply(state, ...chooses(state, 'devilsadvocate', 'dan', ['cat']).outcome.events);
    state = apply(state, { type: 'DawnReached', night: 2 });
    const day = apply(state, ...act(state, { kind: 'execute', playerId: 'cat' }).events);
    expect(day.players.cat!.alive).toBe(true);
    expect(executionOn(day, 2)).toBeDefined();
  });

  it('★ Pacifist: you decide whether an executed good player dies', () => {
    const state = atDay(1, { 3: 'pacifist' });
    expect(act(state, { kind: 'execute', playerId: 'ann' }).decisions.map((d) => d.id)).toEqual([
      'pacifist',
    ]);
    const spared = act(state, { kind: 'execute', playerId: 'ann' }, { pacifist: 'no' });
    expect(apply(state, ...spared.events).players.ann!.alive).toBe(true);
  });
});

describe('Zombuul', () => {
  it('the apparently dead Zombuul is skipped by both neighbour checks', () => {
    const tea = atDay(1, { 4: 'gossip', 6: 'tealady', 7: 'professor' }, [
      { type: 'PlayerSeemedToDie', playerId: 'eve', cause: 'execution' },
    ]);
    expect(killPlayer(tea, 'dan', 'other', {}, newId).died).toBe(false);
    const mixed = atNight(2, { 4: 'gossip', 6: 'empath', 7: 'professor' }, [
      { type: 'PlayerSeemedToDie', playerId: 'eve', cause: 'execution' },
    ]);
    expect(behaviour('empath', 'number').answer(ctxFor(mixed, 'fin')).truth).toBe(0);
  });

  it('the Chambermaid needs two others who appear alive and the Moonchild cannot choose an apparently dead player', () => {
    const day = atDay(1, { 6: 'moonchild' }, [
      { type: 'PlayerSeemedToDie', playerId: 'eve', cause: 'execution' },
      { type: 'PlayerDied', playerId: 'fin', cause: 'other' },
    ]);
    expect(
      act(day, { kind: 'moonchild', moonchildId: 'fin', chosenId: 'eve' }).blocked,
    ).toBeTruthy();
    const last = buildGame(
      [
        ['Ann', 'chambermaid'],
        ['Ben', 'fool'],
        ['Cat', 'zombuul'],
      ],
      [
        ...until({ kind: 'night', night: 2 }),
        { type: 'PlayerSeemedToDie', playerId: 'cat', cause: 'execution' },
      ],
      'bad-moon-rising',
    );
    expect(buildNightPlan(last, BAD_MOON_RISING, 2).some((s) => s.id === 'chambermaid')).toBe(
      false,
    );
  });

  it('the first death: alive but registers as dead, and the game goes on; the second is real', () => {
    const state = atDay(1);
    const first = act(state, { kind: 'execute', playerId: 'eve' });
    const day = apply(state, ...first.events);
    expect(day.players.eve).toMatchObject({ alive: true, registersDead: true });
    expect(detectWin(day)).toBeNull();
    expect(first.win).toBeNull();
    const later = apply(day, { type: 'NightStarted', night: 2 }, { type: 'DawnReached', night: 2 });
    const second = act(later, { kind: 'execute', playerId: 'eve' });
    expect(second.win?.winner).toBe('good');
  });

  it('only wakes after a day when nobody died', () => {
    expect(planIds(atNight(2))).toContain('zombuul');
    const died = atDay(1, {}, [{ type: 'Executed', playerId: 'ann' }]);
    expect(planIds(apply(died, { type: 'NightStarted', night: 2 }))).not.toContain('zombuul');
  });
});

describe('Pukka', () => {
  it('poisons on night 1; the poisoned player dies at its next step, then is healthy', () => {
    let state = atNight(1, { 5: 'pukka' });
    expect(planIds(state)).toContain('pukka');
    state = apply(state, ...chooses(state, 'pukka', 'eve', ['cat']).outcome.events);
    expect(abilityWorks(state, 'cat')).toBe(false);
    state = apply(state, { type: 'DawnReached', night: 1 }, { type: 'NightStarted', night: 2 });
    const night2 = chooses(state, 'pukka', 'eve', ['ann']).outcome;
    state = apply(state, ...night2.events);
    expect(state.players.cat!.alive).toBe(false);
    expect(abilityWorks(state, 'ann')).toBe(false);
  });

  it('while the Pukka is drunk, the poisoned player doesn’t die', () => {
    let state = atNight(1, { 5: 'pukka' });
    state = apply(state, ...chooses(state, 'pukka', 'eve', ['cat']).outcome.events);
    state = apply(
      state,
      { type: 'DawnReached', night: 1 },
      { type: 'NightStarted', night: 2 },
      { ...poison('eve'), reminderId: 'eve-p', sourceCharacterId: 'snakecharmer' },
    );
    state = apply(state, ...chooses(state, 'pukka', 'eve', ['ann']).outcome.events);
    expect(state.players.cat!.alive).toBe(true);
  });
});

describe('Shabaloth', () => {
  it('never brings back a player who survived the attack then left the game', () => {
    const n2 = atNight(2, { 5: 'shabaloth', 9: 'professor' });
    const hits = ['ann', 'jo'];
    const attack = chooses(n2, 'shabaloth', 'eve', hits).outcome;
    const day = apply(
      complete(n2, 'shabaloth', attack.events, { kind: 'choice', playerIds: hits }),
      { type: 'DawnReached', night: 2 },
    );
    expect(day.players.jo!.alive).toBe(true);
    const left = act(day, { kind: 'leave', playerId: 'jo' });
    const night = apply(day, ...left.events, { type: 'NightStarted', night: 3 });
    expect(night.players.jo!.alive).toBe(false);
    const opts = chooses(night, 'shabaloth', 'eve', ['ben', 'cat']).decisions[0]!;
    expect(opts.options.map((o) => o.value)).toEqual(['ann', 'none']);
    const oldPick = chooses(night, 'shabaloth', 'eve', ['ben', 'cat'], { regurgitate: 'jo' });
    expect(oldPick.outcome.events.some((e) => e.type === 'PlayerResurrected')).toBe(false);
    expect(
      planIds(apply(night, { type: 'PlayerResurrected', playerId: 'ann', cause: 'professor' })),
    ).not.toContain('before-turn-shabaloth');
  });
  it('rejects an old Professor target who has left without spending the use', () => {
    const s = atNight(2, { 9: 'professor' }, [
      { type: 'PlayerDied', playerId: 'jo', cause: 'left' },
    ]);
    const ctx = ctxFor(s, 'ivy'),
      b = behaviour('professor', 'choose');
    expect(nightPicker(ctx, b, []).allowed('jo')).toBe(false);
    expect(changedTonight(ctx, b, ['jo'])).toEqual(['jo']);
    expect(changedTonightNote(ctx, ['jo'])).toContain('left the game');
    expect(chooses(s, 'professor', 'ivy', ['jo']).outcome.events).toEqual([]);
  });
  it('kills 2, and ★ may regurgitate one of them the next night', () => {
    let state = atNight(2, { 5: 'shabaloth', 10: 'professor' });
    const kill = chooses(state, 'shabaloth', 'eve', ['ann', 'cat']).outcome;
    state = complete(state, 'shabaloth', kill.events, {
      kind: 'choice',
      playerIds: ['ann', 'cat'],
    });
    expect(state.players.ann!.alive).toBe(false);
    expect(state.players.cat!.alive).toBe(false);
    state = apply(state, { type: 'DawnReached', night: 2 }, { type: 'NightStarted', night: 3 });
    const ask = chooses(state, 'shabaloth', 'eve', ['ben', 'gus']);
    expect(ask.decisions[0]).toMatchObject({ id: 'regurgitate' });
    const night3 = chooses(state, 'shabaloth', 'eve', ['ben', 'jo'], {
      regurgitate: 'ann',
    }).outcome;
    state = apply(state, ...night3.events);
    expect(state.players.ann!.alive).toBe(true);
    expect(state.players.ben!.alive).toBe(true); // the Sailor can't die
  });
});

describe('Po', () => {
  it('choosing no-one charges it: next time it chooses 3', () => {
    let state = atNight(2, { 5: 'po' });
    const po = behaviour('po', 'choose');
    expect(chooseCount(po, ctxFor(state, 'eve'))).toBe(1);
    state = complete(state, 'po', [], { kind: 'declined' });
    state = apply(state, { type: 'DawnReached', night: 2 }, { type: 'NightStarted', night: 3 });
    expect(chooseCount(po, ctxFor(state, 'eve'))).toBe(3);
  });
});

describe('Exorcist', () => {
  it('the chosen Demon is told who the Exorcist is and doesn’t wake; the Pukka’s victim still dies', () => {
    let state = atNight(1, { 3: 'exorcist', 5: 'pukka' });
    state = apply(state, ...chooses(state, 'pukka', 'eve', ['ann']).outcome.events);
    state = apply(state, { type: 'DawnReached', night: 1 }, { type: 'NightStarted', night: 2 });
    state = complete(state, 'exorcist', [], { kind: 'choice', playerIds: ['eve'] });
    const plan = buildNightPlan(state, BAD_MOON_RISING, 2);
    expect(plan.find((s) => s.id === 'pukka')?.asleep).toBe(true);
    expect(plan.find((s) => s.id === 'exorcist-told')?.actorIds).toEqual(['eve']);
    const pukka = behaviour('pukka', 'choose');
    const asleep = pukka.asleep!.resolve(ctxFor(state, 'eve'), {});
    expect(apply(state, ...asleep.events).players.ann!.alive).toBe(false);
  });
});

describe('Goon', () => {
  it('the first chooser is drunk (their ability fails) and the Goon turns to their side', () => {
    let state = atNight(2);
    const kill = chooses(state, 'zombuul', 'eve', ['fin']).outcome;
    state = apply(state, ...kill.events);
    expect(state.players.fin!.alive).toBe(true);
    expect(alignmentOf(state.players.fin!)).toBe('evil');
    expect(abilityWorks(state, 'eve')).toBe(false);
    // The next player to choose the Goon tonight isn't affected.
    const second = chooses(state, 'innkeeper', 'ivy', ['fin', 'ann'], { drunk: 'ann' }).outcome;
    expect(second.events.some((e) => e.type === 'AlignmentChanged')).toBe(false);
  });
});

describe('Lunatic', () => {
  it('wakes before the Demon; the Demon is told who they chose', () => {
    let state = atNight(2, { 6: 'lunatic' });
    expect(planIds(state).indexOf('lunatic')).toBeLessThan(planIds(state).indexOf('zombuul'));
    const lunatic = chooses(state, 'lunatic', 'fin', ['ann']).outcome;
    expect(lunatic.events).toEqual([]);
    state = complete(state, 'lunatic', lunatic.events, { kind: 'choice', playerIds: ['ann'] });
    const told = buildNightPlan(state, BAD_MOON_RISING, 2).find((s) => s.id === 'lunatic-told');
    expect(told?.actorIds).toEqual(['eve']);
    expect(told?.message).toContain('Ann');
  });

  it('gets made-up Demon info on night 1', () => {
    const state = atNight(1, { 6: 'lunatic' });
    expect(planIds(state)).toContain('lunatic');
    expect(behaviour('lunatic', 'fakeDemonInfo', 1).minions(ctxFor(state, 'fin'))).toBe(2);
  });
});

describe('Mastermind', () => {
  it('executing the last Demon at three gives the final two an extra day, with or without Travellers', () => {
    for (const visitors of [[], [['Ted', 'thief', 'good'] as SeatSpec]]) {
      const state = buildGame(
        [['Eve', 'po'], ['Max', 'mastermind'], ['Jo', 'fool'], ...visitors],
        until({ kind: 'day', day: 1 }),
        'bad-moon-rising',
      );
      const execution = act(state, { kind: 'execute', playerId: 'eve' });
      expect(execution.win).toBeNull();
      const night = apply(state, ...execution.events, { type: 'NightStarted', night: 2 });
      expect(detectWin(night)).toBeNull();
      expect(planIds(night)).not.toContain('po');
      const day = apply(night, { type: 'DawnReached', night: 2 });
      expect(detectWin(day)).toBeNull();
      expect(duskWin(day, 2)?.winner).toBe('good');
      expect(act(day, { kind: 'execute', playerId: 'max' }).win?.winner).toBe('good');
      const spared = act(day, { kind: 'execute', playerId: 'jo' });
      expect(apply(day, ...spared.events).players.jo?.alive).toBe(true);
      expect(spared.win?.winner).toBe('evil');
    }
  });
  it('the extra day only starts when the execution would otherwise end the game', () => {
    const state = atDay(1, { 4: 'eviltwin', 5: 'po', 8: 'mastermind' }, [
      { type: 'TwinChosen', playerId: 'ann' },
    ]);
    const execution = act(state, { kind: 'execute', playerId: 'eve' });
    expect(execution.win).toBeNull();
    expect(apply(state, ...execution.events).mastermind).toBeNull();
  });
  it('the Zombuul must really die before the extra day starts', () => {
    const day = buildGame(
      [
        ['Eve', 'zombuul'],
        ['Max', 'mastermind'],
        ['Jo', 'fool'],
      ],
      until({ kind: 'day', day: 1 }),
      'bad-moon-rising',
    );
    const first = apply(day, ...act(day, { kind: 'execute', playerId: 'eve' }).events);
    expect(first.mastermind).toBeNull();
    const tomorrow = apply(
      first,
      { type: 'NightStarted', night: 2 },
      { type: 'DawnReached', night: 2 },
    );
    const second = act(tomorrow, { kind: 'execute', playerId: 'eve' });
    expect(second.win).toBeNull();
    expect(apply(tomorrow, ...second.events).mastermind).toEqual({ day: 2, holders: ['max'] });
  });
  it('the Demon’s execution doesn’t end the game; the next day decides', () => {
    const state = atDay(1, { 8: 'mastermind', 5: 'po' });
    const executed = act(state, { kind: 'execute', playerId: 'eve' });
    expect(executed.win).toBeNull();
    let day = apply(state, ...executed.events);
    expect(day.mastermind).toEqual({ day: 1, holders: ['hal'] });
    expect(detectWin(day)).toBeNull();
    day = apply(day, { type: 'NightStarted', night: 2 }, { type: 'DawnReached', night: 2 });
    expect(act(day, { kind: 'execute', playerId: 'ann' }).win?.winner).toBe('evil');
    expect(act(day, { kind: 'execute', playerId: 'dan' }).win?.winner).toBe('good');
    expect(duskWin(day, 2)?.winner).toBe('good');
  });
});

describe('Minstrel', () => {
  it('a Minion executed: everyone else (not Travellers) is drunk until dusk tomorrow', () => {
    let state = atDay(1, { 3: 'minstrel' });
    state = apply(state, ...act(state, { kind: 'execute', playerId: 'dan' }).events);
    expect(abilityWorks(state, 'ann')).toBe(false);
    expect(abilityWorks(state, 'cat')).toBe(true);
    state = apply(state, { type: 'NightStarted', night: 2 }, { type: 'DawnReached', night: 2 });
    expect(abilityWorks(state, 'ann')).toBe(false);
    state = apply(state, { type: 'NightStarted', night: 3 });
    expect(abilityWorks(state, 'ann')).toBe(true);
  });
});

describe('Grandmother', () => {
  it('if the Demon kills the grandchild, the Grandmother dies too (not by execution)', () => {
    let state = atNight(1);
    state = apply(state, {
      type: 'NightStepCompleted',
      night: 1,
      stepId: 'grandmother',
      result: { kind: 'players', playerIds: ['cat'] },
    });
    state = apply(state, { type: 'DawnReached', night: 1 }, { type: 'NightStarted', night: 2 });
    const kill = chooses(state, 'zombuul', 'eve', ['cat']).outcome;
    expect(apply(state, ...kill.events).players.ann!.alive).toBe(false);
    const day = apply(state, { type: 'DawnReached', night: 2 });
    const executed = apply(day, ...act(day, { kind: 'execute', playerId: 'cat' }).events);
    expect(executed.players.ann!.alive).toBe(true);
  });
});

describe('Courtier', () => {
  it('the chosen character is drunk for 3 nights and 3 days', () => {
    let state = atNight(1, { 3: 'courtier' });
    state = apply(state, ...chooses(state, 'courtier', 'cat', [], {}, 'innkeeper').outcome.events);
    for (let n = 1; n <= 3; n++) {
      expect(abilityWorks(state, 'ivy')).toBe(false);
      state = apply(state, { type: 'DawnReached', night: n });
      expect(abilityWorks(state, 'ivy')).toBe(false);
      state = apply(state, { type: 'NightStarted', night: n + 1 });
    }
    expect(abilityWorks(state, 'ivy')).toBe(true);
  });
});

describe('Professor', () => {
  it('brings back a dead Townsfolk with their ability; a non-Townsfolk stays dead', () => {
    let state = atNight(2, { 3: 'professor' }, [
      { type: 'PlayerDied', playerId: 'ivy', cause: 'other' },
      { type: 'PlayerDied', playerId: 'fin', cause: 'other' },
    ]);
    const back = chooses(state, 'professor', 'cat', ['ivy']).outcome;
    expect(apply(state, ...back.events).players.ivy!.alive).toBe(true);
    state = apply(state, ...chooses(state, 'professor', 'cat', ['fin']).outcome.events);
    expect(state.players.fin!.alive).toBe(false);
  });
});

describe('Gossip, Moonchild, Godfather', () => {
  it('★ Gossip: a true statement means you choose who dies tonight', () => {
    const state = apply(
      atDay(1, { 3: 'gossip' }),
      { type: 'DayFlagSet', flag: 'gossipTrue', value: true },
      { type: 'NightStarted', night: 2 },
    );
    expect(planIds(state)).toContain('gossip');
    const gossip = behaviour('gossip', 'decide');
    const outcome = gossip.resolve(ctxFor(state, 'cat'), { victim: 'ann' });
    expect(apply(state, ...outcome.events).players.ann!.alive).toBe(false);
  });

  it('Moonchild: a good chosen player dies that night', () => {
    let state = atDay(1, { 6: 'moonchild' }, [{ type: 'Executed', playerId: 'fin' }]);
    state = apply(
      state,
      ...act(state, { kind: 'moonchild', moonchildId: 'fin', chosenId: 'cat' }).events,
    );
    state = apply(state, { type: 'NightStarted', night: 2 });
    expect(planIds(state)).toContain('moonchild');
    const outcome = behaviour('moonchild', 'decide').resolve(ctxFor(state, 'fin'), {});
    expect(apply(state, ...outcome.events).players.cat!.alive).toBe(false);
  });

  it('Godfather: wakes to kill only after an Outsider died today', () => {
    expect(planIds(atNight(2))).not.toContain('godfather');
    const died = atDay(1, { 6: 'moonchild' }, [{ type: 'Executed', playerId: 'fin' }]);
    expect(planIds(apply(died, { type: 'NightStarted', night: 2 }))).toContain('godfather');
  });
});

describe('info and choices', () => {
  it('counts the Goon waking on a team change only on that night, unless Tor keeps it secret', () => {
    for (const tor of [false, true]) {
      const n = game({ 5: 'po' }, [
        ...(tor ? [{ type: 'StorytellerCharacterAdded', characterId: 'tor' } as const] : []),
        ...until({ kind: 'night', night: 2 }),
      ]);
      const hit = chooses(n, 'po', 'eve', ['fin']).outcome;
      const turned = complete(n, 'po', hit.events, { kind: 'choice', playerIds: ['fin'] });
      const count = (s: GameState) =>
        chooses(s, 'chambermaid', 'cat', ['fin', 'jo']).outcome.number?.truth;
      expect(count(turned)).toBe(tor ? 0 : 1);
      const later = apply(
        turned,
        { type: 'DawnReached', night: 2 },
        { type: 'NightStarted', night: 3 },
      );
      const same = complete(later, 'po', chooses(later, 'po', 'eve', ['fin']).outcome.events, {
        kind: 'choice',
        playerIds: ['fin'],
      });
      expect(count(same)).toBe(0);
    }
  });

  it('shows the right reference count when the Chambermaid herself turns the Goon', () => {
    const day = atDay(1, {}, [
      { type: 'AlignmentChanged', playerId: 'fin', alignment: 'evil', cause: 'goon' },
    ]);
    const n = apply(day, { type: 'NightStarted', night: 2 });
    expect(chooses(n, 'chambermaid', 'cat', ['fin', 'jo']).outcome.number).toMatchObject({
      truth: null,
      reference: 1,
    });
  });

  it('a resurrected Grandmother gets a new starting clue and the Fibbin stays spent', () => {
    const state = atNight(2, { 8: 'professor' }, [
      {
        type: 'ReminderAdded',
        reminderId: 'fib',
        sourcePlayerId: null,
        sourceCharacterId: 'fibbin',
        playerId: 'ann',
        expires: 'never',
        label: 'No Ability',
      },
      { type: 'PlayerDied', playerId: 'ann', cause: 'other' },
    ]);
    const outcome = chooses(state, 'professor', 'hal', ['ann']).outcome;
    const back = complete(state, 'professor', outcome.events, {
      kind: 'choice',
      playerIds: ['ann'],
    });
    expect(back.players.ann?.alive).toBe(true);
    expect(planIds(back)).toContain('grandmother');
    expect(back.reminders.some((r) => r.id === 'fib')).toBe(true);
  });
  it('Chambermaid counts a shown Godfather card even after a swap, but ignores skipped cards and starting evil info', () => {
    const initial = atNight(1);
    const plan = buildNightPlan(initial, BAD_MOON_RISING, 1);
    const godfather = plan.find((step) => step.id === 'godfather')!;
    expect(wokeForAbility(initial, godfather, 1)).toBe('dan');
    expect(wokeForAbility(initial, godfather, 1, true)).toBeNull();
    expect(
      wokeForAbility(
        initial,
        plan.find((step) => step.id === 'minioninfo')!,
        1,
      ),
    ).toBeNull();
    const shown = apply(
      initial,
      {
        type: 'NightStepCompleted',
        night: 1,
        stepId: 'minioninfo',
        result: { kind: 'done' },
        wokePlayerId: null,
      },
      {
        type: 'NightStepCompleted',
        night: 1,
        stepId: 'godfather',
        result: { kind: 'done' },
        wokePlayerId: 'dan',
      },
      { type: 'CharacterChanged', playerId: 'dan', characterId: 'witch', cause: 'pithag' },
    );
    expect(chooses(shown, 'chambermaid', 'cat', ['dan', 'hal']).outcome.number?.truth).toBe(1);
    const skipped = apply(atNight(1), {
      type: 'NightStepCompleted',
      night: 1,
      stepId: 'godfather',
      result: { kind: 'done' },
      wokePlayerId: null,
    });
    expect(chooses(skipped, 'chambermaid', 'cat', ['dan', 'hal']).outcome.number?.truth).toBe(0);
  });

  it('Chambermaid: how many of the 2 woke tonight for their own ability', () => {
    let state = atNight(2);
    state = complete(state, 'innkeeper', [], { kind: 'choice', playerIds: ['ann', 'jo'] });
    const outcome = chooses(state, 'chambermaid', 'cat', ['ivy', 'ann']).outcome;
    expect(outcome.number?.truth).toBe(1);
  });

  it('Gambler: a wrong guess kills them', () => {
    const state = atNight(2, { 3: 'gambler' });
    const wrong = chooses(state, 'gambler', 'cat', ['eve'], {}, 'po').outcome;
    expect(apply(state, ...wrong.events).players.cat!.alive).toBe(false);
    const right = chooses(state, 'gambler', 'cat', ['eve'], {}, 'zombuul').outcome;
    expect(right.events).toEqual([]);
  });

  it('Sailor: ★ you choose who is drunk', () => {
    const state = atNight(2);
    expect(chooses(state, 'sailor', 'ben', ['ann']).decisions[0]?.id).toBe('drunk');
    expect(characterModule('sailor').night).toBeDefined();
  });
});

describe('choosing at night without knowing what happened earlier tonight ⚠', () => {
  it("the Chambermaid's phone shows the Demon's victim alive; choosing them means choosing again", () => {
    const chambermaid = behaviour('chambermaid', 'choose');
    const state = atNight(2, {}, [{ type: 'PlayerDied', playerId: 'ann', cause: 'demon' }]);
    const ctx = ctxFor(state, 'cat');
    const seen = asSeenBy(state, 'cat');
    expect(seen.players.ann!.alive).toBe(true);
    expect(chambermaid.canChoose!({ ...ctx, state: seen }, 'ann')).toBe(true);
    expect(changedTonight(ctx, chambermaid, ['ann', 'ivy'])).toEqual(['ann']);
    expect(changedTonightNote(ctx, ['ann'])).toBe(
      "Ann died earlier tonight, so Cat can't choose them. Ask Cat to choose again: this tells them Ann is dead.",
    );
    // Asked to choose again, they know: Ann shows as dead and can't be chosen.
    const told = asSeenBy(state, 'cat', ['ann']);
    expect(told.players.ann!.alive).toBe(false);
    expect(chambermaid.canChoose!({ ...ctx, state: told }, 'ann')).toBe(false);
  });

  it('deaths before tonight are known: they show as dead, and other choices stand', () => {
    const state = game({}, [
      ...until({ kind: 'day', day: 1 }),
      { type: 'Executed', playerId: 'ann' },
      { type: 'NightStarted', night: 2 },
    ]);
    expect(asSeenBy(state, 'cat').players.ann!.alive).toBe(false);
    expect(
      changedTonight(ctxFor(state, 'cat'), behaviour('chambermaid', 'choose'), ['ben', 'ivy']),
    ).toEqual([]);
  });

  it("the Professor doesn't know who died tonight, or who came back to life", () => {
    const professor = behaviour('professor', 'choose', 3);
    // Night 2: the Shabaloth kills Ann and Ivy. Night 3: it brings Ann back, and Gus dies.
    let state = atNight(2, { 3: 'professor', 5: 'shabaloth' });
    const kill = chooses(state, 'shabaloth', 'eve', ['ann', 'ivy']).outcome;
    state = complete(state, 'shabaloth', kill.events, {
      kind: 'choice',
      playerIds: ['ann', 'ivy'],
    });
    state = apply(state, { type: 'DawnReached', night: 2 }, { type: 'NightStarted', night: 3 });
    const night3 = chooses(state, 'shabaloth', 'eve', ['ben', 'jo'], { regurgitate: 'ann' });
    state = apply(state, ...night3.outcome.events, {
      type: 'PlayerDied',
      playerId: 'gus',
      cause: 'demon',
    });
    expect(state.players.ann!.alive).toBe(true);
    const ctx = ctxFor(state, 'cat');
    const seen = { ...ctx, state: asSeenBy(state, 'cat') };
    expect(professor.canChoose!(seen, 'ivy')).toBe(true);
    expect(professor.canChoose!(seen, 'ann')).toBe(true); // still looks dead
    expect(professor.canChoose!(seen, 'gus')).toBe(false); // still looks alive
    expect(changedTonight(ctx, professor, ['ivy'])).toEqual([]);
    expect(changedTonight(ctx, professor, ['ann'])).toEqual(['ann']);
    expect(changedTonightNote(ctx, ['ann'])).toBe(
      "Ann came back to life earlier tonight, so Cat can't choose them. Ask Cat to choose again: this tells them Ann is alive.",
    );
  });

  it('the Zombuul that seemed to die looks dead to everyone: a dead player to choose, not a living one', () => {
    const day = atDay(1, { 1: 'chambermaid', 3: 'professor' });
    const state = apply(day, ...act(day, { kind: 'execute', playerId: 'eve' }).events, {
      type: 'NightStarted',
      night: 2,
    });
    const professor = behaviour('professor', 'choose');
    const chambermaid = behaviour('chambermaid', 'choose');
    expect(
      professor.canChoose!({ ...ctxFor(state, 'cat'), state: asSeenBy(state, 'cat') }, 'eve'),
    ).toBe(true);
    expect(changedTonight(ctxFor(state, 'cat'), professor, ['eve'])).toEqual([]);
    expect(
      chambermaid.canChoose!({ ...ctxFor(state, 'ann'), state: asSeenBy(state, 'ann') }, 'eve'),
    ).toBe(false);
  });
});

describe('BMR table reports', () => {
  it('a Sailor-drunk Grandmother survives a real Demon kill and gets a private explanation', () => {
    const first = apply(atNight(1, { 5: 'po' }), {
      type: 'NightStepCompleted',
      night: 1,
      stepId: 'grandmother',
      result: { kind: 'players', playerIds: ['cat'] },
    });
    const n = apply(first, { type: 'DawnReached', night: 1 }, { type: 'NightStarted', night: 2 });
    const drunk = apply(
      n,
      ...chooses(n, 'sailor', 'ben', ['ann'], { drunk: 'ann' }).outcome.events,
    );
    expect(abilityWorks(drunk, 'ann')).toBe(false);
    const attack = chooses(drunk, 'po', 'eve', ['cat']).outcome;
    expect(apply(drunk, ...attack.events).deaths.map((d) => d.playerId)).toEqual(['cat']);
    expect(attack.summary).toMatch(/Grandmother.*drunk/);
  });
  it('checks the Courtier’s drink at the exact Shabaloth hit, never retroactively', () => {
    const n = atNight(1, { 2: 'courtier', 5: 'shabaloth' }, [
      {
        type: 'NightStepCompleted',
        night: 1,
        stepId: 'grandmother',
        result: { kind: 'players', playerIds: ['cat'] },
      },
      { type: 'DawnReached', night: 1 },
      { type: 'NightStarted', night: 2 },
    ]);
    const drunk = apply(n, ...chooses(n, 'courtier', 'ben', [], {}, 'grandmother').outcome.events);
    expect(abilityWorks(drunk, 'ann')).toBe(false);
    const attack = (order: string[]) =>
      apply(drunk, ...chooses(drunk, 'shabaloth', 'eve', order).outcome.events).deaths.map(
        (d) => d.playerId,
      );
    expect(attack(['cat', 'ben'])).toEqual(['cat', 'ben']);
    expect(attack(['ben', 'cat'])).toEqual(['ben', 'cat', 'ann']);
  });
  it('keeps the Godfather’s second wake after a Sailor can disable the clue', () => {
    const n = atNight(1, { 5: 'po' });
    const plan = buildNightPlan(n, BAD_MOON_RISING, 1);
    const ids = plan.map((s) => s.id);
    expect(
      ids.filter((i) => ['minioninfo', 'demoninfo', 'sailor', 'godfather'].includes(i)),
    ).toEqual(['minioninfo', 'demoninfo', 'sailor', 'godfather']);
    const drunk = apply(
      n,
      ...chooses(n, 'sailor', 'ben', ['dan'], { drunk: 'dan' }).outcome.events,
    );
    expect(behaviour('godfather', 'show', 1).card(ctxFor(drunk, 'dan')).selection?.ready).toBe(
      false,
    );
    expect(
      stepNotices(
        n,
        plan.find((s) => s.id === 'minioninfo')!,
        1,
        newId,
      )
        .map((n) => n.text)
        .join(' '),
    ).toContain('Godfather');
  });
  it('alerts the host at dawn 4, keeps the Moonchild visible until recorded and resolves the choice on night 5', () => {
    const n = atNight(4, { 5: 'po', 6: 'moonchild' });
    const dead = complete(n, 'po', chooses(n, 'po', 'eve', ['fin']).outcome.events, {
      kind: 'choice',
      playerIds: ['fin'],
    });
    const dawn = nightVisits(dead, BAD_MOON_RISING, 4).at(-1)!;
    const day = apply(dead, { type: 'DawnReached', night: 4 });
    expect(dayActors(day).moonchild?.id).toBe('fin');
    const p = act(day, { kind: 'moonchild', moonchildId: 'fin', chosenId: 'cat' });
    const picked = apply(day, ...p.events);
    const next = apply(picked, { type: 'NightStarted', night: 5 });
    const step = nightVisits(next, BAD_MOON_RISING, 5).find((s) => s.characterId === 'moonchild')!;
    expect(step.actorIds).toEqual(['fin']);
    const kill = behaviour('moonchild', 'decide', 5).resolve(ctxFor(next, 'fin'), {});
    expect(apply(next, ...kill.events).players.cat!.alive).toBe(false);
    expect(stepNotices(dead, dawn, 4, newId).some((n) => n.text.includes('Moonchild'))).toBe(true);
    expect(
      dayNotices(day).some((n) => n.act?.kind === 'moonchild' && n.act.actorId === 'fin'),
    ).toBe(true);
    expect(dayNotices(picked).some((n) => n.act?.kind === 'moonchild')).toBe(false);
  });
  it('allows a Tinker death on night one or after passing their slot, respects protection and keeps the next turn', () => {
    const first = atNight(1, { 3: 'tinker' });
    const attempt = (s: GameState) => proposeTinkerDeath(s, 'cat', {}, newId);
    expect(nightTinkers(first).map((p) => p.id)).toEqual(['cat']);
    const dead = apply(first, ...attempt(first).events);
    expect(dead.players.cat!.alive).toBe(false);
    expect(nightTinkers(dead)).toEqual([]);
    expect(planIds(dead)).not.toContain('tinker');
    expect(attempt(first).events.some((e) => e.type === 'NightStepCompleted')).toBe(false);
    expect(attempt(apply(first, poison('cat'))).blocked).toContain('poisoned');
    const n = atNight(2, { 3: 'tinker' });
    const safe = apply(
      n,
      ...chooses(n, 'innkeeper', 'ivy', ['ann', 'cat'], { drunk: 'ann' }).outcome.events,
    );
    expect(attempt(safe).events).toEqual([]);
    expect(attempt(safe).lines[0]?.text).toContain('Innkeeper');
    const passed = complete(n, 'tinker', [], { kind: 'done' });
    expect(apply(passed, ...attempt(passed).events).players.cat!.alive).toBe(false);
    expect(attempt(atNight(2)).blocked).toBeTruthy();
    const three = buildGame(
      [
        ['Ann', 'po'],
        ['Ben', 'gambler'],
        ['Cat', 'tinker'],
      ],
      until({ kind: 'night', night: 2 }),
      BAD_MOON_RISING.id,
    );
    expect(attempt(three).win?.winner).toBe('evil');
  });
  it('only creates new Goon visits for a real signal, including a switch back to good', () => {
    const n = atNight(2, { 5: 'po' }, [
      { type: 'AlignmentChanged', playerId: 'fin', alignment: 'evil', cause: 'goon' },
    ]);
    const old = complete(n, 'po', [], { kind: 'done' });
    expect(nightVisits(old, BAD_MOON_RISING, 2).some((s) => s.newTeam)).toBe(false);
    const next = apply(old, { type: 'DawnReached', night: 2 }, { type: 'NightStarted', night: 3 });
    const after = complete(next, 'sailor', chooses(next, 'sailor', 'ben', ['fin']).outcome.events, {
      kind: 'choice',
      playerIds: ['fin'],
    });
    expect(
      nightVisits(after, BAD_MOON_RISING, 3)
        .filter((s) => s.newTeam)
        .map((s) => s.newTeam),
    ).toEqual(['good']);
  });
  it('adds one private Goon turn after a team change and advances past it on confirmation', () => {
    const n = atNight(2, { 5: 'po' });
    const step = (state: GameState) => nightVisits(state, BAD_MOON_RISING, 2);
    const after = complete(n, 'po', chooses(n, 'po', 'eve', ['fin']).outcome.events, {
      kind: 'choice',
      playerIds: ['fin'],
    });
    const plan = step(after);
    const wake = plan[plan.findIndex((s) => s.id === 'po') + 1]!;
    expect(wake).toMatchObject({
      kind: 'told',
      characterId: 'goon',
      actorIds: ['fin'],
      newTeam: 'evil',
    });
    expect(
      step(complete(after, wake.id, [], { kind: 'done' })).filter((s) => s.characterId === 'goon'),
    ).toHaveLength(1);
    const same = complete(n, 'sailor', chooses(n, 'sailor', 'ben', ['fin']).outcome.events, {
      kind: 'choice',
      playerIds: ['fin'],
    });
    expect(step(same).some((s) => s.characterId === 'goon')).toBe(false);
  });
});

describe('The Lunatic, the Exorcist and the real Demon', () => {
  const visits = (state: GameState) => nightVisits(state, BAD_MOON_RISING, nightOf(state));
  const pick = (state: GameState, role: string, actor: string, target: string) =>
    complete(state, role, chooses(state, role, actor, [target]).outcome.events, {
      kind: 'choice',
      playerIds: [target],
    });
  const demons = ['pukka', 'po', 'shabaloth', 'zombuul'];
  it.each(demons.flatMap((real) => demons.map((pretend) => [real, pretend] as const)))(
    'delivers the Lunatic’s %s-game picks (believing %s) exactly once, with or without an Exorcist hit',
    (real, pretend) => {
      const n = atNight(2, { 3: 'exorcist', 5: real, 6: 'lunatic' }, [
        { type: 'DrunkCharacterChosen', playerId: 'fin', believedCharacterId: pretend },
      ]);
      const picks = pretend === 'shabaloth' ? ['jo', 'ben'] : ['jo'];
      expect(chooseCount(behaviour('lunatic', 'choose', 2), ctxFor(n, 'fin'))).toBe(picks.length);
      const acted = complete(n, 'lunatic', [], { kind: 'choice', playerIds: picks });
      const pending = visits(acted);
      expect(pending.findIndex((s) => s.id === 'exorcist')).toBeLessThan(
        pending.findIndex((s) => s.id === real),
      );
      for (const hit of [true, false]) {
        const checked = pick(acted, 'exorcist', 'cat', hit ? 'eve' : 'ann');
        const plan = visits(checked);
        const combined = plan.filter((s) => s.lunaticInfo?.length);
        expect(combined.map((s) => s.id)).toEqual([hit ? 'exorcist-told' : real]);
        expect(combined[0]).toMatchObject({
          actorIds: ['eve'],
          lunaticInfo: [{ playerId: 'fin', picks }],
        });
        expect(wokeForAbility(checked, combined[0]!, 2)).toBe(hit ? null : 'eve');
        expect(!!plan.find((s) => s.id === real)?.asleep).toBe(hit);
        const done = complete(
          checked,
          combined[0]!.id,
          [],
          hit ? { kind: 'done' } : { kind: 'choice', playerIds: ['ann'] },
        );
        expect(visits(done).some((s) => s.lunaticInfo?.length)).toBe(false);
      }
    },
  );
  it('introduces a small-game Lunatic before the Sailor can hide the later pretend Pukka choice', () => {
    const n = buildGame(
      seats({ 4: 'assassin', 5: 'pukka', 6: 'lunatic' }).slice(0, 6),
      until({ kind: 'night', night: 1 }),
      BAD_MOON_RISING.id,
    );
    const ids = visits(n).map((s) => s.id);
    expect(ids).toContain('meet-lunatic');
    expect(ids.indexOf('meet-lunatic')).toBeLessThan(ids.indexOf('sailor'));
    const met = complete(n, 'meet-lunatic', [], { kind: 'done' });
    const drunk = complete(
      met,
      'sailor',
      chooses(met, 'sailor', 'ben', ['fin'], { drunk: 'fin' }).outcome.events,
      { kind: 'choice', playerIds: ['fin'] },
    );
    const after = complete(drunk, 'lunatic-attack', [], { kind: 'choice', playerIds: ['cat'] });
    expect(visits(after).find((s) => s.id === 'pukka')?.lunaticInfo).toBeUndefined();
    expect(visits(after).some((s) => s.id === 'lunatic-attack-told')).toBe(false);
  });
  it('keeps the introduction before a pretend Pukka can pick a Goon and lose their ability', () => {
    const n = buildGame(
      seats({ 2: 'goon', 5: 'pukka', 6: 'lunatic' }).slice(0, 6),
      until({ kind: 'night', night: 1 }),
      BAD_MOON_RISING.id,
    );
    expect(visits(n).map((s) => s.id)).toContain('meet-lunatic');
    const met = complete(n, 'meet-lunatic', [], { kind: 'done' });
    const pretend = behaviour('lunatic', 'choose', 2);
    const effects = resolveChoice(ctxFor(met, 'fin'), pretend, ['ben'], {}, null).events;
    const after = complete(met, 'lunatic-attack', effects, { kind: 'choice', playerIds: ['ben'] });
    expect(abilityWorks(after, 'fin')).toBe(false);
    expect(visits(after).find((s) => s.id === 'pukka')?.lunaticInfo).toBeUndefined();
  });
  it('never reopens a poisoned Exorcist’s choice after the Pukka kills them and removes poison', () => {
    const n1 = atNight(1, { 3: 'exorcist', 5: 'pukka', 6: 'lunatic' });
    const n2 = apply(
      pick(n1, 'pukka', 'eve', 'cat'),
      { type: 'DawnReached', night: 1 },
      { type: 'NightStarted', night: 2 },
    );
    const before = pick(pick(n2, 'lunatic', 'fin', 'ivy'), 'exorcist', 'cat', 'eve');
    expect(abilityWorks(before, 'cat')).toBe(false);
    expect(visits(before).find((s) => s.id === 'pukka')).toMatchObject({
      lunaticInfo: [{ playerId: 'fin', picks: ['ivy'] }],
    });
    const after = pick(before, 'pukka', 'eve', 'jo');
    expect(after.players.cat!.alive).toBe(false);
    expect(abilityWorks(after, 'cat')).toBe(true);
    expect(visits(after).map((s) => s.id)).not.toContain('exorcist-told');
    expect(visits(after).map((s) => s.id)).not.toContain('lunatic-told');
    expect(visits(after).find((s) => s.id === 'pukka')?.asleep).toBeFalsy();
  });

  it('never promotes an impaired miss to a hit when a later Shabaloth kill removes the Courtier', () => {
    const n = atNight(2, { 2: 'courtier', 3: 'exorcist', 5: 'shabaloth', 6: 'lunatic' });
    const impaired = apply(n, ...chooses(n, 'courtier', 'ben', [], {}, 'exorcist').outcome.events);
    const tried = pick(impaired, 'exorcist', 'cat', 'eve');
    expect(visits(tried).map((s) => s.id)).not.toContain('exorcist-told');
    const after = complete(
      tried,
      'shabaloth',
      chooses(tried, 'shabaloth', 'eve', ['ben', 'ann']).outcome.events,
      { kind: 'choice', playerIds: ['ben', 'ann'] },
    );
    expect(abilityWorks(after, 'cat')).toBe(true);
    expect(visits(after).map((s) => s.id)).not.toContain('exorcist-told');
  });

  it('delivers a successful Exorcist hit and the Lunatic choice once, even after a later change to the Exorcist', () => {
    const n = atNight(2, { 3: 'exorcist', 5: 'po', 6: 'lunatic' });
    const hit = pick(pick(n, 'lunatic', 'fin', 'ben'), 'exorcist', 'cat', 'eve');
    expect(visits(hit).find((s) => s.id === 'exorcist-told')).toMatchObject({
      actorIds: ['eve'],
      lunaticInfo: [{ playerId: 'fin', picks: ['ben'] }],
    });
    const told = complete(hit, 'exorcist-told', [], { kind: 'done' });
    const later = apply(told, poison('cat'));
    expect(visits(later).map((s) => s.id)).not.toContain('lunatic-told');
    expect(visits(later).find((s) => s.id === 'exorcist-told')?.lunaticInfo).toBeUndefined();
  });
});

describe('BMR late-game deaths', () => {
  it('a healthy Assassin kills a fresh Zombuul outright even with the Mastermind alive', () => {
    const n = atNight(2, { 4: 'mastermind' });
    const { outcome } = chooses(n, 'assassin', 'hal', ['eve']);
    const after = apply(n, ...outcome.events);
    expect(after.players.eve!.alive).toBe(false);
    expect(after.mastermind).toBeNull();
    expect(detectWin(after)?.winner).toBe('good');
    expect(outcome.summary).toContain('for real');
    expect(planIds(after)).not.toContain('assassin');
  });
  it.each(['Drunk', 'Poisoned'] as const)(
    'a %s Assassin spends the shot harmlessly and the Zombuul still survives an ordinary kill',
    (label) => {
      const n = atNight(2, {}, [
        { ...poison('hal'), label, sourceCharacterId: label === 'Drunk' ? 'courtier' : 'pukka' },
      ]);
      const { outcome } = chooses(n, 'assassin', 'hal', ['eve']);
      const after = apply(n, ...outcome.events);
      expect(after.players.eve).toMatchObject({ alive: true, registersDead: false });
      expect(planIds(after)).not.toContain('assassin');
      const ordinary = killPlayer(after, 'eve', 'other', {}, newId);
      expect(apply(after, ...ordinary.events).players.eve).toMatchObject({
        alive: true,
        registersDead: true,
      });
    },
  );
});

describe('Hidden revivals on the Chambermaid’s phone', () => {
  const chambermaid = behaviour('chambermaid', 'choose', 3);
  const seats: SeatSpec[] = [
    ['Ann', 'tinker'],
    ['Ben', 'gossip'],
    ['Cat', 'chambermaid'],
    ['Dan', 'exorcist'],
    ['Eve', 'shabaloth'],
    ['Fin', 'fool'],
    ['Gus', 'assassin'],
  ];
  const start = () =>
    buildGame(
      seats,
      [
        ...until({ kind: 'night', night: 2 }),
        { type: 'PlayerDied', playerId: 'ann', cause: 'demon' },
        { type: 'PlayerDied', playerId: 'ben', cause: 'demon' },
        {
          type: 'NightStepCompleted',
          stepId: 'shabaloth',
          night: 2,
          result: { kind: 'choice', playerIds: ['ann', 'ben'] },
        },
        { type: 'DawnReached', night: 2 },
        { type: 'Executed', playerId: 'fin' },
        { type: 'NightStarted', night: 3 },
        { type: 'PlayerResurrected', playerId: 'ben', cause: 'shabaloth' },
        { type: 'PlayerDied', playerId: 'dan', cause: 'demon' },
        { type: 'PlayerDied', playerId: 'gus', cause: 'demon' },
      ],
      'bad-moon-rising',
    );
  it('keeps the return private until rejected choices leave too few people to tap', () => {
    const state = start(),
      ctx = ctxFor(state, 'cat');
    const enabled = (told: string[]) =>
      state.seating.filter(nightPicker(ctx, chambermaid, told).allowed);
    expect(enabled([])).toEqual(['dan', 'eve', 'gus']);
    expect(nightPicker(ctx, chambermaid, []).returns).toEqual([]);
    expect(nightPicker(ctx, chambermaid, ['dan']).returns).toEqual([]);
    const rejected = changedTonight(ctx, chambermaid, ['dan', 'gus']);
    expect(enabled(rejected)).toEqual(['eve']);
    expect(nightPicker(ctx, chambermaid, rejected).returns).toEqual(['ben']);
    const corrected = [...rejected, 'ben'];
    expect(enabled(corrected)).toEqual(['ben', 'eve']);
    expect(nightPicker(ctx, chambermaid, corrected).returns).toEqual([]);
    expect(changedTonight(ctx, chambermaid, enabled(corrected))).toEqual([]);
    expect(asSeenBy(state, 'eve').players.ben!.alive).toBe(false);
  });
  it('never automatically discloses a second return or suggests one for an optional Professor', () => {
    const state = apply(start(), {
      type: 'PlayerResurrected',
      playerId: 'fin',
      cause: 'professor',
    });
    const ctx = ctxFor(state, 'cat');
    expect(nightPicker(ctx, chambermaid, ['dan', 'gus']).returns).toEqual(['ben', 'fin']);
    expect(nightPicker(ctx, chambermaid, ['dan', 'gus', 'fin']).returns).toEqual([]);
    expect(nightPicker(ctx, chambermaid, ['dan', 'gus', 'fin']).allowed('ben')).toBe(false);
    expect(nightPicker(ctx, behaviour('professor', 'choose', 3), []).returns).toEqual([]);
  });
});
