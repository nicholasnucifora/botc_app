import { gameEventSchema } from '../../model/events';
import { dayActors, proposeDayAction } from '../../day/actions';
import { alignmentOf } from '../../selectors/players';
import { it, expect, describe } from 'vitest';
import { TROUBLE_BREWING as tb } from '../../../data/scripts';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { change, ctx, die, done, extra, mark, newId, next } from '../../testing/snv';
import { abilityWorks, abilityUsed, hasAbility } from '../../selectors/status';
import { buildNightPlan } from '../../night/plan';
import { choiceDecisions, resolveChoice } from '../../night/choice';
import { resolveDemonKill } from '../../resolution/demonKill';
import { killPlayer } from '../../resolution/kill';
import { characterModule } from '../registry';
import { outsiderDiedToday } from '../bmr/minions';
import { librarianDeath } from '../storyteller/hellsLibrarian';
import type { GameEvent } from '../../model/events';
import type { GameState } from '../../model/state';

const night = { type: 'NightStarted', night: 2 } as const;
const table = (demon = 'imp', last = 'recluse', ...events: GameEvent[]) =>
  buildGame(
    [
      ['Ann', 'mayor'],
      ['Ben', 'harlot', 'good'],
      ['Cat', demon],
      ['Dan', 'monk'],
      ['Eve', 'soldier'],
      ['Fin', 'poisoner'],
      ['Gus', 'ravenkeeper'],
      ['Hal', last],
    ],
    [...events, ...until({ kind: 'night', night: 2 }), mark('gus', 'Safe', 'monk', 'dan')],
  );
const attack = (s: GameState, answers: Record<string, string> = {}) =>
  resolveDemonKill(s, 'cat', 'ann', answers, newId);
const victims = (events: GameEvent[]) =>
  events.filter((e) => e.type === 'PlayerDied').map((e) => e.playerId);

