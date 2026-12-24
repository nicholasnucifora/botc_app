import { sheetAdvice } from './sheets';
import { it, expect } from 'vitest';
import { mixedSheets } from '../testing/mixedSheets';
import { bagCounts, bagCountGuide, legalTeamCounts } from './counts';
import { randomReadyBag, preparedBagProblem } from './preparedBags';
import { seeded } from '../testing/randomGame';
import { apply, seatEvents, until, type SeatSpec } from '../testing/builders';
import { replay } from '../reducer';
import { buildNightPlan, stepBehaviour } from '../night/plan';
import { mark, ctx, choose, extra, done, next } from '../testing/snv';
import { gameScript } from './bootlegger';
import { stepNotices } from '../night/brief';
import { resolveChoice } from '../night/choice';
import { alignmentOf } from '../selectors/players';
it('distinguishes a playable sheet from an impossible Drunk and checks for Vortox clues', () => {
  const thin = mixedSheets.find((s) => s.name === 'Thin Ice')!;
  expect(sheetAdvice(thin).unavailable).toEqual(['drunk']);
  const add = (ids: string[]) => ({ ...thin, characterIds: [...thin.characterIds, ...ids] });
  expect(sheetAdvice(add(['chef'])).messages).toEqual([]);
  expect(sheetAdvice(add(['chef', 'vortox', 'librarian'])).messages).toEqual([]);
  const empty = mixedSheets.find((s) => s.name === 'No Outsiders')!;
  expect(
    sheetAdvice({
      ...empty,
      characterIds: [...empty.characterIds, 'vortox', 'librarian'],
    }).messages.join(' '),
  ).toContain('Librarian');
  expect(
    sheetAdvice({ ...empty, characterIds: [...empty.characterIds, 'librarian'] }).messages,
  ).toEqual([]);
});
const head = mixedSheets.find((s) => s.name === 'Head Count')!;
it('keeps a 13-player Baron and Vigormortis deal valid after shuffling the tokens', () => {
  const r = randomReadyBag(head, 13, { random: seeded(3031) });
  if ('problem' in r) throw Error(r.problem);
  expect(
    preparedBagProblem(head, { ...r.bag, ...r.extras, storytellerCharacters: [], playerCount: 13 }),
  ).toBeNull();
});
it.each([5, 7, 10, 13])(
  'a zero base at %i lets the Storyteller choose the order, independent of seat order',
  (n) => {
    const ids = ['baron', 'vigormortis'];
    const outs = (tokens: string[]) => legalTeamCounts(n, tokens, [], head).map((c) => c.outsider);
    expect(outs(ids)).toEqual([1, 2]);
    expect(outs([...ids].reverse())).toEqual([1, 2]);
    for (const effect of [-1, 0] as const) {
      const picks = { vigormortis: effect };
      const guide = bagCountGuide(head, n, ids, [], bagCounts(ids), picks)!;
      expect(guide.expected?.outsider).toBe(2 + effect);
      expect(guide.changes.find((c) => c.id === 'vigormortis')?.selected).toBe(effect);
      const r = randomReadyBag(head, n, {
        keep: [...ids, ...(n >= 10 ? ['spy'] : []), ...(n >= 13 ? ['poisoner'] : [])],
        outsiderChoices: picks,
        random: seeded(n),
      });
      if ('problem' in r) throw Error(r.problem);
      expect(bagCounts(r.bag.characterIds).outsider).toBe(2 + effect);
      expect(
        preparedBagProblem(head, {
          ...r.bag,
          ...r.extras,
          storytellerCharacters: [],
          playerCount: n,
        }),
      ).toBeNull();
    }
  },
);
it('distinguishes the zero base from an existing Outsider and recognises other additions', () => {
  expect(legalTeamCounts(8, ['vigormortis', 'baron'], [], head).map((c) => c.outsider)).toEqual([
    2,
  ]);
  expect(
    legalTeamCounts(7, ['vigormortis', 'godfather'], [], head, { godfather: 1 }).map(
      (c) => c.outsider,
    ),
  ).toEqual([0, 1]);
  expect(
    legalTeamCounts(7, ['vigormortis'], ['sentinel'], head, { sentinel: 1 }).map((c) => c.outsider),
  ).toEqual([0, 1]);
});
it.each(['spy', 'recluse'] as const)(
  'offers legal Dreamer registrations for a healthy %s only',
  (target) => {
    const s = mixedSheets[0]!;
    const n = replay([
      { type: 'GameCreated', scriptId: s.id, customScript: s, gameId: 'test' },
      ...seatEvents([
        ['Ann', 'dreamer'],
        ['Ben', target],
        ['Cal', 'chambermaid'],
        ['Dom', 'imp'],
        ['Erin', 'sage'],
        ...(target === 'recluse' ? [['Fran', 'poisoner'] as SeatSpec] : []),
      ]).slice(1),
      ...until({ kind: 'night', night: 2 }),
    ]);
    const dream = (
      state: typeof n,
      instructions: { fibbin?: boolean; knavesLie?: boolean } = {},
    ) => {
      const b = stepBehaviour(
        buildNightPlan(state, gameScript(state), 2).find((t) => t.characterId === 'dreamer')!,
        2,
      );
      if (b?.kind !== 'choose') throw Error('Missing Dreamer');
      return resolveChoice({ ...ctx(state, 'ann'), ...instructions }, b, ['ben'], {}, null).pair!;
    };
    expect(dream(n).truth).toBe(target);
    expect(dream(n).options.map((o) => o.value)).toContain(
      target === 'spy' ? 'empath' : 'poisoner',
    );
    expect(dream(n).options.map((o) => o.value)).not.toContain(target === 'spy' ? 'imp' : 'sage');
    expect(dream(apply(n, mark('ben', 'Poisoned', 'poisoner'))).options).toEqual([]);
    expect(dream(apply(n, mark('ann', 'Sober & Healthy'))).options).toEqual([]);
    const underVortox = apply(n, {
      type: 'CharacterChanged',
      playerId: 'dom',
      cause: 'pithag',
      characterId: 'vortox',
    });
    for (const pair of [
      dream(underVortox),
      dream(n, { fibbin: true }),
      dream(n, { knavesLie: true }),
    ]) {
      expect(pair.truth).toBeNull();
      expect(pair.avoid).toEqual([target]);
    }
    expect(dream(apply(underVortox, mark('ann', 'Sober & Healthy'))).truth).toBe(target);
    expect(dream(apply(underVortox, mark('ann', 'Poisoned', 'poisoner'))).avoid).toEqual([target]);
  },
);
it('a Pit-Hag can quietly keep a new Drunk on the same starting token without another clue', () => {
  const s = mixedSheets.find((s) => s.name === 'Changing Hands')!;
  const n = replay([
    { type: 'GameCreated', scriptId: s.id, customScript: s, gameId: 'test' },
    ...seatEvents([
      ['Ann', 'pithag'],
      ['Ben', 'clockmaker'],
      ['Cal', 'monk'],
      ['Dom', 'imp'],
      ['Erin', 'sage'],
    ]).slice(1),
    ...until({ kind: 'night', night: 2 }),
  ]);
  const changed = choose(n, 'pithag', ['ben'], 'drunk');
  const same = apply(changed, {
    type: 'DrunkCharacterChosen',
    playerId: 'ben',
    believedCharacterId: 'clockmaker',
  });
  expect(
    buildNightPlan(same, gameScript(same), 2).filter(
      (t) => t.actorIds.includes('ben') && (t.kind === 'youare' || t.characterId === 'clockmaker'),
    ),
  ).toEqual([]);
  expect(
    choose(
      apply(same, { type: 'DawnReached', night: 2 }, { type: 'NightStarted', night: 3 }),
      'pithag',
      ['cal'],
      'drunk',
    ).players.cal?.characterId,
  ).toBe('monk');
});
const pending = (s: ReturnType<typeof replay>, night = 2) =>
  buildNightPlan(s, gameScript(s), night).filter(
    (t) =>
      t.kind === 'character' &&
      !s.completedSteps.some((c) => c.night === night && c.stepId === t.id),
  );
