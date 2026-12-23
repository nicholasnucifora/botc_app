import { describe, expect, it } from 'vitest';
import { SECTS_AND_VIOLETS as script } from '../../../data/scripts';
import { proposeDayAction } from '../../day/actions';
import { dayNotices } from '../../day/notices';
import { movedPoison, movePoison } from './poison';
import { abnormalSinceDawn } from './mathematician';
import { savantRule } from '../../day/savant';
import { executionWin, detectWin, duskWin } from '../../resolution/wins';
import { canUseFibbin } from '../storyteller/fibbin';
import { knavesInstruction } from '../storyteller/knaves';
import { noteText } from '../../day/note';
import type { GameEvent, StepResult } from '../../model/events';
import type { GameState } from '../../model/state';
import { nightContext, stepNotices } from '../../night/brief';
import { buildNightPlan, stepBehaviour } from '../../night/plan';
import { resolveChoice, changedTonight } from '../../night/choice';
import { resolveDemonKill } from '../../resolution/demonKill';
import { abilityWorks, hasAbility, remindersOn } from '../../selectors/status';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { characterModule } from '../registry';

let serial = 0;
const newId = () => `visit-${++serial}`;
const seats: SeatSpec[] = [
  ['Ann', 'clockmaker'],
  ['Ben', 'dreamer'],
  ['Cat', 'snakecharmer'],
  ['Dan', 'witch'],
  ['Eve', 'vigormortis'],
  ['Fin', 'sweetheart'],
  ['Gus', 'seamstress'],
  ['Hal', 'cerenovus'],
  ['Ivy', 'oracle'],
  ['Jo', 'philosopher'],
];
const extra = (characterId: string): GameEvent => ({
  type: 'StorytellerCharacterAdded',
  characterId,
});
const game = (
  changes: Record<string, string> = {},
  extras: GameEvent[] = [],
  travellers: SeatSpec[] = [],
  night = 2,
) =>
  buildGame(
    [...seats.map(([name, role]): SeatSpec => [name, changes[name] ?? role]), ...travellers],
    [...extras, ...until({ kind: 'night', night })],
    script.id,
  );
const nightOf = (s: GameState) => {
  if (s.phase.kind !== 'night') throw Error('Expected night');
  return s.phase.night;
};
const ctx = (s: GameState, id: string) => nightContext(s, nightOf(s), s.players[id]!, newId);
const plan = (s: GameState) => buildNightPlan(s, script, nightOf(s));
const ids = (s: GameState) => plan(s).map((st) => st.id);
const dawn = (s: GameState) => apply(s, { type: 'DawnReached', night: nightOf(s) });
const next = (s: GameState) => apply(dawn(s), { type: 'NightStarted', night: nightOf(s) + 1 });
const done = (s: GameState, stepId: string, result: StepResult) =>
  apply(s, { type: 'NightStepCompleted', night: nightOf(s), stepId, result });
const die = (playerId: string): GameEvent => ({ type: 'PlayerDied', playerId, cause: 'other' });
const change = (playerId: string, characterId: string): GameEvent => ({
  type: 'CharacterChanged',
  playerId,
  characterId,
  cause: 'pithag',
});
const mark = (
  playerId: string,
  label: string,
  sourceCharacterId = 'barista',
  sourcePlayerId: string | null = null,
): GameEvent => ({
  type: 'ReminderAdded',
  playerId,
  sourceCharacterId,
  sourcePlayerId,
  label,
  expires: 'dusk',
  reminderId: newId(),
});
function choose(
  s: GameState,
  stepId: string,
  players: string[],
  picked: string | null = null,
  answers: Record<string, string> = {},
) {
  const step = plan(s).find((t) => t.id === stepId);
  if (!step) throw Error('Missing ' + stepId);
  const b = stepBehaviour(step, nightOf(s));
  if (b?.kind !== 'choose') throw Error('Not a choice');
  const outcome = resolveChoice(ctx(s, step.actorIds[0]!), b, players, answers, picked);
  return done(
    apply(s, ...outcome.events),
    stepId,
    picked
      ? { kind: 'picked', characterId: picked, playerIds: players }
      : { kind: 'choice', playerIds: players },
  );
}
const notes = (s: GameState, id: string) =>
  dayNotices(s)
    .filter((n) => n.characterId === id)
    .map((n) => noteText(n.parts, s));