describe('The Mayor and night deaths from other abilities', () => {
  it('waits for a ruling after consent, then wakes a Monk-protected Ravenkeeper killed by the Harlot', () => {
    const s = table();
    const turn = ctx(s, 'ben');
    const b = characterModule('harlot').night;
    if (b?.kind !== 'choose') throw Error('Harlot');
    const both = { agree: 'yes', die: 'yes' };
    const questions = (answers: Record<string, string>) =>
      choiceDecisions(turn, b, ['ann'], answers, null);
    expect(questions({ agree: 'no' }).map((q) => q.id)).toEqual(['agree']);
    expect(questions(both).map((q) => q.id)).toEqual(['agree', 'die', 'mayor']);
    const play = (mayor: string) => resolveChoice(turn, b, ['ann'], { ...both, mayor }, null);
    const result = play('gus');
    expect(victims(result.events)).toEqual(['gus', 'ben']);
    expect(
      buildNightPlan(apply(s, ...result.events), tb, 2).some((step) => step.id === 'ravenkeeper'),
    ).toBe(true);
    expect(victims(play('ben').events)).toEqual(['ben']);
    expect(victims(play('eve').events)).toEqual(['eve', 'ben']);
  });
  it('keeps Demon protection separate, checks a replacement Fool and asks about a Sweetheart', () => {
    const s = table('imp', 'fool');
    const kill = (state: GameState, mayor: string) =>
      killPlayer(state, 'ann', 'other', { mayor }, newId);
    expect(attack(s).decisions[0]!.options.map((o) => o.value)).not.toContain('gus');
    const saved = kill(s, 'hal');
    expect(victims(saved.events)).toEqual([]);
    const after = apply(s, ...saved.events);
    expect(abilityUsed(after, 'hal', 'fool')).toBe(true);
    expect(victims(kill(after, 'hal').events)).toEqual(['hal']);
    expect(kill(table('imp', 'sweetheart'), 'hal').decisions.map((d) => d.id)).toEqual([
      'mayor',
      'sweetheart',
    ]);
  });
  it('offers a night ruling for Hell’s Librarian, never by day or against an Assassin', () => {
    const s = table('imp', 'recluse', extra('hellslibrarian'));
    expect(librarianDeath(s, 'ann', {}, newId).events).toEqual([]);
    expect(victims(librarianDeath(s, 'ann', { mayor: 'eve' }, newId).events)).toEqual(['eve']);
    expect(
      victims(
        librarianDeath(apply(s, { type: 'DawnReached', night: 2 }), 'ann', { mayor: 'eve' }, newId)
          .events,
      ),
    ).toEqual(['ann']);
    expect(victims(killPlayer(s, 'ann', 'assassin', { mayor: 'eve' }, newId).events)).toEqual([
      'ann',
    ]);
  });
  it('asks both Pope copies once and ends a return to the first Mayor', () => {
    const s = table('imp', 'mayor', extra('pope'));
    const pending = attack(s, { mayor: 'hal' });
    expect(pending.events).toEqual([]);
    expect(pending.decisions.map((d) => d.id)).toEqual(['mayor', 'mayor2']);
    expect(victims(attack(s, { mayor: 'hal', mayor2: 'ann' }).events)).toEqual(['ann']);
    expect(victims(attack(s, { mayor: 'hal', mayor2: 'nobody' }).events)).toEqual([]);
  });
  it('passes the original Demon ability on to the real target', () => {
    const s = table('fanggu');
    const jumped = apply(s, ...attack(s, { mayor: 'hal', fangguRegister: 'yes' }).events);
    expect(jumped.players.hal).toMatchObject({ alive: true, characterId: 'fanggu' });
    expect(alignmentOf(jumped.players.hal!)).toBe('evil');
    expect(jumped.players.cat!.alive).toBe(false);
    const v = table('vigormortis');
    expect(attack(v, { mayor: 'fin' }).decisions.map((d) => d.id)).toEqual([
      'mayor',
      'vigormortis',
    ]);
    const after = apply(v, ...attack(v, { mayor: 'fin', vigormortis: 'eve' }).events);
    expect(after.players.fin!.alive).toBe(false);
    expect(hasAbility(after, 'fin')).toBe(true);
    // Eve is the Soldier. Poison stays aimed at her but cannot affect her.
    expect(abilityWorks(after, 'eve')).toBe(true);
    expect(after.reminders.some((r) => r.linkedMinionId === 'fin' && r.playerId === 'eve')).toBe(
      true,
    );
    // Choosing the other neighbour instead poisons the Ravenkeeper once Monk safety ends.
    const other = apply(v, ...attack(v, { mayor: 'fin', vigormortis: 'gus' }).events);
    expect(abilityWorks(other, 'gus')).toBe(true);
    expect(abilityWorks(next(other), 'gus')).toBe(false);
  });
});
describe('A Barista bonus and a Demon change', () => {
  for (const reverse of [true, false])
    it(
      'keeps separate turns when the Bone Collector restores the previous Imp in either seating order ' +
        reverse,
      () => {
        const roles: SeatSpec[] = [
          ['Ann', 'imp'],
          ['Ben', 'poisoner'],
          ['Cat', 'chef'],
          ['Dan', 'mayor'],
          ['Eve', 'soldier'],
          ['Fin', 'bonecollector', 'good'],
        ];
        const s = buildGame(reverse ? roles.reverse() : roles, until({ kind: 'night', night: 2 }));
        const result = resolveDemonKill(s, 'ann', 'ann', {}, newId);
        const later = next(
          done(apply(s, ...result.events), 'imp', { kind: 'choice', playerIds: ['ann'] }),
        );
        const b = characterModule('bonecollector').night;
        if (b?.kind !== 'choose') throw Error('Collector');
        const restored = resolveChoice(ctx(later, 'fin'), b, ['ann'], {}, null);
        const both = done(apply(later, ...restored.events), 'bonecollector', {
          kind: 'choice',
          playerIds: ['ann'],
        });
        const attacks = (state: GameState) =>
          buildNightPlan(state, tb, 3).filter(
            (st) =>
              st.kind === 'character' &&
              st.characterId === 'imp' &&
              !state.completedSteps.some((x) => x.night === 3 && x.stepId === st.id),
          );
        expect(
          attacks(both)
            .map((st) => st.actorIds[0])
            .sort(),
        ).toEqual(['ann', 'ben']);
        expect(attacks(apply(both, die('fin'))).map((st) => st.actorIds[0])).toEqual(['ben']);
        const [first, second] = attacks(both);
        const single = done(both, first!.id, { kind: 'choice', playerIds: ['eve'] });
        expect(attacks(single).map((st) => st.actorIds[0])).toEqual(second!.actorIds);
        expect(single.completedSteps.at(-1)?.action?.actor.id).toBe(first!.actorIds[0]);
        expect(resolveDemonKill(both, 'ann', 'ann', {}, newId).events).toEqual([]);
        expect(victims(resolveDemonKill(both, 'ann', 'cat', {}, newId).events)).toEqual(['cat']);
      },
    );

  for (const heir of ['scarletwoman', 'poisoner'])
    it('never grants a new Imp attack when the ' + heir + ' had a bonus', () => {
      const s = buildGame(
        [
          ['Ann', 'imp'],
          ['Ben', heir],
          ['Cat', 'chef'],
          ['Dan', 'mayor'],
          ['Eve', 'soldier'],
          ['Fin', 'barista', 'good'],
        ],
        [...until({ kind: 'night', night: 2 }), mark('ben', 'Acts Twice', 'barista', 'fin')],
      );
      const result = resolveDemonKill(s, 'ann', 'ann', {}, newId);
      const after = done(apply(s, ...result.events), 'imp', { kind: 'choice', playerIds: ['ann'] });
      expect(after.players.ben!.characterId).toBe('imp');
      const remaining = buildNightPlan(after, tb, 2).filter((step) => step.id !== 'imp');
      expect(
        remaining.some((step) => step.kind === 'youare' && step.actorIds.includes('ben')),
      ).toBe(true);
      expect(
        remaining.filter((step) => step.kind === 'character' && step.characterId === 'imp'),
      ).toEqual([]);
      expect(
        buildNightPlan(next(after), tb, 3).filter(
          (step) => step.kind === 'character' && step.characterId === 'imp',
        ),
      ).toHaveLength(1);
    });
});