it.each([true, false])(
  'a Barber moves a Pit-Hag Drunk after the first pretend clue, Drunk selected first = %s',
  (first) => {
    const sheet = mixedSheets.find((s) => s.name === 'Changing Hands')!;
    const n = replay([
      { type: 'GameCreated', scriptId: sheet.id, customScript: sheet, gameId: 'swap' },
      ...seatEvents([
        ['Ann', 'pithag'],
        ['Ben', 'empath'],
        ['Cal', 'monk'],
        ['Dom', 'imp'],
        ['Erin', 'barber'],
        ['Fran', 'gambler'],
      ]).slice(1),
      ...until({ kind: 'night', night: 2 }),
    ]);
    const made = apply(choose(n, 'pithag', ['ben'], 'drunk'), {
      type: 'DrunkCharacterChosen',
      playerId: 'ben',
      believedCharacterId: 'clockmaker',
    });
    const clue = pending(made).find((t) => t.characterId === 'clockmaker')!;
    expect(clue.actorIds).toEqual(['ben']);
    const told = done(made, clue.id, { kind: 'number', value: 2 });
    const killed = choose(told, 'imp', ['erin']);
    const swap = choose(killed, 'barber', first ? ['ben', 'cal'] : ['cal', 'ben']);
    expect(swap.players.cal?.characterId).toBe('drunk');
    expect(swap.players.cal?.believedCharacterId).toBe('clockmaker');
    const show = pending(swap).filter((t) => t.characterId === 'clockmaker');
    expect(show.map((t) => t.actorIds)).toEqual([['cal']]);
    expect(show[0]?.first).toBe(true);
    expect(pending(next(swap), 3).some((t) => t.characterId === 'clockmaker')).toBe(false);
  },
);
it.each([true, false])(
  'a Barber cannot repeat an already spent pretend Monk visit in either order, Drunk first = %s',
  (first) => {
    const sheet = mixedSheets.find((s) => s.name === 'Changing Hands')!;
    const n = replay([
      { type: 'GameCreated', scriptId: sheet.id, customScript: sheet, gameId: 'swap' },
      ...seatEvents([
        ['Ann', 'poisoner'],
        ['Ben', 'drunk', 'monk'],
        ['Cal', 'slayer'],
        ['Dom', 'imp'],
        ['Erin', 'barber'],
        ['Fran', 'gambler'],
        ['Gia', 'sage'],
        ['Helen', 'professor'],
        ['Ian', 'virgin'],
      ]).slice(1),
      ...until({ kind: 'night', night: 2 }),
    ]);
    const acted = choose(n, 'monk', ['cal']);
    const killed = choose(acted, 'imp', ['erin']);
    const swap = choose(killed, 'barber', first ? ['ben', 'cal'] : ['cal', 'ben']);
    expect(swap.players.cal?.believedCharacterId).toBe('monk');
    expect(pending(swap).filter((t) => t.characterId === 'monk')).toEqual([]);
    expect(
      pending(next(swap), 3)
        .filter((t) => t.characterId === 'monk')
        .map((t) => t.actorIds),
    ).toEqual([['cal']]);
  },
);
it('an actual Empath and a new Drunk who thinks they are one get separate ongoing visits', () => {
  const s = apply(choose(night(), 'pithag', ['cal'], 'drunk'), {
    type: 'DrunkCharacterChosen',
    playerId: 'cal',
    believedCharacterId: 'empath',
  });
  const visits = pending(s).filter((t) => t.characterId === 'empath');
  expect(visits.map((t) => t.actorIds[0]).sort()).toEqual(['ben', 'cal']);
  const told = done(s, visits[0]!.id, { kind: 'number', value: 1 });
  expect(pending(told).filter((t) => t.characterId === 'empath')).toEqual([visits[1]]);
  expect(pending(next(told), 3).filter((t) => t.characterId === 'empath')).toHaveLength(2);
});
const night = (tor = false) => {
  const s = mixedSheets.find((s) => s.name === 'Changing Hands')!;
  return replay([
    { type: 'GameCreated', scriptId: s.id, customScript: s, gameId: 'test' },
    ...seatEvents([
      ['Ann', 'pithag'],
      ['Ben', 'empath'],
      ['Cal', 'monk'],
      ['Dom', 'imp'],
      ['Erin', 'sage'],
      ['Fran', 'slayer'],
      ['Grace', 'professor'],
    ]).slice(1),
    ...(tor ? [extra('tor')] : []),
    ...until({ kind: 'night', night: 2 }),
  ]);
};
it.each([true, false])(
  'the Pit-Hag can create a Drunk without showing their real token, Tor %s',
  (tor) => {
    const s = night(tor);
    const plan = (state: typeof s) => buildNightPlan(state, gameScript(state), 2);
    const b = stepBehaviour(
      plan(s).find((step) => step.characterId === 'pithag')!,
      2,
    );
    if (b?.kind !== 'choose') throw Error('Expected a choice');
    expect(b.character!.choices(ctx(s, 'ann'))).toContain('drunk');
    const n = choose(s, 'pithag', ['ben'], 'drunk');
    expect(n.players.ben?.characterId).toBe('drunk');
    expect(alignmentOf(n.players.ben!)).toBe('good');
    const pick = plan(n).find((t) => t.id.startsWith('choose-disguise-'))!;
    expect(pick.actorIds).toEqual(['ben']);
    expect(plan(n).some((t) => t.kind === 'youare')).toBe(false);
    const choice = stepBehaviour(pick, 2);
    if (choice?.kind !== 'decide') throw Error('No private choice');
    const c = ctx(n, 'ben');
    const roles = choice.decisions(c, {})[0]!.options.map((o) => o.value);
    expect(roles).toContain('empath');
    expect(roles).not.toContain('imp');
    const after = apply(n, ...choice.resolve(c, { believes: 'clockmaker' }).events);
    const reveal = plan(after).find((t) => t.kind === 'youare');
    expect(reveal?.characterId).toBe(tor ? undefined : 'clockmaker');
    if (reveal)
      expect(
        stepNotices(after, reveal, 2, () => 'tmp')
          .map((n) => n.text)
          .join(' '),
      ).toContain('is the Drunk');
    expect(
      plan(after).some(
        (t) =>
          t.characterId === 'clockmaker' && t.kind === 'character' && t.actorIds.includes('ben'),
      ),
    ).toBe(true);
  },
);
