import { resolveDemonKill } from '../../resolution/demonKill';
import { killPlayer } from '../../resolution/kill';
import { stepNotices } from '../../night/brief';
import { fibbinAtNight } from '../storyteller/fibbin';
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

const crossing = [
  'imp',
  'lunatic',
  'goon',
  'philosopher',
  'poisoner',
  'monk',
  'chef',
  'soldier',
  'empath',
];
const evilGoon: GameEvent = {
  type: 'AlignmentChanged',
  playerId: 'c',
  alignment: 'evil',
  cause: 'goon',
};
const tell = (s: GameState) =>
  buildNightPlan(s, sheet, nightOf(s)).filter(
    (t) => t.id.startsWith('lunatic') && t.kind === 'told',
  );
function pretend(s: GameState, id = 'lunatic') {
  const targets = ['c'];
  const result = turn(s, id, targets);
  return done(result.after, id, { kind: 'choice', playerIds: targets });
}
it('the Lunatic can turn the Goon good and lose the handoff before the real Imp attacks', () => {
  const s = pretend(night(crossing, evilGoon));
  expect(tell(s)).toEqual([]);
  expect(alignmentOf(s.players.c!)).toBe('good');
  expect(abilityWorks(s, 'b')).toBe(false);
  expect(s.deaths).toHaveLength(0);
  const after = turn(s, 'imp', ['c']).after;
  expect(after.players.c!.alive).toBe(false);
  expect(alignmentOf(after.players.c!)).toBe('good');
  expect(abilityWorks(after, 'b')).toBe(true);
  expect(tell(after)).toEqual([]);
});
it('a first-night pretend Pukka pick can also hit a Goon', () => {
  const s = replay([
    { type: 'GameCreated', scriptId: sheet.id, customScript: sheet, gameId: 'first' },
    ...seatEvents([
      ['A', 'pukka'],
      ['B', 'lunatic'],
      ['C', 'goon'],
      ['D', 'monk'],
      ['E', 'spy'],
    ]).slice(1),
    ...until({ kind: 'night', night: 1 }),
    evilGoon,
  ]);
  const picked = pretend(s, 'lunatic-attack');
  expect(tell(picked)).toEqual([]);
  expect(abilityWorks(picked, 'b')).toBe(false);
  expect(alignmentOf(picked.players.c!)).toBe('good');
});
it('a Barista can keep a Lunatic sober through a Goon pick without protecting the Goon from the next choice', () => {
  const s = pretend(night(crossing, evilGoon, mark('b', 'Sober & Healthy')));
  expect(tell(s)).toHaveLength(1);
  expect(alignmentOf(s.players.c!)).toBe('good');
  expect(turn(s, 'imp', ['c']).after.players.c!.alive).toBe(false);
});
it('a poisoned Lunatic still chooses, while a poisoned Goon cannot interfere with a working Lunatic', () => {
  const stopped = pretend(night(crossing, evilGoon, mark('b', 'Poisoned', 'poisoner', 'e')));
  expect(tell(stopped)).toEqual([]);
  expect(alignmentOf(stopped.players.c!)).toBe('good');
  const sent = pretend(night(crossing, evilGoon, mark('c', 'Poisoned', 'poisoner', 'e')));
  expect(tell(sent)).toHaveLength(1);
  expect(alignmentOf(sent.players.c!)).toBe('evil');
});
it('a Philosopher naming a working Goon first is drunk and never gains the ability', () => {
  const s = turn(night(crossing, evilGoon), 'philosopher', [], {}, 'goon').after;
  expect(abilityWorks(s, 'd')).toBe(false);
  expect(alignmentOf(s.players.c!)).toBe('good');
  expect(abilityWorks(s, 'c')).toBe(true);
  expect(abilityUsed(next(s), 'd', 'philosopher')).toBe(true);
  expect(turn(next(s), 'imp', ['d']).after.players.d!.alive).toBe(false);
});
it('an absent Goon can be borrowed, and a later real Goon is drunk until the Philosopher dies', () => {
  const s = turn(
    night(crossing.map((id) => (id === 'goon' ? 'saint' : id))),
    'philosopher',
    [],
    {},
    'goon',
  ).after;
  const later = apply(s, {
    type: 'CharacterChanged',
    playerId: 'c',
    characterId: 'goon',
    cause: 'pithag',
  });
  expect(abilityWorks(later, 'c')).toBe(false);
  const hit = turn(later, 'imp', ['d']);
  expect(hit.after.players.d!.alive).toBe(true);
  expect(alignmentOf(hit.after.players.d!)).toBe('evil');
  expect(hit.after.players.d!.characterId).toBe('philosopher');
  expect(abilityWorks(hit.after, 'a')).toBe(false);
  expect(hit.outcome.summary).toContain('has the Goon');
  const lost = apply(hit.after, die('d'));
  expect(abilityWorks(lost, 'c')).toBe(true);
  expect(abilityWorks(lost, 'a')).toBe(true);
});
it('Goon protection does not hide a lethal attack from the Toymaker when the Barista keeps the Demon sober', () => {
  const s = night(
    ['po', 'soldier', 'goon', 'chef', 'witch'],
    extra('toymaker'),
    die('d'),
    die('e'),
  );
  const forced = (state: GameState) =>
    buildNightPlan(state, sheet, 2).find((t) => t.id === 'po')?.toymaker?.forced;
  expect(forced(s)).toBe(false);
  expect(forced(apply(s, mark('a', 'Sober & Healthy')))).toBe(true);
});
it.each(['sage', 'ravenkeeper'])(
  'a Pukka death leaves the %s clue poisoned only for that life',
  (role) => {
    const start = night(
      ['pukka', role, 'monk', 'imp', 'chef', 'poisoner', 'empath'],
      extra('fibbin'),
    );
    const second = next(turn(start, 'pukka', ['b']).after);
    const death = turn(second, 'pukka', ['g']).after;
    expect(death.players.b?.alive).toBe(false);
    expect(abilityWorks(death, 'b')).toBe(true);
    const step = buildNightPlan(death, sheet, 3).find((t) => t.id === role)!;
    const b = stepBehaviour(step, 3);
    const c = ctx(death, 'b');
    const answer = b?.kind === 'players' ? b.answer(c) : turn(death, role, ['e']).outcome.character;
    expect(answer?.truth).toBeNull();
    expect(answer?.reference).toBe(role === 'sage' ? 'a' : 'chef');
    expect(
      stepNotices(death, step, 3, () => role)
        .map((n) => n.text)
        .join(' '),
    ).toMatch(/poisoned.*Pukka/i);
    expect(fibbinAtNight(c, b, ['e'])).toBe(false);
    const restored = apply(death, { type: 'PlayerResurrected', playerId: 'b', cause: 'professor' });
    expect(ctx(restored, 'b').sober).toBe(true);
    const again = turn(restored, 'imp', ['b']).after;
    expect(ctx(again, 'b').sober).toBe(true);
    expect(ctx(next(death), 'b').sober).toBe(true);
  },
);
it('a Barista keeps the Sage clue true when the Pukka kills a healthy former target', () => {
  const n = night(['pukka', 'sage', 'monk', 'slayer', 'chef', 'poisoner', 'empath']);
  const s = apply(next(turn(n, 'pukka', ['b']).after), mark('b', 'Sober & Healthy'));
  const killed = turn(s, 'pukka', ['g']).after;
  expect(killed.players.b!.alive).toBe(false);
  expect(ctx(killed, 'b').sober).toBe(true);
});
it('a Matron can close a three-player poison loop without disabling the unrelated neighbour', () => {
  const s = night(
    ['nodashii', 'empath', 'sailor', 'courtier', 'poisoner', 'mayor', 'chef', 'matron'],
    { type: 'TravellerAlignmentSet', playerId: 'h', alignment: 'good' },
  );
  const drink = turn(s, 'courtier', [], {}, 'nodashii').after;
  expect(abilityWorks(drink, 'a')).toBe(false);
  const day = apply(turn(next(drink), 'sailor', ['d'], { drunk: 'd' }).after, {
    type: 'DawnReached',
    night: 3,
  });
  const swap: GameEvent = { type: 'MatronChose', matronId: 'h', pairs: [['b', 'c']], worked: true };
  const moved = apply(day, swap);
  const working = (s: GameState) => ['a', 'c', 'd', 'g'].map((id) => abilityWorks(s, id));
  expect(working(day)).toEqual([true, true, false, false]);
  expect(working(moved)).toEqual([false, false, false, true]);
  expect(working(apply(moved, swap))).toEqual(working(day));
  expect(working(apply(moved, { type: 'NightStarted', night: 4 }))).toEqual([
    false,
    true,
    true,
    true,
  ]);
  expect(working(apply(moved, die('d')))).toEqual([true, false, true, false]);
});
it('Barista keeping the Poisoner sober allows a hit on the Minstrel to free the other players', () => {
  const state = night([
    'po',
    'minstrel',
    'poisoner',
    'witch',
    'monk',
    'chef',
    'sage',
    'empath',
    'mayor',
    'barista',
  ]);
  const day = apply(state, { type: 'DawnReached', night: 2 }, { type: 'NominationsOpened' });
  const execution = proposeDayAction(day, { kind: 'execute', playerId: 'd' }, {}, () => 'minstrel');
  const n = apply(
    day,
    ...execution.events,
    { type: 'NightStarted', night: 3 },
    mark('c', 'Sober & Healthy'),
  );
  expect(abilityWorks(n, 'a')).toBe(false);
  const hit = turn(n, 'poisoner', ['b']).after;
  expect(abilityWorks(hit, 'b')).toBe(false);
  expect(abilityWorks(hit, 'a')).toBe(true);
  expect(abilityWorks(hit, 'f')).toBe(true);
});
it('never offers a true Pukka death clue when a working Vortox also requires false information', () => {
  const n = night(['pukka', 'sage', 'monk', 'vortox', 'chef', 'poisoner', 'empath']);
  const s = turn(next(turn(n, 'pukka', ['b']).after), 'pukka', ['g']).after;
  const step = buildNightPlan(s, sheet, 3).find((t) => t.id === 'sage')!;
  const messages = stepNotices(s, step, 3, () => 'id')
    .map((m) => m.text)
    .join(' ');
  expect(messages).toContain('must be false');
  expect(messages).not.toContain('may give true');
});
it('a Goon changing alignment under Tor never prompts a team reveal', () => {
  const n = night(crossing, extra('tor'));
  const pick = turn(n, 'imp', ['c']);
  expect(alignmentOf(pick.after.players.c!)).toBe('evil');
  expect(pick.outcome.summary).not.toContain('show thumbs');
});
const voteDay = (s: GameState) =>
  apply(s, { type: 'DawnReached', night: 2 }, { type: 'NominationsOpened' });