describe('Imp attacks that bypass the ordinary target', () => {
  it('a Scarlet Woman promoted before the Imp slot can still act twice', () => {
    const base = buildGame(
      [
        ['Ann', 'imp'],
        ['Ben', 'scarletwoman'],
        ['Cat', 'chef'],
        ['Dan', 'mayor'],
        ['Eve', 'soldier'],
        ['Fin', 'barista', 'good'],
        ['Gus', 'harlot', 'good'],
      ],
      [...until({ kind: 'night', night: 2 }), mark('ben', 'Acts Twice', 'barista', 'fin')],
    );
    // Finish the earlier visit and the private handoff before the Imp wakes.
    const visit = characterModule('harlot').night;
    if (visit?.kind !== 'choose') throw Error('Harlot');
    const earlier = apply(
      base,
      ...resolveChoice(ctx(base, 'gus'), visit, ['ann'], { agree: 'yes', die: 'yes' }, null).events,
    );
    const s = done(done(earlier, 'harlot', { kind: 'choice', playerIds: ['ann'] }), 'youare-ben', {
      kind: 'done',
    });
    const attacks = (state: GameState) =>
      buildNightPlan(state, tb, 2).filter(
        (st) => st.kind === 'character' && st.characterId === 'imp' && st.actorIds[0] === 'ben',
      );
    expect(attacks(s)).toHaveLength(2);
    const saved = apply(s, {
      type: 'NightStepCompleted',
      night: 2,
      stepId: 'imp',
      wokePlayerId: 'ben',
      result: { kind: 'choice', playerIds: ['eve'] },
    });
    expect(attacks(saved).some((st) => st.twice)).toBe(true);
    // Also read a legacy entry without an explicit waking player.
    expect(
      attacks(done(s, 'imp', { kind: 'choice', playerIds: ['eve'] })).some((st) => st.twice),
    ).toBe(true);
  });
  it('forces a Toymaker pass when only a starpass can take it to two', () => {
    const s = buildGame(
      [
        ['Ann', 'imp'],
        ['Ben', 'poisoner'],
        ['Cat', 'soldier'],
        ['Dan', 'barista', 'good'],
      ],
      [extra('toymaker'), ...until({ kind: 'night', night: 2 }), mark('ben', 'Safe', 'monk')],
    );
    const forced = (state: GameState) =>
      buildNightPlan(state, tb, 2).find((st) => st.id === 'imp')?.toymaker?.forced;
    expect(forced(s)).toBe(true);
    expect(forced(apply(s, mark('ann', 'Safe', 'monk')))).toBe(false);
    expect(forced(apply(s, change('ben', 'mayor')))).toBe(false);
  });
  for (const minion of ['poisoner', 'scarletwoman'])
    it('a grandchild becomes the Imp and passes it to the ' + minion, () => {
      const base = buildGame(
        [
          ['Ann', 'snakecharmer'],
          ['Ben', minion],
          ['Cat', 'grandmother'],
          ['Dan', 'imp'],
          ['Eve', 'soldier'],
        ],
        [...until({ kind: 'night', night: 1 })],
      );
      const s = apply(
        next(done(base, 'grandmother', { kind: 'players', playerIds: ['ann'] })),
        {
          type: 'CharacterChanged',
          playerId: 'dan',
          characterId: 'snakecharmer',
          alignment: 'good',
          cause: 'snakecharmer',
        },
        {
          type: 'CharacterChanged',
          playerId: 'ann',
          characterId: 'imp',
          alignment: 'evil',
          cause: 'snakecharmer',
        },
      );
      const pass = (state: GameState) => resolveDemonKill(state, 'ann', 'ann', {}, newId);
      expect(victims(pass(s).events)).toEqual(['ann', 'cat']);
      expect(apply(s, ...pass(s).events).players.ben!.characterId).toBe('imp');
      expect(victims(pass(apply(s, mark('cat', 'Safe', 'innkeeper'))).events)).toEqual(['ann']);
    });
});