const number = (s: GameState, role: string, who: string) => {
  const b = characterModule(role).night;
  if (b?.kind !== 'number') throw Error('Expected number');
  const c = ctx(s, who);
  return { ...b.answer(c), max: b.max(c) };
};

describe('Vigormortis and changing neighbours', () => {
  const kept = () => choose(game(), 'vigormortis', ['dan'], null, { vigormortis: 'cat' });
  it('a dead Minion who becomes an Outsider loses both their ability and their poison', () => {
    const s = apply(kept(), change('dan', 'mutant'));
    expect([hasAbility(s, 'dan'), abilityWorks(s, 'cat')]).toEqual([false, true]);
    expect(notes(dawn(s), 'mutant')).toEqual([]);
  });
  it('removing one dead Minion does not cure the other’s poison, even after another Minion change', () => {
    const two = choose(next(kept()), 'vigormortis', ['hal'], null, { vigormortis: 'ivy' });
    const changed = apply(two, change('dan', 'pithag'), change('hal', 'mutant'));
    expect(hasAbility(changed, 'dan')).toBe(true);
    expect(abilityWorks(changed, 'cat')).toBe(false);
    expect(abilityWorks(changed, 'ivy')).toBe(true);
    expect(ids(next(changed))).toContain('pithag');
  });
  it('a protected Minion who survived cannot poison a neighbour', () => {
    const protectedMinion = apply(
      game({ Ann: 'innkeeper' }),
      mark('dan', 'Safe', 'innkeeper', 'ann'),
    );
    const hit = resolveDemonKill(protectedMinion, 'eve', 'dan', {}, newId);
    expect(hit.decisions).toEqual([]);
    expect(hit.events).toEqual([]);
  });
  it('a protected Outsider cannot trigger or spend the Fang Gu jump', () => {
    const s = apply(
      game({ Ann: 'innkeeper', Eve: 'fanggu' }),
      mark('fin', 'Safe', 'innkeeper', 'ann'),
    );
    const after = choose(s, 'fanggu', ['fin']);
    expect(after.players.eve!.alive).toBe(true);
    expect(after.players.fin!.characterId).toBe('sweetheart');
    expect(choose(next(after), 'fanggu', ['fin']).players.fin!.characterId).toBe('fanggu');
  });
  it('Hindu takes priority over a dead Minion retaining their ability', () => {
    const after = choose(game({}, [extra('hindu')]), 'vigormortis', ['dan']);
    expect(after.deaths[0]?.hindu?.number).toBe(1);
    expect(hasAbility(after, 'dan')).toBe(false);
    expect(abilityWorks(after, 'cat')).toBe(true);
  });
  it('a dead Witch keeps the curse after a Vigormortis kill until that Demon loses the ability', () => {
    const n = choose(game(), 'witch', ['ben']);
    const hit = choose(n, 'vigormortis', ['dan'], null, { vigormortis: 'cat' });
    expect(remindersOn(hit, 'ben').some((r) => r.label === 'Cursed')).toBe(true);
    expect(remindersOn(apply(hit, die('eve')), 'ben')).toEqual([]);
  });
});

it('restoring a dead Vigormortis for one night does not bring back poison from a previous life', () => {
  const s = choose(game({}, [], [['Lou', 'bonecollector', 'good']]), 'vigormortis', ['dan'], null, {
    vigormortis: 'cat',
  });
  const restored = apply(s, die('eve'), mark('eve', 'Has Ability', 'bonecollector', 'lou'));
  expect(hasAbility(restored, 'eve')).toBe(true);
  expect(hasAbility(restored, 'dan')).toBe(false);
  expect(abilityWorks(restored, 'cat')).toBe(true);
});