const vote = (s: GameState, answers: Record<string, string> = {}) =>
  proposeDayAction(s, { kind: 'execute', playerId: 'a' }, answers, () => 'new');
it.each(['spy', 'recluse'])(
  'asks whether the Tea Lady protects a Saint next to a %s before ending the game',
  (role) => {
    const s = voteDay(night(['saint', 'tealady', role, 'imp', 'empath', 'monk', 'slayer']));
    const waiting = vote(s);
    expect(waiting.decisions.map((d) => d.id)).toEqual(['tea-a-b']);
    expect(waiting.win).toBeNull();
    expect(waiting.events).toEqual([]);
    const yes = vote(s, { 'tea-a-b': 'yes' });
    expect(yes.win).toBeNull();
    expect(apply(s, ...yes.events).players.a!.alive).toBe(true);
    expect(yes.events).toContainEqual({
      type: 'Executed',
      playerId: 'a',
      survived: true,
      savedBy: 'tealady',
    });
    expect(vote(s, { 'tea-a-b': 'no' }).win?.winner).toBe('evil');
  },
);
it('allows a good Demon to die or survive without changing the Spy’s real team', () => {
  const s = voteDay(
    night(['imp', 'tealady', 'spy', 'butler', 'chef', 'slayer', 'sage'], {
      type: 'AlignmentChanged',
      playerId: 'a',
      alignment: 'good',
      cause: 'goon',
    }),
  );
  expect(vote(s, { 'tea-a-b': 'no' }).win?.winner).toBe('good');
  const protectedGame = apply(s, ...vote(s, { 'tea-a-b': 'yes' }).events);
  expect(detectWin(protectedGame)).toBeNull();
  expect(alignmentOf(protectedGame.players.c!)).toBe('evil');
});
it('checks a Tea Lady before a Mayor bounce and asks independently for the final target', () => {
  const s = night(['mayor', 'tealady', 'spy', 'pukka', 'empath', 'slayer', 'monk']);
  const hit = (a: Record<string, string>) => resolveDemonKill(s, 'd', 'a', a, () => 'new');
  expect(hit({}).decisions.map((d) => d.id)).toEqual(['tea-a-b']);
  expect(hit({ 'tea-a-b': 'yes' }).events).toContainEqual({
    type: 'TeaLadySaved',
    playerId: 'a',
    ladyId: 'b',
  });
  const rebound = { 'tea-a-b': 'no', mayor: 'c' };
  expect(hit(rebound).decisions.map((d) => d.id)).toEqual(['tea-a-b', 'mayor', 'tea-c-b']);
  expect(hit({ ...rebound, 'tea-c-b': 'yes' }).events.some((e) => e.type === 'PlayerDied')).toBe(
    false,
  );
  expect(hit({ ...rebound, 'tea-c-b': 'no' }).events.some((e) => e.type === 'PlayerDied')).toBe(
    true,
  );
});
it('checks protection before a Fang Gu jump, independently of the Recluse registering as an Outsider', () => {
  const s = night(['recluse', 'tealady', 'chef', 'fanggu', 'empath', 'slayer', 'witch']);
  const hit = (a: Record<string, string>) => resolveDemonKill(s, 'd', 'a', a, () => 'new');
  expect(hit({}).decisions.map((d) => d.id)).toEqual(['tea-a-b']);
  expect(hit({ 'tea-a-b': 'yes' }).decisions.map((d) => d.id)).toEqual(['tea-a-b']);
  const jumps = hit({ 'tea-a-b': 'no', fangguRegister: 'yes' });
  expect(jumps.decisions.map((d) => d.id)).toEqual(['tea-a-b', 'fangguRegister']);
  expect(apply(s, ...jumps.events).players.a!.characterId).toBe('fanggu');
});
it('checks each attack afresh, skipping a dead Spy on the second hit', () => {
  const s = night(['monk', 'tealady', 'spy', 'empath', 'shabaloth', 'slayer', 'witch']);
  const hit = turn(s, 'shabaloth', ['c', 'a'], { '1:tea-c-b': 'no' });
  expect(hit.decisions.map((d) => d.id)).toEqual(['1:tea-c-b']);
  expect(hit.after.players.c!.alive).toBe(false);
  expect(hit.after.players.a!.alive).toBe(true);
  const both = turn(s, 'shabaloth', ['c', 'a'], { '1:tea-c-b': 'yes', '2:tea-a-b': 'no' });
  expect(both.after.players.c!.alive).toBe(true);
  expect(both.after.players.a!.alive).toBe(false);
});
it('leaves the Fool’s first life alone if the Tea Lady saves them and asks nothing when registration cannot matter', () => {
  const s = night(['fool', 'tealady', 'spy', 'imp', 'slayer', 'empath', 'assassin']);
  const hit = turn(s, 'imp', ['a'], { 'tea-a-b': 'yes' });
  expect(abilityUsed(hit.after, 'a', 'fool')).toBe(false);
  expect(
    turn(s, 'imp', ['a'], { 'tea-a-b': 'no' }).after.reminders.some(
      (r) => r.label === 'No Ability',
    ),
  ).toBe(true);
  expect(turn(apply(s, mark('c', 'Poisoned', 'poisoner')), 'imp', ['a']).decisions).toEqual([]);
  expect(turn(apply(s, mark('b', 'Drunk', 'sweetheart')), 'imp', ['a']).decisions).toEqual([]);
  expect(killPlayer(s, 'a', 'assassin', {}, () => 'id')).toMatchObject({
    decisions: [],
    died: true,
  });
});
it('stops Pit-Hag deaths at the first win even if later selections would reverse the winner', () => {
  const s = night(
    ['pithag', 'imp', 'chef', 'slayer', 'monk', 'butler', 'empath'],
    die('d'),
    die('e'),
    die('f'),
    die('g'),
  );
  const resolved = turn(s, 'pithag', ['c'], { death1: 'a', death2: 'b', death3: 'c' }, 'pukka');
  expect(resolved.decisions.map((d) => d.id)).toEqual(['death1']);
  expect(resolved.outcome.summary).not.toMatch(/told next|you decide who dies/i);
  expect(resolved.after.deaths.slice(4).map((d) => d.playerId)).toEqual(['a']);
  expect(detectWin(resolved.after)?.winner).toBe('evil');
});
it('stops the Pit-Hag when the last Demon really dies, including behind a first death', () => {
  const s = night(['pithag', 'imp', 'chef', 'slayer', 'monk', 'butler', 'empath']);
  const resolved = turn(s, 'pithag', ['b'], { death1: 'b', death2: 'c' }, 'pukka');
  expect(resolved.decisions.map((d) => d.id)).toEqual(['death1']);
  expect(resolved.after.players.c!.alive).toBe(true);
  expect(detectWin(resolved.after)?.winner).toBe('good');
  const seemed = turn(s, 'pithag', ['b'], { death1: 'b', death2: 'c', death3: 'none' }, 'zombuul');
  expect(seemed.after.players.c!.alive).toBe(false);
  expect(detectWin(seemed.after)).toBeNull();
});
it('continues Pit-Hag decisions for succession, then stops when the successor dies', () => {
  const s = night(['pithag', 'imp', 'chef', 'slayer', 'scarletwoman', 'butler', 'empath']);
  const resolved = turn(s, 'pithag', ['b'], { death1: 'b', death2: 'e', death3: 'c' }, 'pukka');
  expect(resolved.decisions.map((d) => d.id)).toEqual(['death1', 'death2']);
  expect(resolved.after.players.e!.characterId).toBe('pukka');
  expect(resolved.after.players.c!.alive).toBe(true);
  expect(detectWin(resolved.after)?.winner).toBe('good');
});
it('checks whether killing a Traveller first opens a lethal second attack for the Toymaker', () => {
  const s = night(
    ['shabaloth', 'chef', 'apprentice', 'slayer', 'monk', 'witch'],
    extra('toymaker'),
    { type: 'TravellerAlignmentSet', playerId: 'c', alignment: 'good' },
    { type: 'AbilityGained', playerId: 'c', characterId: 'tealady', cause: 'apprentice' },
    die('e'),
    die('f'),
  );
  const attack = turn(s, 'shabaloth', ['c', 'd']);
  expect(detectWin(attack.after)?.winner).toBe('evil');
  const forced = (s: GameState) =>
    buildNightPlan(s, sheet, 2).find((t) => t.id === 'shabaloth')?.toymaker?.forced;
  expect(forced(s)).toBe(true);
  expect(forced(apply(s, mark('c', 'Safe', 'innkeeper')))).toBe(false);
});
it('stops before an extra Harlot death if the target’s death settled the game', () => {
  const s = night(['harlot', 'imp', 'chef', 'monk', 'slayer', 'butler', 'poisoner'], {
    type: 'TravellerAlignmentSet',
    playerId: 'a',
    alignment: 'good',
  });
  const consent = { agree: 'yes', die: 'yes' };
  const hit = turn(s, 'harlot', ['b'], consent);
  expect(detectWin(hit.after)?.winner).toBe('good');
  expect(hit.after.players.a!.alive).toBe(true);
  const ongoing = turn(s, 'harlot', ['c'], consent);
  expect(ongoing.after.players.a!.alive).toBe(false);
});
it('does not add the Grandmother’s death to a game that ended with the grandchild', () => {
  const s = night(
    ['imp', 'chef', 'grandmother', 'monk', 'slayer', 'butler', 'poisoner'],
    {
      type: 'NightStepCompleted',
      night: 2,
      stepId: 'grandmother',
      result: { kind: 'players', playerIds: ['b'] },
    },
    die('d'),
    die('e'),
    die('f'),
    die('g'),
  );
  const hit = turn(s, 'imp', ['b']);
  expect(detectWin(hit.after)?.winner).toBe('evil');
  expect(hit.after.players.c!.alive).toBe(true);
});
it('checks succession separately for the first of two different Demons and keeps the Fang Gu jump exception', () => {
  const s = night(['pithag', 'imp', 'chef', 'slayer', 'scarletwoman', 'butler', 'empath']);
  const two = turn(s, 'pithag', ['c'], { death1: 'b', death2: 'c', death3: 'none' }, 'pukka');
  expect(two.after.players.e!.characterId).toBe('imp');
  expect(detectWin(two.after)).toBeNull();
  expect(
    buildNightPlan(two.after, sheet, 2)
      .filter((t) => t.id === 'imp')
      .map((t) => t.actorIds),
  ).toEqual([['e']]);
  const other = night(['fanggu', 'butler', 'scarletwoman', 'chef', 'empath', 'monk', 'slayer']);
  const jumped = turn(other, 'fanggu', ['b']).after;
  expect(jumped.players.b!.characterId).toBe('fanggu');
  expect(jumped.players.c!.characterId).toBe('scarletwoman');
});
it('applies a private Tea Lady decision to exile after the public vote without recording an execution', () => {
  const s = voteDay(
    night(['butcher', 'tealady', 'recluse', 'imp', 'chef', 'witch', 'monk'], {
      type: 'TravellerAlignmentSet',
      playerId: 'a',
      alignment: 'good',
    }),
  );
  const vote = (answer: string) =>
    proposeDayAction(
      s,
      { kind: 'exile', playerId: 'a' },
      { support: 'yes', 'tea-a-b': answer },
      () => 'id',
    );
  const saved = vote('yes');
  expect(saved.decisions.map((d) => d.id)).toEqual(['support', 'tea-a-b']);
  const after = apply(s, ...saved.events);
  expect(after.players.a!.alive).toBe(true);
  expect(after.executions).toEqual([]);
  expect(apply(s, ...vote('no').events).players.a!.alive).toBe(false);
});
it('does not ask a pointless registration question if another Tea Lady guarantees survival', () => {
  const s = voteDay(
    night(['saint', 'tealady', 'spy', 'imp', 'empath', 'chef', 'tealady'], extra('pope')),
  );
  expect(vote(s).decisions).toEqual([]);
  expect(apply(s, ...vote(s).events).players.a!.alive).toBe(true);
});
it('allows different rulings for two Tea Ladies protecting the same neighbour', () => {
  const s = voteDay(
    night(['saint', 'tealady', 'spy', 'imp', 'empath', 'recluse', 'tealady'], extra('pope')),
  );
  expect(vote(s, { 'tea-a-b': 'yes' }).decisions.map((d) => d.id)).toEqual(['tea-a-b']);
  const second = vote(s, { 'tea-a-b': 'no', 'tea-a-g': 'yes' });
  expect(second.decisions.map((d) => d.id)).toEqual(['tea-a-b', 'tea-a-g']);
  expect(apply(s, ...second.events).players.a!.alive).toBe(true);
  expect(vote(s, { 'tea-a-b': 'no', 'tea-a-g': 'no' }).win?.winner).toBe('evil');
});