describe('The Outsider who died during the day', () => {
  for (const [from, to, owed] of [
    ['butler', 'chef', true],
    ['chef', 'saint', false],
  ] as const)
    it(from + ' changed to ' + to + ' before the Godfather wakes', () => {
      const seats: SeatSpec[] = [
        ['Ann', from],
        ['Ben', 'godfather'],
        ['Cat', 'imp'],
        ['Dan', 'pithag'],
        ['Eve', 'soldier'],
      ];
      const s = buildGame(seats, [
        extra('bootlegger'),
        { type: 'BootleggerSet', choices: { characterIds: ['godfather', 'pithag'], rules: [] } },
        ...until({ kind: 'day', day: 1 }),
        die('ann'),
        night,
        change('ann', to),
      ]);
      expect(outsiderDiedToday(s, 1)).toBe(owed);
      expect(buildNightPlan(s, tb, 2).some((step) => step.id === 'godfather')).toBe(owed);
    });
});
const shoot = (s: GameState, slayerId: string, targetId: string) =>
  proposeDayAction(s, { kind: 'slayer', slayerId, targetId }, {}, newId);
const nominate = (s: GameState, virginId: string, nominatorId: string) =>
  proposeDayAction(s, { kind: 'virgin', virginId, nominatorId }, {}, newId);
