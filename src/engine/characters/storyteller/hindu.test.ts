import { expect, it } from 'vitest';
import {
  BAD_MOON_RISING as bmr,
  SECTS_AND_VIOLETS as snv,
  TROUBLE_BREWING as tb,
} from '../../../data/scripts';
import { proposeDayAction } from '../../day/actions';
import { canVote, deadVoteToken } from '../../day/nominations';
import type { GameEvent } from '../../model/events';
import type { GameState } from '../../model/state';
import { nightContext, stepNotices } from '../../night/brief';
import { buildNightPlan } from '../../night/plan';
import { resolveDemonKill, resolveDemonKills } from '../../resolution/demonKill';
import { detectWin } from '../../resolution/wins';
import { aliveCount } from '../../selectors/life';
import { alignmentOf } from '../../selectors/players';
import { openingAnnouncements } from '../../setup/announcements';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { outsiderDiedToday } from '../bmr/minions';
import { nightBehaviour } from '../registry';
import { hinduChoices, hinduIntroduction, hinduNumber, pendingHindu } from './hindu';

const hindu: GameEvent = { type: 'StorytellerCharacterAdded', characterId: 'hindu' };
const id = () => 'test';
const seats: SeatSpec[] = [
  ['Ann', 'monk'],
  ['Ben', 'undertaker'],
  ['Cam', 'soldier'],
  ['Dee', 'poisoner'],
  ['Eve', 'imp'],
  ['Flo', 'empath'],
  ['Greg', 'chef'],
];
const day = (people = seats, extra: GameEvent[] = [], script = tb) =>
  buildGame(
    people,
    [hindu, ...extra, ...until({ kind: 'day', day: 1 }), { type: 'NominationsOpened' }],
    script.id,
  );
const die = (playerId: string): GameEvent => ({ type: 'PlayerDied', playerId, cause: 'other' });
function comeBack(state: GameState, playerId: string, characterId: string, heirId?: string) {
  return apply(
    state,
    { type: 'HinduReincarnated', playerId, characterId, ...(heirId && { heirId }) },
    { type: 'HinduIntroduced', playerId },
  );
}

it('turns an execution into a live Traveller in the same seat, keeping Undertaker information', () => {
  const state = day();
  const proposal = proposeDayAction(state, { kind: 'execute', playerId: 'ann' }, {}, id);
  expect(proposal.win).toBeNull();
  const killed = apply(state, ...proposal.events);
  expect(pendingHindu(killed)?.hindu.number).toBe(1);
  expect(() => comeBack(killed, 'ben', 'thief')).toThrow();
  expect(() => comeBack(killed, 'ann', 'judge')).toThrow();
  const back = comeBack(killed, 'ann', 'gunslinger');
  expect(back.players.ann).toMatchObject({
    alive: true,
    characterId: 'gunslinger',
    travellerAlignment: 'good',
  });
  expect(back.seating).toEqual(state.seating);
  expect(back.executions[0]?.died).toBe(true);
  expect(canVote(back, null, 'ann')).toBe(true);
  expect(deadVoteToken(back, 'ann')).toBeNull();
  expect(aliveCount(back, { travellers: false })).toBe(6);
  expect(pendingHindu(back)).toBeUndefined();
  expect(() => comeBack(back, 'ann', 'thief')).toThrow();
  const night = apply(back, { type: 'NightStarted', night: 2 });
  const behaviour = nightBehaviour('undertaker', 2);
  if (behaviour?.kind !== 'character') throw new Error('Expected Undertaker');
  expect(behaviour.answer(nightContext(night, 2, night.players.ben!, id)).truth).toBe('monk');
  expect(buildNightPlan(night, tb, 2).some((s) => s.kind === 'youare')).toBe(false);
});

