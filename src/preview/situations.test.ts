import { tracksNominations } from '../engine/day/nominations';
import { nightBehaviour } from '../engine/characters/registry';
import { nightContext } from '../engine/night/brief';
import { proposeDayAction } from '../engine/day/actions';
import type { GameEvent } from '../engine/model/events';
import { describe, it, expect } from 'vitest';
import { TROUBLE_BREWING } from '../data/scripts';
import { mixedSheets } from '../engine/testing/mixedSheets';
import { bagAdvice } from '../engine/setup/bagAdvice';
import { preparedBagProblem } from '../engine/setup/preparedBags';
import { dayTable, nightReading } from './situations';
import { makeExample, initialBags, contents, readyFor } from './bagExamples';
import { situations, nightStep, type Situations } from './sample';
describe('sample situations', () => {
  it('shows a count for each maker and only starts with playable bags', () => {
    for (const b of initialBags()) expect(preparedBagProblem(b.script, contents(b))).toBeFalsy();
  });
  it('tracks hands on Sects & Violets only and recomputes the block and both clues', () => {
    for (const id of ['current', 'moon', 'busy'] as const)
      expect(tracksNominations(dayTable(id, true).state)).toBe(false);
    const { state, block } = dayTable('tie', true);
    expect(tracksNominations(state)).toBe(true);
    expect(block).toMatchObject({ votes: 5, nomineeId: null });
    expect(state.dayFlags[1]).toMatchObject({ demonVoted: true, minionNominated: true });
    const changed = dayTable('tie', true, [{ type: 'NominationRemoved', nominationId: 'sam' }]);
    expect(changed.block).toMatchObject({ votes: 5, nomineeId: 'theo' });
    expect(changed.state.dayFlags[1]?.minionNominated).toBe(false);
  });
  it('replays shots, an added Traveller, votes and the final day offer on the example table', () => {
    const first = dayTable('current', false);
    const shot = proposeDayAction(
      first.state,
      { kind: 'slayer', slayerId: 'felix', targetId: 'ella' },
      {},
      () => 'test',
    );
    expect(shot.win?.winner).toBe('good');
    expect(
      dayTable('current', false, shot.events).marks.some((m) => m.label === 'Shot ready'),
    ).toBe(false);
    const after = dayTable('current', false, [
      { type: 'PlayerSeated', playerId: 'ivy', seatIndex: 1, name: 'Ivy' },
      { type: 'CharacterAssigned', playerId: 'ivy', characterId: 'judge' },
      { type: 'TravellerAlignmentSet', playerId: 'ivy', alignment: 'good' },
      { type: 'NominationsOpened' },
    ]);
    expect(after.seats[1]?.role).toBe('judge');
    expect(after.spent).toEqual([4]);
    expect(after.targets?.needed).toBe(5);
    expect(
      dayTable('final', true, [{ type: 'FerrymanDecided', finalDay: true }]).spent,
    ).toHaveLength(0);
  });
  it('applies only the first Virgin nomination and leaves Spy registration open', () => {
    const initial = dayTable('virgin', true);
    const resolve = (nominatorId: string) =>
      proposeDayAction(
        initial.state,
        { kind: 'virgin', virginId: 'isla', nominatorId },
        {},
        () => 'spent',
      );
    for (const id of ['maya', 'jade']) {
      const result = resolve(id);
      const after = dayTable('virgin', true, result.events);
      expect(after.marks.filter((m) => m.icon === 'virgin').map((m) => m.label)).toEqual(['Spent']);
      expect(after.notices.some((n) => n.act?.kind === 'virgin')).toBe(false);
      expect(after.state.executions.map((e) => e.playerId)).toEqual(id === 'maya' ? ['maya'] : []);
    }
    expect(resolve('owen').decisions).toHaveLength(1);
  });
  it('uses the attack order in the Shabaloth example and keeps both deaths off the next public circle', () => {
    const { state, script } = nightReading('shabaloth', false, null, false);
    expect(script.id).not.toBe(TROUBLE_BREWING.id);
    expect(nightStep('shabaloth', false, 'shabaloth').active.name).toBe('Ella');
    const behaviour = nightBehaviour('shabaloth', 2);
    if (behaviour?.kind !== 'choose') throw Error('Expected a player choice');
    for (const ids of [
      ['maya', 'theo'],
      ['theo', 'maya'],
    ]) {
      const events = behaviour.resolve(
        nightContext(state, 2, state.players.ella!, () => 'sample'),
        ids,
        {},
      ).events;
      expect(events.flatMap((e) => (e.type === 'PlayerDied' ? [e.playerId] : []))).toEqual(ids);
      const next = nightReading('shabaloth', false, null, false, [], null, false, events);
      expect(next.circle.filter((p) => ids.includes(p.id)).every((p) => p.alive)).toBe(true);
    }
  });
  it('carries protection and poison through real wake choices while keeping new deaths off Finn’s circle', () => {
    const log: GameEvent[] = [];
    const read = () => nightReading('start', false, null, false, [], null, false, log);
    const choose = (who: string, id: string) => {
      const { state } = read();
      const actor = state.players[who]!;
      const b = nightBehaviour(actor.characterId!, 2);
      if (b?.kind !== 'choose') throw Error('Choice expected');
      log.push(
        ...b.resolve(
          nightContext(state, 2, actor, () => who),
          [id],
          {},
        ).events,
      );
    };
    expect(read().state.players.leo?.alive).toBe(false);
    choose('theo', 'maya');
    choose('isla', 'maya');
    choose('ella', 'maya');
    expect(read().state.players.maya?.alive).toBe(true);
    expect(read().result.truth).toBeNull();
    log.length = 0;
    choose('ella', 'theo');
    expect(read().state.players.theo?.alive).toBe(false);
    expect(read().circle.find((s) => s.id === 'theo')?.alive).toBe(true);
    expect(read().neighbours[1]?.name).toBe('Isla');
  });
  it('shows only ready bags for this exact script and table size', () => {
    const saved = initialBags();
    expect(readyFor(saved, TROUBLE_BREWING, 10)).toEqual([{ name: 'Robin', total: 1 }]);
    expect(readyFor(saved, mixedSheets[0]!, 10)).toEqual([
      { name: 'Jade', total: 2 },
      { name: 'Steven', total: 1 },
      { name: 'Robin', total: 1 },
    ]);
    expect(readyFor(saved, TROUBLE_BREWING, 9)).toEqual([]);
    expect(readyFor(saved, TROUBLE_BREWING, 12)).toEqual([{ name: 'Robin', total: 1 }]);
    for (const b of saved) expect(preparedBagProblem(b.script, contents(b))).toBeNull();
    const reserved = saved.map((b) => ({ ...b, inUse: b.count === 10 }));
    expect(readyFor(reserved, TROUBLE_BREWING, 10)).toEqual([]);
    expect(readyFor(reserved, TROUBLE_BREWING, 12)).toEqual([{ name: 'Robin', total: 1 }]);
  });
  it('uses actual setup validation and recommendations', () => {
    for (const scene of Object.keys(situations.bag) as Situations['bag'][]) {
      const bag = makeExample(scene);
      const problem = preparedBagProblem(bag.script, contents(bag));
      if (scene === 'draft') expect(problem).toBeTruthy();
      else expect(problem, scene).toBeFalsy();
      if (scene === 'tips') expect(bagAdvice(bag.script, contents(bag))).not.toHaveLength(0);
    }
  });
  it('keeps public vote counts, private reminders and timer phases consistent', () => {
    const busy = dayTable('busy', false);
    expect(busy.silence).toBe(120);
    expect(busy.notices.length).toBeGreaterThan(3);
    expect(busy.notices.some((n) => n.icon === 'virgin')).toBe(false);
    expect(dayTable('busy', true).notices.some((n) => n.icon === 'virgin')).toBe(true);
    expect(dayTable('butcher', true).butcher).toBe('Owen');
    expect(dayTable('voudon', true).targets).toBeNull();
    expect(dayTable('tie', true).targets?.needed).toBe(6);
    expect(dayTable('final', true).returning).toHaveLength(3);
  });
  it('matches real false information, registration and Knaves rules', () => {
    const read = (scene: Situations['night'], poison = false) =>
      nightReading(scene, poison, null, false).result;
    expect(nightReading('fortune', false, null, false, ['maya', 'sam']).check?.yesNo?.truth).toBe(
      true,
    );
    expect(read('current').truth).toBe(1);
    expect(read('drunk').truth).toBeNull();
    expect(read('current', true).truth).toBeNull();
    expect(read('spy').options).toHaveLength(2);
    expect(read('vortox', true).avoid).toEqual([1]);
    expect(nightReading('fibbin', false, null, true).result.avoid).toEqual([1]);
    expect(nightReading('fibbin', true, null, true).available).toBe(false);
    expect(nightReading('knaves', false, 'second', false).result.avoid).toEqual([1]);
    expect(nightReading('knaves', false, 'first', false).result.truth).toBe(1);
    expect(nightReading('both', false, 'first', false).result.avoid).toEqual([1]);
    expect(nightStep('empath', false, 'vortox').timeline.some((p) => p.role === 'imp')).toBe(false);
  });
});