describe('More than one special rule at once', () => {
  const due = () => {
    const reminder = { when: 'night', attack: true, note: 'Decide before the kill.' } as const;
    return next(
      apply(
        game({ Ben: 'sage' }, [
          extra('angel'),
          extra('hellslibrarian'),
          { type: 'AngelProtectionSet', playerIds: ['ann'] },
        ]),
        die('ann'),
        { type: 'AngelConsequenceSet', deathIndex: 0, reminder: { ...reminder, playerId: 'eve' } },
        { type: 'LibrarianConsequenceSet', playerId: 'eve', reminderId: 'a', reminder },
      ),
    );
  };
  it('redirecting a Vigormortis attack off a Sage prompts for the new Minion’s poison, then keeps the second consequence', () => {
    const hit = choose(due(), 'vigormortis', ['ben'], null, {
      'angel-0': 'redirect',
      'angel-0-target': 'dan',
      vigormortis: 'cat',
    });
    expect(hit.players.ben?.alive).toBe(true);
    expect(ids(hit)).not.toContain('sage');
    expect(hit.players.dan?.alive).toBe(false);
    expect(hasAbility(hit, 'dan')).toBe(true);
    expect(abilityWorks(hit, 'cat')).toBe(false);
    expect(resolveDemonKill(next(hit), 'eve', 'ben', {}, newId).decisions.map((d) => d.id)).toEqual(
      ['librarian-a'],
    );
  });
  it('letting the Angel pass and stopping a Minion death with Hell’s Librarian never creates poison', () => {
    const hit = choose(due(), 'vigormortis', ['dan'], null, {
      'angel-0': 'normal',
      'librarian-a': 'stop',
    });
    expect(hit.players.dan?.alive).toBe(true);
    expect(hit.reminders.filter((r) => r.sourceCharacterId === 'vigormortis')).toHaveLength(0);
    expect(resolveDemonKill(next(hit), 'eve', 'ben', {}, newId).decisions.map((d) => d.id)).toEqual(
      ['angel-0'],
    );
  });
  it('Tor keeps a Snake Charmer swap private and reveals the actual new role only at death', () => {
    const n = choose(game({}, [extra('tor')]), 'snakecharmer', ['eve']);
    expect(plan(n).filter((s) => s.kind === 'youare')).toEqual([]);
    expect(apply(n, die('eve')).deaths.at(-1)?.tor).toEqual({
      characterId: 'snakecharmer',
      alignment: 'good',
    });
  });
  it('Spirit of Ivory limits a Fang Gu jump onto a Revolutionary partner, but protection stops the whole attack first', () => {
    const s = game({ Ann: 'innkeeper', Eve: 'fanggu', Fin: 'mutant' }, [
      extra('revolutionary'),
      { type: 'RevolutionariesPaired', playerIds: ['fin', 'gus'] },
      extra('spiritofivory'),
    ]);
    const attack = (n: GameState) => resolveDemonKill(n, 'eve', 'fin', {}, newId);
    expect(
      attack(s)
        .decisions.find((d) => d.id === 'revolutionary')
        ?.options.map((o) => o.value),
    ).toEqual(['stop']);
    const saved = attack(apply(s, mark('fin', 'Safe', 'innkeeper', 'ann')));
    expect(saved.decisions).toEqual([]);
    expect(saved.events).toEqual([]);
  });
  it('two dead Minions can share one poisoned neighbour, and removing one link leaves the other in place', () => {
    const first = choose(game(), 'vigormortis', ['dan'], null, { vigormortis: 'gus' });
    const both = choose(next(first), 'vigormortis', ['hal'], null, { vigormortis: 'gus' });
    expect(remindersOn(both, 'gus').filter((r) => r.label === 'Poisoned')).toHaveLength(2);
    const one = apply(both, change('hal', 'mutant'));
    expect(abilityWorks(one, 'gus')).toBe(false);
    expect(abilityWorks(apply(one, die('eve')), 'gus')).toBe(true);
  });
  it('an old save without a link can reassign poison after a Matron swap', () => {
    const initial = game({}, [], [['Lou', 'matron', 'good']]);
    const events = resolveDemonKill(initial, 'eve', 'dan', { vigormortis: 'cat' }, newId).events;
    for (const e of events) if (e.type === 'ReminderAdded') delete e.linkedMinionId;
    const d = apply(dawn(apply(initial, ...events)), {
      type: 'SeatsSwapped',
      playerIds: ['ann', 'cat'],
    });
    expect(movedPoison(d)?.minionId).toBe('dan');
    expect(movedPoison(apply(d, ...movePoison(d, 'ann', newId)))).toBeUndefined();
  });
  it('Bone Collector restoring a dead Witch after the Vigormortis died cannot also restore that Demon’s poison', () => {
    const s = choose(
      game({}, [], [['Lou', 'bonecollector', 'good']]),
      'vigormortis',
      ['dan'],
      null,
      { vigormortis: 'cat' },
    );
    const d = apply(dawn(s), die('eve'), mark('dan', 'Has Ability', 'bonecollector', 'lou'), {
      type: 'SeatsSwapped',
      playerIds: ['ann', 'cat'],
    });
    expect(hasAbility(d, 'dan')).toBe(true);
    expect(movedPoison(d)).toBeUndefined();
  });
});

