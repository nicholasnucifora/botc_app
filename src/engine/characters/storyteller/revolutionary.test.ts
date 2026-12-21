import { choiceDecisions, resolveChoice } from '../../night/choice';
import { nightContext } from '../../night/brief';
import { nightBehaviour } from '../registry';
import { alignmentOf } from '../../selectors/players';
import { proposeDayAction } from '../../day/actions';
import {
  canCarryOn,
  handoutOrder,
  handOutDraw,
  handOutReroll,
  partnerTokens,
  givePartnerToken,
  pairDrawProblem,
  pairDrawOptions,
  readyForPairDraw,
  individualDrawSide,
} from '../../setup/handout';
import {
  adjacentSeats,
  revolutionaryHelper,
  mayRegister,
  nightRegistration,
  registrationForAnswer,
  revolutionaryForAnswer,
  oneOfTwoRegistrationProblem,
  registeredView,
  sameTeam,
  revolutionaryProblem,
} from './revolutionary';
import { it, expect } from 'vitest';
import { getScript } from '../../../data/scripts';
import { noteText } from '../../day/note';
import { gameEventSchema } from '../../model/events';
import { openingAnnouncements } from '../../setup/announcements';
import { validateSetup } from '../../setup/validate';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';

const seats: SeatSpec[] = [
  ['Steve', 'monk'],
  ['Ben', 'undertaker'],
  ['Cara', 'soldier'],
  ['Dan', 'spy'],
  ['Eve', 'imp'],
  ['Alex', 'empath'],
];
const add = { type: 'StorytellerCharacterAdded', characterId: 'revolutionary' } as const;
const pair = {
  type: 'RevolutionariesPaired',
  playerIds: ['steve', 'alex'] as [string, string],
} as const;
const random = { type: 'RevolutionaryDrawSet', draw: 'random' } as const;
const good = { ...random, draw: 'good' } as const;
const evil = { ...random, draw: 'evil' } as const;
const night = { type: 'NightStarted', night: 1 } as const;
const day = until({ kind: 'day', day: 1 });
it.each(['trouble-brewing', 'bad-moon-rising', 'sects-and-violets'])(
  'requires a consenting adjacent pair on %s, including the wraparound seats',
  (id) => {
    const state = buildGame(seats, [add], id);
    const script = getScript(id);
    const issues = (s: typeof state) =>
      validateSetup(s, script).filter((i) => i.topic === 'revolutionary');
    expect(issues(state)).toHaveLength(1);
    expect(gameEventSchema.safeParse(pair).success).toBe(true);
    expect(() => apply(state, { ...pair, playerIds: ['steve', 'cara'] })).toThrow();
    const neighbours = apply(state, pair);
    expect(issues(neighbours)[0]?.message).toMatch(/Random, Good or Evil/);
    expect(pairDrawProblem(neighbours)).toMatch(/Random/);
    expect(readyForPairDraw(neighbours)).toBe(false);
    expect(neighbours.revolutionaryDraw).toBeNull();
    const both = apply(neighbours, random);
    expect(issues(both)).toHaveLength(0);
    expect(
      issues(apply(both, { type: 'CharactersSwapped', playerIds: ['eve', 'alex'] })),
    ).toHaveLength(1);
    const words = noteText(
      openingAnnouncements(both, script).find((a) => a.character.id === 'revolutionary')!.words,
      both,
    );
    expect(words).toMatch(/Steve.*Alex/);
    expect(words).not.toMatch(/good|evil|monk|empath/i);
    expect(() => apply(both, night, pair)).toThrow();
    const moved = apply(both, ...day, {
      type: 'SeatsArranged',
      seats: ['steve', 'ben', 'alex', 'dan', 'eve', 'cara'],
    });
    expect(moved.revolutionaries).toEqual(['steve', 'alex']);
  },
);
const id = () => 'mark';
const second = { type: 'NightStarted', night: 2 } as const;
const use = {
  type: 'RevolutionaryRegistered',
  playerId: 'steve',
  characterId: 'chef',
  alignment: null,
} as const;
const remove = { type: 'StorytellerCharacterRemoved', characterId: 'revolutionary' } as const;
it('deals the pair first and keeps later draws and re-rolls away from their tokens', () => {
  const base = buildGame(seats, [add, pair, random]);
  expect(handoutOrder(base)).toEqual(['steve', 'alex', 'ben', 'cara', 'dan', 'eve']);
  for (const pos of [0, 0.2, 0.43, 0.6, 0.81, 0.99]) {
    const drawn = apply(base, ...handOutDraw(base, 0, () => pos));
    const options = partnerTokens(drawn);
    expect(options.length).toBeGreaterThan(0);
    for (const p of options) expect(alignmentOf(p)).toBe(alignmentOf(drawn.players.steve!));
    const matched = apply(drawn, ...givePartnerToken(drawn, options[0]!.id));
    expect(sameTeam(matched, 'steve', 'alex')).toBe(true);
    const rerolled = apply(
      matched,
      ...handOutReroll(matched, 1, [matched.players.alex!.characterId!], () => pos),
    );
    expect(sameTeam(rerolled, 'steve', 'alex')).toBe(true);
    const rest = apply(rerolled, ...handOutDraw(rerolled, 2, () => pos));
    expect(rest.seats).toEqual(base.seats);
    expect(rest.players.alex).toEqual(rerolled.players.alex);
    expect(rest.players.steve).toEqual(drawn.players.steve);
  }
  const small = buildGame(
    seats.filter(([name]) => name !== 'Dan'),
    [add, pair, random],
  );
  expect(pairDrawProblem(small)).toBeNull();
  expect(alignmentOf(apply(small, ...handOutDraw(small, 0, () => 0.999)).players.steve!)).toBe(
    'good',
  );
  expect(() => givePartnerToken(small, 'eve')).toThrow();
});
it('respects a reserved Traveller and checks both teams before drawing', () => {
  const fixed = buildGame(
    [...seats.slice(0, -1), ['Alex', 'matron', 'evil']],
    [
      add,
      pair,
      random,
      { type: 'TravellerPlanned', characterId: 'matron', playerId: 'alex', alignment: 'evil' },
    ],
  );
  expect(pairDrawProblem(fixed)).toBeNull();
  const drawn = apply(fixed, ...handOutDraw(fixed, 0, () => 0));
  expect(alignmentOf(drawn.players.steve!)).toBe('evil');
  expect(partnerTokens(drawn).map((p) => p.id)).toEqual(['alex']);
  expect(handOutDraw(drawn, 1, () => 0.9)).toEqual([]);
  expect(
    pairDrawProblem(buildGame([...seats.slice(0, -1), ['Alex', 'matron']], [add, pair, random])),
  ).toMatch(/Traveller/);
});
const together = { type: 'RevolutionaryWakeSet', together: true } as const;
const separate = { ...together, together: false } as const;
it('records private wake consent for this pair only, including changes after night one', () => {
  const before = buildGame(seats, [add]);
  expect(() => apply(before, together)).toThrow();
  expect(gameEventSchema.safeParse(together).success).toBe(true);
  expect(gameEventSchema.safeParse({ ...together, together: 'true' }).success).toBe(false);
  const ready = apply(before, pair, random);
  expect(ready.revolutionaryWakeTogether).toBeNull();
  const agreed = apply(ready, together);
  expect(openingAnnouncements(agreed, getScript(ready.scriptId))).toEqual(
    openingAnnouncements(ready, getScript(ready.scriptId)),
  );
  expect(apply(agreed, pair).revolutionaryWakeTogether).toBeNull();
  expect(apply(agreed, remove, add).revolutionaryWakeTogether).toBeNull();
  expect(
    apply(agreed, { type: 'PlayerRemoved', playerId: 'alex' }).revolutionaryWakeTogether,
  ).toBeNull();
  const first = apply(agreed, night);
  expect(revolutionaryHelper(first, ['steve'])).toEqual({ actorId: 'steve', helperId: 'alex' });
  expect(revolutionaryHelper(first, ['alex'])).toEqual({ actorId: 'alex', helperId: 'steve' });
  for (const ids of [[], ['ben'], ['steve', 'alex']])
    expect(revolutionaryHelper(first, ids)).toBeNull();
  expect(revolutionaryHelper(apply(first, separate), ['alex'])).toBeNull();
  expect(revolutionaryHelper(apply(first, remove), ['alex'])).toBeNull();
  const later = apply(
    ready,
    ...day,
    separate,
    together,
    { type: 'Executed', playerId: 'steve' },
    second,
  );
  expect(revolutionaryHelper(later, ['alex'])).toEqual({ actorId: 'alex', helperId: 'steve' });
  expect(later.revolutionaryUse).toBeNull();
});
it('the Chambermaid counts the Empath but not a partner who woke just to help', () => {
  const game = buildGame(
    [['Steve', 'soldier'], ['Ben', 'chambermaid'], ['Cara', 'chef'], ...seats.slice(3)],
    [
      add,
      pair,
      good,
      together,
      night,
      {
        type: 'NightStepCompleted',
        stepId: 'empath',
        night: 1,
        result: { kind: 'number', value: 1 },
      },
    ],
    'bad-moon-rising',
  );
  expect(revolutionaryHelper(game, ['alex'])?.helperId).toBe('steve');
  const behaviour = nightBehaviour('chambermaid', 1);
  if (behaviour?.kind !== 'choose') throw Error();
  const ctx = nightContext(game, 1, game.players.ben!, id);
  expect(resolveChoice(ctx, behaviour, ['steve', 'alex'], {}, null).number?.truth).toBe(1);
});