it('resolves multiple kills in order, stops after four real deaths and gives a later death one vote', () => {
  const people: SeatSpec[] = [
    ...seats.slice(0, 4),
    ['Eve', 'shabaloth'],
    ...seats.slice(5),
    ['Hal', 'gambler'],
    ['Ian', 'minstrel'],
    ['Jim', 'innkeeper'],
  ];
  let state = day(people, [], bmr);
  expect(hinduChoices(state).choices.map((c) => c.id)).toHaveLength(5);
  state = comeBack(apply(state, die('ann')), 'ann', 'judge');
  state = comeBack(apply(state, die('ben')), 'ben', 'matron');
  state = comeBack(apply(state, die('cam')), 'cam', 'bishop');
  const night = apply(state, { type: 'NightStarted', night: 2 });
  const kills = resolveDemonKills(night, 'eve', ['dee', 'greg'], {}, id);
  const killed = apply(night, ...kills.events);
  expect(pendingHindu(killed)?.hindu.number).toBe(4);
  expect(() => comeBack(killed, 'dee', 'judge')).toThrow();
  const back = comeBack(killed, 'dee', 'apprentice');
  expect(buildNightPlan(back, bmr, 2).some((s) => s.id === 'apprentice')).toBe(true);
  expect(back.players.greg?.alive).toBe(false);
  expect(hinduNumber(back)).toBeNull();
  expect(pendingHindu(back)).toBeUndefined();
  const again = apply(back, { type: 'DawnReached', night: 2 }, { type: 'Exiled', playerId: 'ann' });
  expect(deadVoteToken(again, 'ann')).toBe('available');
  expect(pendingHindu(again)).toBeUndefined();
});

it('reveals only the current Demon to an evil return, and announces just the public ability at dawn', () => {
  const night = apply(
    day(),
    { type: 'NightStarted', night: 2 },
    { type: 'AlignmentChanged', playerId: 'ann', alignment: 'evil', cause: 'goon' },
  );
  const killed = apply(night, ...resolveDemonKill(night, 'eve', 'ann', {}, id).events, die('dee'));
  expect(() => comeBack(killed, 'dee', 'thief')).toThrow();
  const showing = apply(killed, {
    type: 'HinduReincarnated',
    playerId: 'ann',
    characterId: 'thief',
  });
  expect(alignmentOf(showing.players.ann!)).toBe('evil');
  expect(hinduIntroduction(showing, pendingHindu(showing)!).demon?.id).toBe('eve');
  const next = apply(showing, { type: 'HinduIntroduced', playerId: 'ann' });
  expect(pendingHindu(next)?.playerId).toBe('dee');
  const back = comeBack(next, 'dee', 'bureaucrat');
  const plan = buildNightPlan(back, tb, 2);
  expect(plan.some((s) => s.kind === 'youare')).toBe(false);
  const words = stepNotices(
    back,
    plan.find((s) => s.kind === 'dawn')!,
    2,
    id,
  )
    .map((n) => n.text)
    .join(' ');
  expect(words).toMatch(/Ann came back as the Thief/);
  expect(words).toMatch(/Dee came back as the Bureaucrat/);
  expect(words).not.toMatch(/evil|\bEve\b|Poisoner|Monk|alive again/i);
});

it('records the original Outsider death without leaving a Sweetheart drunk or waking the old role', () => {
  const state = day([['Ann', 'sweetheart'], ...seats.slice(1)], [], snv);
  const result = proposeDayAction(state, { kind: 'death', playerId: 'ann' }, {}, id);
  expect(result.decisions).toEqual([]);
  const back = comeBack(apply(state, ...result.events), 'ann', 'butcher');
  expect(outsiderDiedToday(back, 1)).toBe(true);
  expect(back.reminders).toEqual([]);
  const night = apply(day([['Ann', 'ravenkeeper'], ...seats.slice(1)]), {
    type: 'NightStarted',
    night: 2,
  });
  const kill = resolveDemonKill(night, 'eve', 'ann', {}, id);
  expect(kill.lines.map((l) => l.text).join(' ')).not.toMatch(/wake tonight/);
  const changed = comeBack(apply(night, ...kill.events), 'ann', 'thief');
  expect(buildNightPlan(changed, tb, 2).some((s) => s.id === 'ravenkeeper')).toBe(false);
});