const dawn: GameEvent = { type: 'DawnReached', night: 2 };
describe('Parallel uses on the private circle', () => {
  it('lets a second Slayer take the first shot, then checks the new Demon and who still has a shot', () => {
    const s = buildGame(
      [
        ['Ann', 'slayer'],
        ['Ben', 'slayer'],
        ['Cat', 'imp'],
        ['Dan', 'scarletwoman'],
        ['Eve', 'chef'],
        ['Fin', 'barista', 'good'],
      ],
      [
        extra('pope'),
        ...until({ kind: 'night', night: 2 }),
        mark('ben', 'Acts Twice', 'barista', 'fin'),
        dawn,
      ],
    );
    const ids = (state: GameState) => dayActors(state).slayers.map((p) => p.id);
    expect(ids(s)).toEqual(['ann', 'ben']);
    const shot = shoot(s, 'ben', 'cat');
    expect(shot.win).toBeNull();
    const heir = apply(s, ...shot.events);
    expect(heir.players.dan!.characterId).toBe('imp');
    expect(ids(heir)).toEqual(['ann', 'ben']);
    const miss = apply(heir, ...shoot(heir, 'ann', 'cat').events);
    expect(ids(miss)).toEqual(['ben']);
    expect(shoot(miss, 'ben', 'dan').win?.winner).toBe('good');
  });
  it('keeps the two Virgins separate when a Spy registers differently to each', () => {
    const s = buildGame(
      [
        ['Ann', 'virgin'],
        ['Ben', 'virgin'],
        ['Cat', 'imp'],
        ['Dan', 'spy'],
        ['Eve', 'chef'],
      ],
      [extra('pope'), ...until({ kind: 'day', day: 1 }), { type: 'NominationsOpened' }],
    );
    const first = nominate(s, 'ben', 'dan');
    expect(first.decisions.some((d) => d.id === 'register')).toBe(true);
    const decide = (state: GameState, virginId: string, register: string) =>
      proposeDayAction(
        state,
        { kind: 'virgin', virginId, nominatorId: 'dan' },
        { register },
        newId,
      );
    const firstDay = apply(s, ...decide(s, 'ben', 'no').events);
    const tomorrow = apply(firstDay, night, dawn, { type: 'NominationsOpened' });
    expect(dayActors(tomorrow).virgins.map((p) => p.id)).toEqual(['ann']);
    expect(apply(tomorrow, ...decide(tomorrow, 'ann', 'yes').events).players.dan!.alive).toBe(
      false,
    );
  });
  for (const role of ['slayer', 'virgin'])
    it('a Philosopher only thinks they gained ' + role + ' even after sobering up', () => {
      const s = apply(table('imp', 'philosopher'), mark('hal', 'Poisoned', 'poisoner'));
      const b = characterModule('philosopher').night;
      if (b?.kind !== 'choose') throw Error('Philosopher');
      const choice = resolveChoice(ctx(s, 'hal'), b, [], {}, role);
      const later = apply(
        next(apply(s, ...choice.events)),
        { type: 'DawnReached', night: 3 },
        { type: 'NominationsOpened' },
      );
      expect(abilityWorks(later, 'hal')).toBe(true);
      const result = role === 'slayer' ? shoot(later, 'hal', 'cat') : nominate(later, 'hal', 'dan');
      expect(result.events.some((e) => e.type === 'Executed' || e.type === 'PlayerDied')).toBe(
        false,
      );
      expect(result.win).toBeNull();
      expect(abilityUsed(apply(later, ...result.events), 'hal', role)).toBe(true);
    });
  it('a starpass ends a double Imp turn and releases the old Poisoner’s target', () => {
    const s = apply(table(), mark('cat', 'Acts Twice'), mark('ann', 'Poisoned', 'poisoner', 'fin'));
    expect(abilityWorks(s, 'ann')).toBe(false);
    const result = resolveDemonKill(s, 'cat', 'cat', {}, newId);
    const after = done(apply(s, ...result.events), 'imp', { kind: 'choice', playerIds: ['cat'] });
    expect(after.players.fin!.characterId).toBe('imp');
    expect(abilityWorks(after, 'ann')).toBe(true);
    const plan = buildNightPlan(after, tb, 2);
    expect(
      plan.some(
        (step) => step.kind === 'character' && step.characterId === 'imp' && step.id !== 'imp',
      ),
    ).toBe(false);
    expect(plan.some((step) => step.kind === 'youare' && step.actorIds.includes('fin'))).toBe(true);
  });
});
describe('Godfather starting information on a mixed sheet', () => {
  const draw = (...events: GameEvent[]) =>
    buildGame(
      [
        ['Ann', 'godfather'],
        ['Ben', 'recluse'],
        ['Cat', 'spy'],
        ['Dan', 'drunk', 'empath'],
        ['Eve', 'imp'],
      ],
      [
        extra('bootlegger'),
        { type: 'BootleggerSet', choices: { characterIds: ['godfather'], rules: [] } },
        ...until({ kind: 'night', night: 1 }),
        ...events,
      ],
    );
  const card = (state: GameState, picked?: string[]) => {
    const b = characterModule('godfather').firstNight;
    if (b?.kind !== 'show') throw Error('Godfather');
    return b.card(ctx(state, 'ann'), picked);
  };
  it('keeps the real Drunk and allows one substituted Outsider with no names', () => {
    const s = draw();
    expect(card(s).selection?.ready).toBe(false);
    expect(card(s, ['drunk', 'butler'])).toMatchObject({
      characters: ['drunk', 'butler'],
      people: [],
      selection: { ready: true },
    });
    expect(card(s, ['drunk', 'butler', 'saint']).selection?.ready).toBe(false);
    expect(card(s, ['recluse']).selection?.ready).toBe(false);
    expect(card(s, ['drunk', 'empath']).selection?.ready).toBe(false);
    expect(card(s, ['drunk']).selection?.ready).toBe(true);
  });
  it('uses only working registrations and respects Barista truth', () => {
    const s = draw(mark('cat', 'Poisoned', 'poisoner'));
    expect(card(s, ['drunk', 'butler']).selection?.ready).toBe(false);
    expect(card(draw(mark('ann', 'Sober & Healthy')), []).characters).toEqual(['recluse', 'drunk']);
    expect(card(apply(s, mark('ben', 'Poisoned', 'poisoner'))).selection).toBeUndefined();
  });
  it('requires an explicit clue for a poisoned Godfather, including none', () => {
    const s = draw(mark('ann', 'Poisoned', 'poisoner'));
    expect(card(s).selection?.ready).toBe(false);
    expect(card(s, [])).toMatchObject({ characters: [], selection: { ready: true } });
    expect(card(s, ['butler', 'saint']).selection?.ready).toBe(true);
  });
});
describe('One execution and three independent registrations', () => {
  const mixed = (role: string, ...events: GameEvent[]) =>
    buildGame(
      [
        ['Ann', role],
        ['Ben', 'minstrel'],
        ['Cat', 'imp'],
        ['Dan', 'godfather'],
        ['Eve', 'pacifist'],
        ['Fin', 'virgin'],
        ['Gus', 'bonecollector', 'good'],
      ],
      [...until({ kind: 'day', day: 1 }), { type: 'NominationsOpened' }, ...events],
    );
  const execute = (s: GameState, answers: Record<string, string> = {}) =>
    proposeDayAction(s, { kind: 'execute', playerId: 'ann' }, answers, newId);
  it('can save the Spy even after the Spy trips the Virgin, without a death trigger', () => {
    const s = mixed('spy');
    const result = proposeDayAction(
      s,
      { kind: 'virgin', virginId: 'fin', nominatorId: 'ann' },
      { register: 'yes', pacifist: 'no' },
      newId,
    );
    expect(result.decisions.map((d) => d.id)).toEqual(['register', 'pacifist']);
    const after = apply(s, ...result.events);
    expect(after.players.ann!.alive).toBe(true);
    expect(outsiderDiedToday(after, 1)).toBe(false);
    expect(abilityWorks(after, 'cat')).toBe(true);
  });
  for (const role of ['recluse', 'spy'])
    for (const minstrel of ['yes', 'no'])
      for (const godfather of ['yes', 'no'])
        it(role + ' as Minion ' + minstrel + ' and Outsider ' + godfather, () => {
          const s = mixed(role);
          const result = execute(s, { pacifist: 'yes', minstrel, godfather });
          expect(result.decisions.map((d) => d.id)).toEqual(['pacifist', 'minstrel', 'godfather']);
          const after = apply(s, ...result.events.map((e) => gameEventSchema.parse(e)));
          expect(after.players.ann!.alive).toBe(false);
          expect(outsiderDiedToday(after, 1)).toBe(godfather === 'yes');
          expect(abilityWorks(after, 'cat')).toBe(minstrel === 'no');
          expect(abilityWorks(after, 'gus')).toBe(true);
        });
  it('a poisoned Spy has no optional registrations', () => {
    const s = mixed('spy', mark('ann', 'Poisoned', 'poisoner'));
    const result = execute(s);
    expect(result.decisions).toEqual([]);
    const after = apply(s, ...result.events);
    expect(abilityWorks(after, 'cat')).toBe(false);
    expect(outsiderDiedToday(after, 1)).toBe(false);
  });
  it('a Bone Collector can restore either protection or the Minstrel trigger', () => {
    const s = mixed('butler', die('eve'), mark('eve', 'Has Ability', 'bonecollector', 'gus'));
    expect(execute(s).decisions[0]?.id).toBe('pacifist');
    const m = mixed('baron', die('ben'), mark('ben', 'Has Ability', 'bonecollector', 'gus'));
    expect(abilityWorks(apply(m, ...execute(m).events), 'cat')).toBe(false);
  });
  it('a Recluse killed by a Slayer can register away from Outsider for a different check', () => {
    const s = apply(mixed('recluse'), change('fin', 'slayer'));
    const result = proposeDayAction(
      s,
      { kind: 'slayer', slayerId: 'fin', targetId: 'ann' },
      { register: 'yes', godfather: 'no' },
      newId,
    );
    expect(result.decisions.some((d) => d.id === 'godfather')).toBe(true);
    expect(outsiderDiedToday(apply(s, ...result.events), 1)).toBe(false);
  });
});
