import { expect, it } from 'vitest';
import { playableIds } from '../../../data/scripts/custom';
import type { GameState } from '../../model/state';
import type { GameEvent } from '../../model/events';
import { apply, seatEvents, until, type SeatSpec } from '../../testing/builders';
import { ctx, done, next, die, extra, mark, nightOf } from '../../testing/snv';
import { replay } from '../../reducer';
import { choiceDecisions, resolveChoice } from '../../night/choice';
import { chooseCount, chooseOptional, choosePrompt } from '../../night/behaviour';
import { buildNightPlan, stepBehaviour } from '../../night/plan';
import { alignmentOf } from '../../selectors/players';
import { abilityUsed, abilityWorks } from '../../selectors/status';
import { proposeDayAction } from '../../day/actions';
import { detectWin, duskWin } from '../../resolution/wins';
const sheet = {
  id: 'custom-' + 'f'.repeat(32),
  name: 'After the first hit',
  characterIds: [...playableIds],
};
function night(roles: string[], ...events: GameEvent[]) {
  const seats = roles.map((role, i): SeatSpec => [
    String.fromCharCode(65 + i),
    role,
    role === 'lunatic' ? 'po' : role === 'barista' ? 'good' : undefined,
  ]);
  return replay([
    { type: 'GameCreated', scriptId: sheet.id, customScript: sheet, gameId: 'after-first' },
    ...seatEvents(seats).slice(1),
    ...until({ kind: 'night', night: 2 }),
    ...events,
  ]);
}
function turn(
  s: GameState,
  id: string,
  targets: string[] = [],
  answers: Record<string, string> = {},
  picked: string | null = null,
) {
  const n = nightOf(s);
  const t = buildNightPlan(s, sheet, n).find((step) => step.id === id);
  const b = t && stepBehaviour(t, n);
  if (!t || b?.kind !== 'choose') throw Error('No turn ' + id);
  const c = ctx(s, t.actorIds[0]!);
  const outcome = resolveChoice(c, b, targets, answers, picked);
  return {
    prompt: choosePrompt(b, c),
    count: chooseCount(b, c),
    optional: chooseOptional(b, c),
    decisions: choiceDecisions(c, b, targets, answers, picked),
    outcome,
    after: apply(s, ...outcome.events),
  };
}
const mastermindDay = () => {
  const s = night([
    'imp',
    'mastermind',
    'pithag',
    'poisoner',
    'chef',
    'empath',
    'monk',
    'slayer',
    'sage',
    'butler',
    'gambler',
  ]);
  const day = apply(s, { type: 'DawnReached', night: 2 }, { type: 'NominationsOpened' });
  const kill = proposeDayAction(day, { kind: 'execute', playerId: 'a' }, {}, () => 'id');
  const extra = apply(day, ...kill.events);
  expect(extra.mastermind?.day).toBe(2);
  return extra;
};
it('the Butcher can end the game immediately by executing the Mastermind second', () => {
  const day = apply(
    mastermindDay(),
    { type: 'PlayerSeated', playerId: 'visitor', name: 'Visitor', seatIndex: 11 },
    { type: 'CharacterAssigned', playerId: 'visitor', characterId: 'butcher' },
    { type: 'TravellerAlignmentSet', playerId: 'visitor', alignment: 'good' },
  );
  const killed = proposeDayAction(day, { kind: 'execute', playerId: 'b' }, {}, () => 'id');
  expect(killed.win?.winner).toBe('good');
});
it('the Mastermind cannot keep play going after being poisoned, killed, or changed by the Pit-Hag', () => {
  const s = apply(mastermindDay(), { type: 'NightStarted', night: 3 });
  for (const after of [
    turn(s, 'poisoner', ['b']).after,
    apply(s, die('b')),
    turn(s, 'pithag', ['b'], {}, 'recluse').after,
  ]) {
    expect(detectWin(after)?.winner).toBe('good');
    expect(after.mastermind).toBeNull();
  }
});
it('a fresh Demon prevents an automatic good win at the end of the extra day', () => {
  const s = apply(
    mastermindDay(),
    { type: 'NightStarted', night: 3 },
    { type: 'CharacterChanged', playerId: 'd', characterId: 'po', cause: 'pithag' },
    { type: 'DawnReached', night: 3 },
  );
  expect(duskWin(s, 3)).toBeNull();
  const following = apply(s, { type: 'NightStarted', night: 4 });
  expect(following.mastermind).toBeNull();
  expect(detectWin(apply(following, die('d')))?.winner).toBe('good');
});
const roster = [
  'po',
  'scarletwoman',
  'sage',
  'monk',
  'empath',
  'gambler',
  'chef',
  'lunatic',
  'barista',
];
const twice = (id: string) => mark(id, 'Acts Twice', 'barista', 'i');
const charge = { kind: 'declined' } as const;
const kill = { kind: 'choice' as const, playerIds: ['c'] };
it.each(['po', 'lunatic'])(
  'the %s uses its last choice across both Barista turns and an idle night',
  (id) => {
    const n = night(roster, twice(id === 'po' ? 'a' : 'h'));
    const once = done(n, id, charge);
    expect(turn(once, id + '-twice').count).toBe(3);
    expect(turn(once, id + '-twice').optional).toBe(false);
    expect(turn(once, id + '-twice').prompt).toContain('Choose 3');
    expect(turn(once, id + '-twice').prompt).not.toMatch(/no-one|nobody/);
    const used = done(once, id + '-twice', { kind: 'choice', playerIds: ['c', 'd', 'e'] });
    expect(turn(next(used), id).count).toBe(1);
    const later = next(done(done(n, id, kill), id + '-twice', charge));
    expect(turn(later, id).count).toBe(3);
    expect(turn(next(done(later, id, { kind: 'done' })), id).count).toBe(3);
    const again = apply(later, twice(id === 'po' ? 'a' : 'h'));
    expect(
      turn(done(again, id, { kind: 'choice', playerIds: ['d', 'e', 'f'] }), id + '-twice').count,
    ).toBe(1);
  },
);
it('a Po charge stays with the player who chose nobody and is lost on succession', () => {
  const s = next(
    apply(done(night(roster), 'po', charge), die('a'), {
      type: 'CharacterChanged',
      playerId: 'b',
      characterId: 'po',
      cause: 'scarletwoman',
    }),
  );
  expect(turn(s, 'po').count).toBe(1);
});
it('a Shabaloth self-kill stops its other hit even when the Scarlet Woman takes over', () => {
  const s = night(['shabaloth', ...roster.slice(1)]);
  const result = turn(s, 'shabaloth', ['a', 'c']).after;
  expect(result.players.b?.characterId).toBe('shabaloth');
  expect(result.deaths.map((d) => d.playerId)).toEqual(['a']);
  expect(detectWin(result)).toBeNull();
});
it('the game ends at two living players before a later Po target could change the winner', () => {
  const s = next(
    done(night(roster, die('b'), die('e'), die('f'), die('g'), die('h')), 'po', charge),
  );
  const result = turn(s, 'po', ['c', 'd', 'a']).after;
  expect(detectWin(result)?.winner).toBe('evil');
  expect(result.deaths.slice(5).map((d) => d.playerId)).toEqual(['c']);
});
it('a protected second target does not contradict an earlier death', () => {
  const s = night(['shabaloth', 'soldier', 'monk', 'witch', 'chef', 'empath', 'sage']);
  const { after, outcome } = turn(s, 'shabaloth', ['c', 'b']);
  expect(after.deaths.map((d) => d.playerId)).toEqual(['c']);
  expect(outcome.summary).not.toContain('Nobody dies.');
});
it('a new Mastermind cannot inherit the original extra day', () => {
  const s = apply(
    mastermindDay(),
    { type: 'NightStarted', night: 3 },
    { type: 'CharacterChanged', playerId: 'c', characterId: 'mastermind', cause: 'cacklejack' },
  );
  expect(detectWin(s)).toBeNull();
  const lost = apply(s, die('b'));
  expect(detectWin(lost)?.winner).toBe('good');
});
it('the extra day still has a deciding execution when another Demon was created', () => {
  const day = apply(
    mastermindDay(),
    { type: 'NightStarted', night: 3 },
    { type: 'CharacterChanged', playerId: 'd', characterId: 'po', cause: 'pithag' },
    { type: 'DawnReached', night: 3 },
    { type: 'NominationsOpened' },
  );
  expect(
    proposeDayAction(day, { kind: 'execute', playerId: 'e' }, {}, () => 'id').win?.winner,
  ).toBe('evil');
  expect(
    proposeDayAction(day, { kind: 'execute', playerId: 'c' }, {}, () => 'id').win?.winner,
  ).toBe('good');
});
it('a Barista double and a Toymaker pass do not create a second real or pretend attack', () => {
  for (const id of ['po', 'lunatic']) {
    const n = night(roster, extra('toymaker'), twice(id === 'po' ? 'a' : 'h'));
    const pass = done(n, id, id === 'po' ? { kind: 'declined', toymaker: true } : charge);
    expect(buildNightPlan(pass, sheet, 2).some((s) => s.id === id + '-twice')).toBe(false);
    expect(turn(next(pass), id).count).toBe(3);
  }
});
const copies = [
  'shabaloth',
  'courtier',
  'goon',
  'goon',
  'empath',
  'empath',
  'poisoner',
  'sage',
  'barista',
];
it('the Courtier affects just the selected duplicate', () => {
  const s = night(copies, extra('pope'));
  const ask = turn(s, 'courtier', [], {}, 'empath');
  expect(ask.decisions[0]?.options.map((o) => o.value)).toEqual(['e', 'f']);
  expect(ask.outcome.events).toEqual([]);
  const answer = turn(s, 'courtier', [], { courtierHolder: 'f' }, 'empath').after;
  expect(abilityWorks(answer, 'e')).toBe(true);
  expect(abilityWorks(answer, 'f')).toBe(false);
  expect(abilityUsed(answer, 'b', 'courtier')).toBe(true);
});
it('the Courtier can name the second Goon without the first intercepting the choice', () => {
  const s = night(copies, extra('pope'), mark('a', 'Drunk', 'goon', 'c'), {
    type: 'AlignmentChanged',
    playerId: 'd',
    alignment: 'evil',
    cause: 'goon',
  });
  const answer = turn(s, 'courtier', [], { courtierHolder: 'd' }, 'goon').after;
  expect(alignmentOf(answer.players.d!)).toBe('good');
  expect(abilityWorks(answer, 'b')).toBe(false);
  expect(abilityWorks(answer, 'c')).toBe(true);
});
it.each(['dead', 'poisoned', 'already chosen'])(
  'a %s first Goon does not hide the second Goon',
  (kind) => {
    const s = night(
      copies,
      extra('pope'),
      kind === 'dead'
        ? die('c')
        : kind === 'poisoned'
          ? mark('c', 'Poisoned', 'poisoner', 'g')
          : mark('e', 'Drunk', 'goon', 'c'),
    );
    const result = turn(s, 'shabaloth', ['c', 'd']).after;
    expect(result.players.d?.alive).toBe(true);
    expect(alignmentOf(result.players.d!)).toBe('evil');
    expect(abilityWorks(result, 'a')).toBe(false);
  },
);
it.each([false, true])('each Goon is triggered independently, Spirit of Ivory = %s', (ivory) => {
  const s = night(copies, extra('pope'), ...(ivory ? [extra('spiritofivory')] : []));
  const result = turn(s, 'shabaloth', ['d', 'c']).after;
  expect(
    result.reminders.filter((r) => r.sourceCharacterId === 'goon').map((r) => r.sourcePlayerId),
  ).toEqual(['d', 'c']);
  expect(['d', 'c'].map((id) => alignmentOf(result.players[id]!))).toEqual([
    'evil',
    ivory ? 'good' : 'evil',
  ]);
  expect(result.deaths).toHaveLength(0);
});
it('an earlier hit can remove the poison from a later Goon before the next attack', () => {
  const s = night(copies, extra('pope'), mark('d', 'Poisoned', 'poisoner', 'g'));
  const result = turn(s, 'shabaloth', ['g', 'd']).after;
  expect(result.deaths.map((d) => d.playerId)).toEqual(['g']);
  expect(alignmentOf(result.players.d!)).toBe('evil');
});
it('an earlier Sweetheart can make a later Goon drunk, with no retroactive change', () => {
  const s = night([
    'shabaloth',
    'sweetheart',
    'goon',
    'witch',
    'monk',
    'empath',
    'slayer',
    'sage',
    'chef',
  ]);
  const result = turn(s, 'shabaloth', ['b', 'c'], { '1:sweetheart': 'c' }).after;
  expect(result.deaths.map((d) => d.playerId)).toEqual(['b', 'c']);
  expect(alignmentOf(result.players.c!)).toBe('good');
});