describe('Counting interference at the time it happened', () => {
  it('a poisoned Snake Charmer choosing a non-Demon had a normal miss, even if that player becomes a Demon later', () => {
    const s = apply(game({ Ann: 'mathematician' }), mark('cat', 'Poisoned', 'poisoner'));
    const n = apply(choose(s, 'snakecharmer', ['ben']), change('ben', 'vortox'));
    expect(abnormalSinceDawn(n, 2, 'ann')).toEqual([]);
  });
  it('a poisoned Snake Charmer who failed to swap with the Demon still counts', () => {
    const s = apply(game({ Ann: 'mathematician' }), mark('cat', 'Poisoned', 'poisoner'));
    const n = choose(s, 'snakecharmer', ['eve']);
    expect(abnormalSinceDawn(n, 2, 'ann').map((c) => c.playerId)).toEqual(['cat']);
  });
  it('counts an actual two-false Savant visit and never a normal pair or yesterday’s visit', () => {
    const d = dawn(game({ Ben: 'savant', Eve: 'vortox', Jo: 'mathematician' }, [], [], 1));
    const visit = (truths: boolean[]) =>
      apply(
        d,
        { type: 'SavantTold', savantId: 'ben', statements: ['A', 'B'], truths },
        { type: 'NightStarted', night: 2 },
      );
    const wrong = visit([false, false]);
    expect(abnormalSinceDawn(wrong, 2, 'jo').map((c) => c.playerId)).toEqual(['ben']);
    expect(abnormalSinceDawn(next(wrong), 3, 'jo')).toEqual([]);
    expect(abnormalSinceDawn(visit([true, false]), 2, 'jo')).toEqual([]);
  });
  it('a protected Soldier means it was the attacking Demon whose ability failed', () => {
    const s = game({ Ann: 'mathematician', Ben: 'soldier' });
    const hit = choose(s, 'vigormortis', ['ben']);
    expect(abnormalSinceDawn(hit, 2, 'ann').map((c) => c.playerId)).toEqual(['eve']);
  });
});

describe('Separate sources of madness', () => {
  it('a poisoned Apprentice does not use the real Cerenovus’s health when briefing the Storyteller', () => {
    const n = apply(
      game({}, [], [['Lou', 'apprentice', 'evil']]),
      { type: 'AbilityGained', playerId: 'lou', characterId: 'cerenovus', cause: 'apprentice' },
      mark('lou', 'Poisoned', 'poisoner'),
    );
    const after = choose(n, 'cerenovus-apprentice', ['ann'], 'artist');
    const tell = plan(after).find((st) => st.id === 'cerenovus-apprentice-mad')!;
    expect(
      stepNotices(after, tell, 2, newId)
        .map((v) => v.text)
        .join(' '),
    ).toMatch(/Lou.*drunk or poisoned/);
    expect(notes(dawn(after), 'cerenovus')).toEqual([]);
  });
});