it('ignores a survivor, a departure, a seeming death and games without Hindu', () => {
  const state = apply(
    day(),
    { type: 'Executed', playerId: 'ann', survived: true },
    { type: 'PlayerDied', playerId: 'ben', cause: 'left' },
    { type: 'PlayerSeemedToDie', playerId: 'eve', cause: 'execution' },
  );
  expect(pendingHindu(state)).toBeUndefined();
  expect(hinduNumber(state)).toBe(1);
  const ordinary = buildGame(seats, [...until({ kind: 'day', day: 1 }), die('ann')]);
  expect(pendingHindu(ordinary)).toBeUndefined();
  expect(() => comeBack(ordinary, 'ann', 'thief')).toThrow();
});

it('ends on an early Demon death, even on a self-kill, unless the optional rule was chosen', () => {
  const people: SeatSpec[] = [...seats.slice(0, 3), ['Dee', 'scarletwoman'], ...seats.slice(4)];
  const state = day(people);
  const result = proposeDayAction(state, { kind: 'execute', playerId: 'eve' }, {}, id);
  expect(result.win?.winner).toBe('good');
  expect(result.events.some((e) => e.type === 'CharacterChanged')).toBe(false);
  const night = apply(state, { type: 'NightStarted', night: 2 });
  const kill = resolveDemonKill(night, 'eve', 'eve', {}, id);
  expect(detectWin(apply(night, ...kill.events))?.winner).toBe('good');
  const option: GameEvent = { type: 'HinduSuccessionSet', enabled: true };
  const setup = buildGame(seats, [hindu, option]);
  expect(openingAnnouncements(setup, tb)[0]?.words.join(' ')).toContain('living Minion');
  const early = apply(day(seats, [option]), { type: 'Executed', playerId: 'eve' });
  expect(detectWin(early)).toBeNull();
  expect(() => comeBack(early, 'eve', 'thief', 'ann')).toThrow();
  const returned = comeBack(early, 'eve', 'thief', 'dee');
  expect(returned.players.dee?.characterId).toBe('imp');
  expect(returned.players.eve?.travellerAlignment).toBe('evil');
  expect(
    buildNightPlan(apply(returned, { type: 'NightStarted', night: 2 }), tb, 2)
      .filter((s) => s.kind === 'youare')
      .map((s) => s.actorIds),
  ).toEqual([['dee']]);
  expect(detectWin(apply(day(seats, [option]), die('dee'), die('eve')))?.winner).toBe('good');
  expect(() => apply(state, option)).toThrow();
});
it('does not keep a Vigormortis Minion ability or poison after a Hindu change', () => {
  const state = apply(
    day([...seats.slice(0, 4), ['Eve', 'vigormortis'], ...seats.slice(5)], [], snv),
    { type: 'NightStarted', night: 2 },
  );
  const attack = resolveDemonKill(state, 'eve', 'dee', {}, id);
  expect(attack.decisions).toEqual([]);
  const next = comeBack(apply(state, ...attack.events), 'dee', 'harlot');
  expect(next.reminders.some((r) => r.sourceCharacterId === 'vigormortis')).toBe(false);
  expect(next.players.dee?.travellerAlignment).toBe('evil');
});

it('skips an earlier Traveller slot on arrival but wakes the Traveller normally next night', () => {
  const night = apply(day(), { type: 'NightStarted', night: 2 }, die('ann'), {
    type: 'NightStepCompleted',
    stepId: 'imp',
    night: 2,
    result: { kind: 'done' },
  });
  const state = comeBack(night, 'ann', 'thief');
  expect(buildNightPlan(state, tb, 2).some((s) => s.id === 'thief')).toBe(false);
  const next = apply(state, { type: 'DawnReached', night: 2 }, { type: 'NightStarted', night: 3 });
  expect(buildNightPlan(next, tb, 3).some((s) => s.id === 'thief')).toBe(true);
});

it('offers other unused Travellers only when all five edition tokens are occupied', () => {
  const state = day([
    ...seats,
    ['A', 'thief', 'good'],
    ['B', 'beggar', 'evil'],
    ['C', 'gunslinger', 'good'],
    ['D', 'bureaucrat', 'good'],
    ['E', 'scapegoat', 'good'],
  ]);
  const list = hinduChoices(state);
  expect(list.fallback).toBe(true);
  expect(list.choices.every((c) => c.edition !== 'tb')).toBe(true);
  expect(comeBack(apply(state, die('ann')), 'ann', 'judge').players.ann?.alive).toBe(true);
});