it('keeps both marks after the Matron separates them, through death and a role change', () => {
  const table = buildGame(
    [...seats.slice(0, 3), ['Mia', 'matron', 'good'], ...seats.slice(3)],
    [
      add,
      pair,
      ...day,
      { type: 'MatronChose', matronId: 'mia', pairs: [['steve', 'cara']], worked: true },
    ],
  );
  expect(adjacentSeats(table, 'steve', 'alex')).toBe(false);
  const later = apply(table, { type: 'Executed', playerId: 'steve' }, second, {
    type: 'CharacterChanged',
    playerId: 'alex',
    characterId: 'mayor',
    cause: 'pithag',
  });
  expect(mayRegister(later, 'steve')).toBe(true);
  expect(mayRegister(later, 'alex')).toBe(true);
  expect(mayRegister(later, 'cara')).toBe(false);
  expect(() => apply(later, pair)).toThrow();
});
it('the Undertaker can learn Chef in place of Monk once, only if the partner died by execution', () => {
  const executed = (playerId: string, survived = false) =>
    buildGame(seats, [add, pair, ...day, { type: 'Executed', playerId, survived }, second]);
  const b = nightBehaviour('undertaker', 2);
  if (b?.kind !== 'character') throw Error();
  const state = executed('steve');
  const context = (s: typeof state) => nightContext(s, 2, s.players.ben!, id);
  const ctx = context(state);
  const offer = nightRegistration(ctx, b, [], null);
  expect(offer).toEqual({ ids: ['steve'], kind: 'character' });
  expect(registrationForAnswer(state, offer, use)).toEqual(use);
  expect(registrationForAnswer(state, offer, { ...use, playerId: 'alex' })).toBeNull();
  expect(nightRegistration(context(executed('steve', true)), b, [], null)).toBeNull();
  expect(nightRegistration(context(executed('cara')), b, [], null)).toBeNull();
  expect(nightRegistration({ ...ctx, sober: false }, b, [], null)).toBeNull();
  expect(b.answer({ ...ctx, revolutionary: use }).truth).toBe('chef');
  expect(b.answer(ctx).truth).toBe('monk');
  expect(state.revolutionaryUse).toBeNull();
  const spent = apply(state, use, remove, add);
  expect(spent.players.steve).toEqual(state.players.steve);
  expect(nightRegistration(context(spent), b, [], null)).toBeNull();
  expect(() => apply(spent, { ...use, playerId: 'alex' })).toThrow();
  expect(() => apply(state, { ...use, characterId: 'monk' })).toThrow();
  expect(() => apply(state, { ...use, characterId: 'revolutionary' })).toThrow();
});
it('changes one Empath count without changing the player, and permits both kinds in one table check', () => {
  const state = buildGame(seats, [add, pair, night]);
  const b = nightBehaviour('empath', 1);
  if (b?.kind !== 'number') throw Error();
  const ctx = nightContext(state, 1, state.players.alex!, id);
  const offer = nightRegistration(ctx, b, [], null);
  const flip = { ...use, characterId: null, alignment: 'evil' } as const;
  expect(registrationForAnswer(state, offer, flip)).toEqual(flip);
  expect(registrationForAnswer(state, offer, use)).toBeNull();
  expect(b.answer(ctx).truth).toBe(1);
  expect(b.answer({ ...ctx, state: registeredView(state, flip) }).truth).toBe(2);
  const spent = apply(state, { ...flip, characterId: 'imp' });
  expect(alignmentOf(spent.players.steve!)).toBe('good');
  expect(spent.players.steve!.characterId).toBe('monk');
  expect(mayRegister(spent, 'alex')).toBe(false);
});
it('handles a legacy game with a public pair and clears a setup pair on removal', () => {
  expect(apply(buildGame(seats, [add, ...day]), pair).revolutionaries).toEqual(pair.playerIds);
  expect(buildGame(seats, [add, pair, remove, add]).revolutionaries).toBeNull();
  expect(() => apply(buildGame(seats, [...day]), pair)).toThrow();
});
it('asks for a token only on demand for the Slayer and Virgin and spends only on confirmation', () => {
  const table = buildGame(
    [seats[0]!, ['Ben', 'virgin'], ['Cara', 'slayer'], ...seats.slice(3)],
    [add, pair, ...day],
  );
  const shot = { kind: 'slayer', slayerId: 'cara', targetId: 'steve' } as const;
  const nomination = { kind: 'virgin', virginId: 'ben', nominatorId: 'steve' } as const;
  const normal = { revolutionary: 'normal' };
  const asImp = { revolutionary: 'use', registerToken: 'imp' };
  expect(proposeDayAction(table, shot, {}, id).events).toHaveLength(0);
  expect(
    proposeDayAction(table, shot, { ...asImp, registerToken: 'chef' }, id).events,
  ).toHaveLength(0);
  const miss = apply(table, ...proposeDayAction(table, shot, normal, id).events);
  expect(miss.revolutionaryUse).toBeNull();
  expect(miss.players.steve!.alive).toBe(true);
  const hit = apply(table, ...proposeDayAction(table, shot, asImp, id).events);
  expect(hit.players.steve!.alive).toBe(false);
  expect(hit.players.eve!.alive).toBe(true);
  expect(hit.revolutionaryUse?.characterId).toBe('imp');
  const nominated = apply(table, ...proposeDayAction(table, nomination, asImp, id).events);
  expect(nominated.players.steve!.alive).toBe(true);
  expect(nominated.revolutionaryUse?.characterId).toBe('imp');
  expect(
    apply(table, ...proposeDayAction(table, nomination, normal, id).events).players.steve!.alive,
  ).toBe(false);
});
it.each(['goon', 'snakecharmer', 'fanggu'])(
  'offers both or neither for the %s without spending registration',
  (role) => {
    const demon = role === 'fanggu' ? 'fanggu' : 'imp';
    const target = role === 'fanggu' ? 'butler' : role;
    const state = buildGame(
      [['Steve', target], ...seats.slice(1, 4), ['Eve', demon], seats[5]!],
      [add, pair, ...day, second],
    );
    const actor = role === 'snakecharmer' ? 'steve' : 'eve';
    const choices = actor === 'steve' ? ['eve'] : ['steve'];
    const ctx = nightContext(state, 2, state.players[actor]!, id);
    const b = nightBehaviour(ctx.actor.characterId!, 2);
    if (b?.kind !== 'choose') throw Error();
    expect(choiceDecisions(ctx, b, choices, {}, null).map((d) => d.id)).toContain('revolutionary');
    const choose = (answer: string) =>
      apply(state, ...resolveChoice(ctx, b, choices, { revolutionary: answer }, null).events);
    const both = choose('both');
    expect(alignmentOf(both.players.steve!)).toBe('evil');
    expect(alignmentOf(both.players.alex!)).toBe('evil');
    expect(both.revolutionaryUse).toBeNull();
    const neither = choose('stop');
    expect(alignmentOf(neither.players.steve!)).toBe('good');
    expect(alignmentOf(neither.players.alex!)).toBe('good');
    expect(neither.players.eve!.characterId).toBe(demon);
    expect(neither.players.steve!.alive).toBe(role !== 'goon');
    const ivory = apply(state, { ...add, characterId: 'spiritofivory' });
    const cap = choiceDecisions({ ...ctx, state: ivory }, b, choices, {}, null).find(
      (d) => d.id === 'revolutionary',
    );
    expect(cap?.options.map((o) => o.value)).toEqual(
      role === 'snakecharmer' ? ['stop', 'both'] : ['stop'],
    );
  },
);
it('won’t continue a changed deal that leaves the two partners on opposite sides', () => {
  const table = buildGame(seats, [add, pair, random]);
  const shown = {
    steve: { characterId: 'monk', alignment: null },
    alex: { characterId: 'empath', alignment: null },
  };
  expect(canCarryOn(table, 2, shown)).toBe(true);
  const changed = apply(table, {
    type: 'AlignmentChanged',
    playerId: 'alex',
    alignment: 'evil',
    cause: 'setup',
  });
  expect(canCarryOn(changed, 2, shown)).toBe(false);
});
it('a departing Traveller leaves the other player with the shared use and no new partner', () => {
  const state = buildGame(
    [...seats.slice(0, -1), ['Alex', 'matron', 'good']],
    [add, pair, ...day, { type: 'TravellerLeft', playerId: 'alex' }],
  );
  expect(mayRegister(state, 'alex')).toBe(false);
  expect(mayRegister(state, 'steve')).toBe(true);
  expect(mayRegister(state, 'eve')).toBe(false);
});
it('only applies a two-player clue to the partner and token being shown', () => {
  const clue = {
    type: 'StartingInfoSet',
    characterId: 'washerwoman',
    shownCharacterId: 'chef',
    playerIds: ['steve', 'cara'],
  } as const;
  const state = buildGame(
    [seats[0]!, ['Ben', 'washerwoman'], ...seats.slice(2)],
    [add, pair, night, { ...clue, playerIds: [...clue.playerIds] }],
  );
  const ctx = nightContext(state, 1, state.players.ben!, id);
  const b = nightBehaviour('washerwoman', 1);
  const offer = nightRegistration(ctx, b, [], null);
  expect(offer?.ids).toEqual(['steve']);
  expect(offer?.characterIds).not.toContain('imp');
  expect(registrationForAnswer(state, offer, use)).toEqual(use);
  const draft = { ...ctx, revolutionary: use, state: registeredView(state, use) };
  expect(oneOfTwoRegistrationProblem(draft, 'washerwoman')).toBeNull();
  const result = {
    kind: 'oneOfTwo' as const,
    playerIds: ['steve', 'cara'],
    shownCharacterId: 'chef',
  };
  expect(revolutionaryForAnswer(draft, result)).toEqual([use]);
  expect(revolutionaryForAnswer(draft, { ...result, playerIds: ['ben', 'cara'] })).toEqual([]);
  expect(revolutionaryForAnswer(draft, { ...result, shownCharacterId: 'monk' })).toEqual([]);
  expect(revolutionaryForAnswer(draft, { kind: 'done' })).toEqual([]);
  expect(revolutionaryForAnswer(draft, { kind: 'declined' })).toEqual([]);
  expect(nightRegistration({ ...ctx, fibbin: true }, b, [], null)).toBeNull();
  expect(nightRegistration({ ...ctx, trueInfo: true }, b, [], null)).toBeNull();
});
it.each(['fortuneteller', 'dreamer', 'seamstress', 'ravenkeeper'])(
  'scopes the %s check to the chosen person',
  (role) => {
    const table = buildGame(
      [seats[0]!, ['Ben', role], ...seats.slice(2)],
      [add, pair, ...day, second],
    );
    const b = nightBehaviour(role, 2);
    if (b?.kind !== 'choose') throw Error();
    const ctx = nightContext(table, 2, table.players.ben!, id);
    const choices = ['fortuneteller', 'seamstress'].includes(role) ? ['steve', 'cara'] : ['steve'];
    const offer = nightRegistration(ctx, b, choices, null);
    expect(offer?.ids).toEqual(['steve']);
    expect(nightRegistration(ctx, b, ['eve', 'cara'], null)).toBeNull();
    const register =
      role === 'seamstress'
        ? { ...use, characterId: null, alignment: 'evil' as const }
        : { ...use, characterId: 'imp' };
    const answer = resolveChoice({ ...ctx, revolutionary: register }, b, choices, {}, null);
    if (role === 'seamstress') expect(answer.yesNo?.truth).toBe(false);
    if (role === 'fortuneteller') expect(answer.yesNo?.truth).toBe(true);
    if (role === 'dreamer') expect(answer.pair?.truth).toBe('imp');
    if (role === 'ravenkeeper') expect(answer.character?.truth).toBe('imp');
    expect(table.players.steve!.characterId).toBe('monk');
  },
);
it.each(['trouble-brewing', 'bad-moon-rising', 'sects-and-violets'])(
  'respects the pair draw, including re-rolls and private seat preferences on %s',
  (script) => {
    const paired = buildGame(
      seats,
      [
        add,
        { type: 'DrawSideSet', playerId: 'steve', alignment: 'good' },
        { type: 'DrawSideSet', playerId: 'alex', alignment: 'evil' },
        pair,
      ],
      script,
    );
    expect(individualDrawSide(paired, 'steve')).toBeUndefined();
    expect(pairDrawOptions(paired)).toEqual({ random: true, good: true, evil: true });
    for (const choice of [good, evil, random]) {
      const ready = apply(paired, choice);
      const seen = new Set();
      expect(pairDrawProblem(ready)).toBeNull();
      for (const roll of [0, 0.2, 0.4, 0.6, 0.8, 0.99]) {
        const drawn = apply(ready, ...handOutDraw(ready, 0, () => roll));
        seen.add(alignmentOf(drawn.players.steve!));
        const redraw = apply(
          drawn,
          ...handOutReroll(drawn, 0, [drawn.players.steve!.characterId!], () => 1 - roll - 0.001),
        );
        if (choice !== random) expect(alignmentOf(redraw.players.steve!)).toBe(choice.draw);
        const tokens = partnerTokens(redraw);
        expect(tokens.length).toBeGreaterThan(0);
        // Every token the Storyteller could pick must also be reachable in a random draw.
        const drawnRoles = tokens.map((_, index) => {
          const result = apply(
            redraw,
            ...handOutDraw(redraw, 1, () => (index + 0.5) / tokens.length),
          );
          expect(result.players.steve).toEqual(redraw.players.steve);
          expect(sameTeam(result, 'steve', 'alex')).toBe(true);
          return result.players.alex!.characterId;
        });
        expect(drawnRoles.sort()).toEqual(tokens.map((p) => p.characterId).sort());
        const dealt = apply(redraw, ...givePartnerToken(redraw, tokens[0]!.id));
        const final = apply(
          dealt,
          ...handOutReroll(dealt, 1, [dealt.players.alex!.characterId!], () => roll),
        );
        expect(revolutionaryProblem(final)).toBeNull();
        expect(alignmentOf(final.players.alex!)).toBe(alignmentOf(redraw.players.steve!));
      }
      expect(seen).toEqual(new Set(choice === random ? ['good', 'evil'] : [choice.draw]));
      const words = noteText(
        openingAnnouncements(ready, getScript(script)).find(
          (a) => a.character.id === 'revolutionary',
        )!.words,
        ready,
      );
      expect(words).not.toMatch(/good|evil|random|re-roll/i);
    }
  },
);
it('does not fall back to another team, even for a reserved Traveller or a changed bag', () => {
  const small = buildGame(
    seats.filter(([name]) => name !== 'Dan'),
    [add, pair, evil],
  );
  expect(pairDrawOptions(small).evil).toBe(false);
  expect(pairDrawProblem(small)).toMatch(/No matching/);
  expect(partnerTokens(small)).toHaveLength(0);
  expect(revolutionaryProblem(small)).toMatch(/both evil/);
  const fixed = buildGame(
    [...seats.slice(0, -1), ['Alex', 'matron', 'evil']],
    [
      add,
      pair,
      good,
      { type: 'TravellerPlanned', characterId: 'matron', playerId: 'alex', alignment: 'evil' },
    ],
  );
  expect(pairDrawOptions(fixed)).toEqual({ random: true, good: false, evil: true });
  expect(pairDrawProblem(fixed)).toMatch(/No matching/);
  expect(pairDrawProblem(apply(fixed, evil))).toBeNull();
  const assigned = apply(fixed, evil, { type: 'CharactersSwapped', playerIds: ['steve', 'eve'] });
  expect(revolutionaryProblem(assigned)).toBeNull();
  expect(revolutionaryProblem(apply(assigned, good))).toMatch(/both good/);
});
it('clears the decision for a replacement pair, keeps previous games playable and locks the deal after handout', () => {
  const state = buildGame(seats, [add, pair, evil]);
  const changed = apply(state, { ...pair, playerIds: ['ben', 'cara'] });
  expect(changed.revolutionaryDraw).toBeNull();
  expect(pairDrawProblem(changed)).toMatch(/Random/);
  expect(apply(state, remove).revolutionaryDraw).toBeNull();
  expect(apply(state, { type: 'PlayerRemoved', playerId: 'alex' }).revolutionaryDraw).toBeNull();
  expect(gameEventSchema.safeParse(good).success).toBe(true);
  expect(gameEventSchema.safeParse({ ...good, draw: 'auto' }).success).toBe(false);
  expect(() => buildGame(seats, [add, good])).toThrow();
  const older = buildGame(seats, [add, pair, { type: 'CharactersHandedOut' }]);
  expect(revolutionaryProblem(older)).toBeNull();
  expect(() => apply(older, evil)).toThrow();
  expect(() => apply(state, night, good)).toThrow();
  const interrupted = apply(state, good);
  const shown = { steve: { characterId: 'monk', alignment: null } };
  expect(canCarryOn(interrupted, 1, shown)).toBe(true);
  expect(canCarryOn(state, 1, shown)).toBe(false);
});
it('uses the real alignment of a Lunatic and respects the token of another reserved Traveller', () => {
  const base = buildGame(
    [
      ['Steve', 'lunatic'],
      ['Sam', 'matron', 'evil'],
      ['Eve', 'po'],
      ['Alex', 'sailor'],
    ],
    [
      add,
      pair,
      random,
      { type: 'TravellerPlanned', characterId: 'matron', playerId: 'sam', alignment: 'evil' },
    ],
    'bad-moon-rising',
  );
  expect(pairDrawOptions(base)).toEqual({ random: true, good: true, evil: false });
  expect(partnerTokens(base).map((p) => p.id)).toEqual(['alex']);
  const drawn = apply(base, ...handOutDraw(base, 0, () => 0.95));
  expect(drawn.players.sam!.characterId).toBe('matron');
  expect(alignmentOf(drawn.players.steve!)).toBe('good');
  expect(() => givePartnerToken(drawn, 'sam')).toThrow();
});
it('requires a real Traveller alignment before drawing and checks the choice again when a reservation changes', () => {
  const table = buildGame(
    [...seats.slice(0, -1), ['Alex', 'matron']],
    [
      add,
      pair,
      evil,
      { type: 'TravellerPlanned', playerId: 'alex', characterId: 'matron', alignment: null },
    ],
  );
  expect(pairDrawOptions(table).evil).toBe(true);
  expect(pairDrawProblem(table)).toMatch(/Traveller teams/);
  const decided = apply(table, {
    type: 'TravellerAlignmentSet',
    playerId: 'alex',
    alignment: 'good',
  });
  expect(pairDrawOptions(decided).evil).toBe(false);
  expect(readyForPairDraw(decided)).toBe(false);
  expect(readyForPairDraw(apply(decided, good))).toBe(true);
  expect(pairDrawProblem(decided)).toMatch(/No matching/);
  expect(pairDrawProblem(apply(decided, good))).toBeNull();
});