describe('From the public day to a different grimoire', () => {
  const flags = (s: GameState, role: string, id: string) => {
    const b = characterModule(role).night;
    if (b?.kind !== 'yesno') throw Error();
    return b.answer(ctx(s, id)).truth;
  };
  const day = () =>
    dawn(game({ Ann: 'flowergirl', Ben: 'towncrier' }, [], [['Lou', 'matron', 'evil']], 1));
  const record = (s: GameState, nominatorId: string, voterId: string) =>
    apply(
      s,
      { type: 'NominationsOpened' },
      { type: 'NominationMade', nominationId: 'n', nominatorId, nomineeId: 'fin' },
      { type: 'VoteRecorded', nominationId: 'n', voterId, voted: true },
    );
  const night: GameEvent = { type: 'NightStarted', night: 2 };
  it('Flowergirl and Town Crier keep the Demon vote and Minion nomination through both token and seat changes', () => {
    const n = apply(
      record(day(), 'dan', 'eve'),
      { type: 'SeatsSwapped', playerIds: ['eve', 'ann'] },
      night,
      change('dan', 'mutant'),
    );
    const changed = choose(n, 'snakecharmer', ['eve']);
    expect(flags(changed, 'flowergirl', 'ann')).toBe(true);
    expect(flags(changed, 'towncrier', 'ben')).toBe(true);
  });
  it('an evil Traveller nominating and a future Demon voting do not count', () => {
    const n = choose(apply(record(day(), 'lou', 'cat'), night), 'snakecharmer', ['eve']);
    expect(flags(n, 'flowergirl', 'ann')).toBe(false);
    expect(flags(n, 'towncrier', 'ben')).toBe(false);
  });
  it('an erased nomination leaves neither clue behind', () => {
    const n = apply(
      record(day(), 'dan', 'eve'),
      { type: 'NominationRemoved', nominationId: 'n' },
      night,
    );
    expect(flags(n, 'flowergirl', 'ann')).toBe(false);
    expect(flags(n, 'towncrier', 'ben')).toBe(false);
  });
  it('Juggler grades at guess time, even if the Matron moves a player and the Pit-Hag changes their role', () => {
    const d = dawn(game({ Ann: 'juggler', Hal: 'pithag' }, [], [['Lou', 'matron', 'good']], 1));
    const n = apply(
      d,
      {
        type: 'JugglerGuessed',
        jugglerId: 'ann',
        guesses: [{ playerId: 'ben', characterId: 'dreamer' }],
      },
      { type: 'SeatsSwapped', playerIds: ['ben', 'fin'] },
      night,
    );
    const changed = choose(n, 'pithag', ['ben'], 'mutant');
    expect(number(changed, 'juggler', 'ann').truth).toBe(1);
    expect(ids(next(changed))).not.toContain('juggler');
  });
  it('a Mutant execution before nominations satisfies the Vortox and is still optional', () => {
    const d = dawn(game({ Fin: 'mutant', Eve: 'vortox' }));
    expect(notes(d, 'mutant')).toHaveLength(1);
    expect(duskWin(d, 2)?.winner).toBe('evil');
    const action = proposeDayAction(d, { kind: 'execute', playerId: 'fin' }, {}, newId);
    expect(duskWin(apply(d, ...action.events), 2)).toBeNull();
  });
  it.each(['evil', 'good'] as const)(
    'Klutz chooses a living %s Traveller on learning they died',
    (team) => {
      const d = dawn(apply(game({ Fin: 'klutz' }, [], [['Lou', 'barista', team]]), die('fin')));
      const action = proposeDayAction(
        d,
        { kind: 'klutz', klutzId: 'fin', chosenId: 'lou' },
        {},
        newId,
      );
      expect(action.blocked).toBeFalsy();
      expect(action.win?.winner).toBe(team === 'evil' ? 'evil' : undefined);
    },
  );
});

describe('Borrowed abilities and extra characters', () => {
  it('Clockmaker counts a Traveller seat between Demon and Minion, including across the end of the circle', () => {
    const n = game(
      { Ann: 'witch', Dan: 'artist', Hal: 'savant', Eve: 'clockmaker', Jo: 'vigormortis' },
      [],
      [['Lou', 'barista', 'evil']],
      1,
    );
    expect(number(n, 'clockmaker', 'eve').truth).toBe(2);
  });
  it('Dreamer cannot choose the Apprentice, and sees the Philosopher token rather than the gained ability', () => {
    const n = choose(game({}, [], [['Lou', 'apprentice', 'good']]), 'philosopher', [], 'artist');
    const b = characterModule('dreamer').night;
    if (b?.kind !== 'choose') throw Error();
    expect(b.canChoose?.(ctx(n, 'ben'), 'lou')).toBe(false);
    expect(resolveChoice(ctx(n, 'ben'), b, ['jo'], {}, null).pair?.truth).toBe('philosopher');
  });
  it('a Philosopher using Snake Charmer trades for the Demon and leaves a poisoned Philosopher', () => {
    const n = choose(game({ Cat: 'artist' }), 'philosopher', [], 'snakecharmer');
    const changed = choose(n, 'snakecharmer-philosopher', ['eve']);
    expect(changed.players.jo?.characterId).toBe('vigormortis');
    expect(changed.players.eve).toMatchObject({
      characterId: 'philosopher',
      gainedAbility: 'snakecharmer',
    });
    expect(abilityWorks(next(changed), 'eve')).toBe(false);
  });
  it('Seamstress can compare a dead evil Traveller with a living Minion once', () => {
    const s = apply(game({}, [], [['Lou', 'matron', 'evil']]), die('lou'));
    const b = characterModule('seamstress').night;
    if (b?.kind !== 'choose') throw Error();
    const targets = ['lou', 'dan'];
    expect(resolveChoice(ctx(s, 'gus'), b, targets, {}, null).yesNo?.truth).toBe(true);
    expect(ids(next(choose(s, 'seamstress', targets)))).not.toContain('seamstress');
  });
  it('Pope copies do not let the Pit-Hag create a character already in play', () => {
    const n = game({ Hal: 'pithag', Ann: 'dreamer' }, [extra('pope')]);
    expect(choose(n, 'pithag', ['fin'], 'dreamer').players.fin!.characterId).toBe('sweetheart');
  });
  it('Pope copies of the Barber each offer a swap after two real deaths', () => {
    const n = apply(
      game({ Fin: 'barber', Ann: 'barber' }, [extra('pope')]),
      die('ann'),
      die('fin'),
    );
    expect(ids(n).filter((id) => id.startsWith('barber'))).toEqual(['barber', 'barber@2']);
  });
  it('Storm Catcher prevents a Sweetheart death and the drunkenness it would cause', () => {
    const n = game({}, [
      extra('stormcatcher'),
      { type: 'StormCatcherNamed', characterId: 'sweetheart' },
    ]);
    const hit = resolveDemonKill(n, 'eve', 'fin', {}, newId);
    expect(hit.decisions).toEqual([]);
    expect(hit.events.map((e) => e.type)).toEqual(['StormCatcherSaved']);
  });
});

describe('A fresh clue, a special rule or a changed seat', () => {
  it('a Barista-sober Oracle is not an abnormal Vortox clue and a Snake Charmer miss gave no clue', () => {
    const n = apply(game({ Eve: 'vortox', Jo: 'mathematician' }), mark('ivy', 'Sober & Healthy'));
    const answered = done(choose(n, 'snakecharmer', ['ann']), 'oracle', {
      kind: 'number',
      value: 0,
    });
    expect(abnormalSinceDawn(answered, 2, 'jo')).toEqual([]);
  });
  it('a Mathematician counts a Vortox clue once even if a Barista gave that player two turns', () => {
    const n = apply(game({ Eve: 'vortox', Jo: 'mathematician' }), mark('ivy', 'Acts Twice'));
    const told = done(done(n, 'oracle', { kind: 'number', value: 1 }), 'oracle-twice', {
      kind: 'number',
      value: 1,
    });
    expect(abnormalSinceDawn(told, 2, 'jo').map((p) => p.playerId)).toEqual(['ivy']);
  });
  it('a Philosopher gaining the Artist’s ability is not receiving a false clue', () => {
    const n = choose(game({ Eve: 'vortox', Ann: 'mathematician' }), 'philosopher', [], 'artist');
    expect(abnormalSinceDawn(n, 2, 'ann')).toEqual([]);
  });
  it('the Vortox gives both Knaves the same restriction and a Barista lifts it', () => {
    const hosts: GameEvent[] = [
      extra('knaves'),
      { type: 'StorytellerSet', name: 'Mia', rosterId: null },
      { type: 'KnavesSet', name: 'Lou', rosterId: null, liar: 'second' },
      extra('fibbin'),
    ];
    const s = game({ Eve: 'vortox' }, hosts);
    for (const speaker of ['first', 'second'] as const) {
      expect(knavesInstruction(s, speaker, ctx(s, 'ben'))?.rule).toBe('false');
      const safe = apply(s, mark('ben', 'Sober & Healthy'));
      expect(knavesInstruction(safe, speaker, ctx(safe, 'ben'))?.rule).toBe('true');
    }
    expect(canUseFibbin(s, s.players.ben!)).toBe(false);
  });
  it.each(['savant', 'artist'])(
    'an Apprentice with the %s ability gets the same Vortox warning by day as at night',
    (role) => {
      const n = apply(game({ Eve: 'vortox' }, [], [['Lou', 'apprentice', 'good']]), {
        type: 'AbilityGained',
        playerId: 'lou',
        characterId: role,
        cause: 'apprentice',
      });
      expect(ctx(n, 'lou').falseInfo).toBe(true);
      const d = dawn(n);
      expect(notes(d, role).join(' ')).toMatch(/Vortox/);
      if (role === 'savant') expect(savantRule(d, 'lou')).toBe('both-false');
    },
  );
  it('a dead Evil Twin retaining the ability can still punish a good execution, but the pair cannot block a good win', () => {
    const s = game({ Hal: 'eviltwin' }, [{ type: 'TwinChosen', playerId: 'ann' }]);
    const n = choose(s, 'vigormortis', ['hal'], null, { vigormortis: 'ivy' });
    expect(executionWin(dawn(n), 'ann')?.winner).toBe('evil');
    expect(detectWin(apply(n, die('eve')))?.winner).toBe('good');
    expect(executionWin(apply(n, die('eve')), 'ann')).toBeNull();
  });
  it('the Oracle counts an evil Traveller, but an exile cannot satisfy the Vortox', () => {
    const d = apply(dawn(game({ Eve: 'vortox' }, [], [['Lou', 'matron', 'evil']])), {
      type: 'Exiled',
      playerId: 'lou',
    });
    expect(duskWin(d, 2)?.winner).toBe('evil');
    const n = apply(d, { type: 'NightStarted', night: 3 });
    expect(number(n, 'oracle', 'ivy').avoid).toEqual([1]);
  });
  it('a Vigormortis poison can no longer affect a player moved out of range by the Matron', () => {
    const n = choose(game({}, [], [['Lou', 'matron', 'good']]), 'vigormortis', ['dan'], null, {
      vigormortis: 'cat',
    });
    const moved = apply(dawn(n), { type: 'SeatsSwapped', playerIds: ['cat', 'ann'] });
    expect(abilityWorks(moved, 'cat')).toBe(true);
    expect(abilityWorks(moved, 'ann')).toBe(true);
    expect(movedPoison(moved)?.options).toEqual(['gus', 'ann']);
    expect(movePoison(moved, 'cat', newId)).toEqual([]);
    const reset = apply(moved, ...movePoison(moved, 'ann', newId));
    expect(movedPoison(reset)).toBeUndefined();
    expect(abilityWorks(reset, 'ann')).toBe(false);
    expect(abilityWorks(apply(reset, change('dan', 'mutant')), 'ann')).toBe(true);
  });
  it('No Dashii poison immediately follows the Matron swap over a dead Townsfolk and past Travellers', () => {
    const n = apply(game({ Eve: 'nodashii' }, [], [['Lou', 'matron', 'evil']]), die('ann'));
    const moved = apply(dawn(n), { type: 'SeatsSwapped', playerIds: ['cat', 'ann'] });
    expect(abilityWorks(moved, 'cat')).toBe(true);
    expect(abilityWorks(moved, 'ann')).toBe(false);
    expect(abilityWorks(moved, 'gus')).toBe(false);
    expect(abilityWorks(moved, 'lou')).toBe(true);
  });
  it('a Sage killed by the second Demon on an extra turn learns about the attacker, even if their token moves', () => {
    const s = apply(game({ Ann: 'sage', Gus: 'fanggu' }), mark('gus', 'Acts Twice'));
    const hit = choose(choose(s, 'fanggu', ['ivy']), 'fanggu-twice', ['ann']);
    const b = characterModule('sage').night;
    if (b?.kind !== 'players') throw Error();
    expect(b.answer(ctx(hit, 'ann')).truth).toBe('gus');
    const moved = apply(hit, { ...change('gus', 'artist'), cause: 'barber' } as GameEvent);
    expect(b.answer(ctx(moved, 'ann')).truth).toBe('gus');
  });
});
describe('Information and madness with multiple turns', () => {
  it('Barista keeps both Cerenovus assignments on the public targets and in private day notes', () => {
    const s = apply(
      game({}, [], [['Lou', 'barista', 'evil']]),
      mark('hal', 'Acts Twice', 'barista', 'lou'),
    );
    const n = choose(choose(s, 'cerenovus', ['ben'], 'artist'), 'cerenovus-twice', ['ivy'], 'sage');
    expect(ids(n)).toContain('cerenovus-twice-mad');
    const d = dawn(n);
    expect(notes(d, 'cerenovus').join(' ')).toMatch(/Ben.*Artist.*Ivy.*Sage/);
    expect(notes(apply(d, { type: 'NominationsOpened' }), 'cerenovus')).toHaveLength(2);
  });
  it('Oracle must have a selectable false number when everyone is alive under Vortox', () => {
    const info = number(game({ Eve: 'vortox' }), 'oracle', 'ivy');
    expect(info.avoid).toContain(0);
    expect(info.max).toBeGreaterThan(0);
    expect(info.suggestions?.[0]?.value).toBe(1);
  });
  it('a new Barber after a death never grants a retroactive swap', () => {
    const s = apply(game(), die('ann'), change('ann', 'barber'));
    expect(ids(s)).not.toContain('barber');
  });
  it('the Barber swap is triggered by the ability at death even if the token moves later', () => {
    const s = apply(game({ Fin: 'barber' }), die('fin'), change('fin', 'mutant'));
    expect(ids(s)).toContain('barber');
  });
  it('a drunk Barber dying before dusk stays ineffective after sobering up', () => {
    const d = dawn(apply(game({ Fin: 'barber' }), mark('fin', 'Drunk', 'sailor')));
    const n = apply(d, die('fin'), { type: 'NightStarted', night: 3 });
    expect(ids(n)).not.toContain('barber');
  });
  it('the Storyteller chooses which living Demon gets the Barber swap, before handoff', () => {
    const n = apply(game({ Fin: 'barber', Gus: 'vortox' }), die('fin'));
    expect(plan(n).find((s) => s.id === 'barber')?.actorIds.length ?? 0).toBeLessThan(2);
    expect(ids(n)).toContain('choose-barber');
    const selected = done(n, 'choose-barber', { kind: 'choice', playerIds: ['gus'] });
    expect(plan(selected).find((st) => st.id === 'barber')?.actorIds).toEqual(['gus']);
    const b = characterModule('barber').night;
    if (b?.kind !== 'choose') throw Error('Expected Barber swap');
    expect(b.checkPrivately).toBeTruthy();
    expect(changedTonight(ctx(selected, 'gus'), b, ['eve', 'ben'])).toEqual(['eve']);
    expect(changedTonight(ctx(selected, 'gus'), b, ['gus', 'ben'])).toEqual([]);
  });
});
