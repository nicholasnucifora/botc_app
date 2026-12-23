import { describe, expect, it } from 'vitest';
import {
  game,
  choose,
  ctx,
  mark,
  die,
  done,
  ids,
  plan,
  next,
  dawn,
  change,
  extra,
  number,
  nightOf,
  notes,
} from '../../testing/snv';
import { choiceDecisions, resolveChoice } from '../../night/choice';
import { characterModule } from '../registry';
import { apply } from '../../testing/builders';
import { abilityWorks, usesLeft } from '../../selectors/status';
import { proposeDayAction } from '../../day/actions';
import { statusNotices } from '../../night/brief';
import { savantRule, savantIdeas, seededRandom } from '../../day/savant';
import type { GameEvent } from '../../model/events';
import type { GameState } from '../../model/state';

const todo = (s: GameState) =>
  plan(s).filter(
    (st) => !s.completedSteps.some((c) => c.night === nightOf(s) && c.stepId === st.id),
  );
const turns = (s: GameState, id: string) =>
  todo(s)
    .filter((st) => st.actorIds[0] === id && st.kind === 'character')
    .map((st) => st.id);
const start = (night: number): GameEvent => ({ type: 'NightStarted', night });
const deadGame = (role: string) =>
  apply(game({ Ann: role }, [], [['Lou', 'bonecollector', 'good']]), die('ann'));

describe('A real Bone Collector visit, including guesses made while dead', () => {
  const guess = (id: string): GameEvent => ({
    type: 'JugglerGuessed',
    jugglerId: id,
    guesses: [
      { playerId: 'ben', characterId: 'dreamer' },
      { playerId: 'hal', characterId: 'witch' },
    ],
  });
  const guesses = (role = 'juggler') => apply(dawn(deadGame(role)), guess('ann'), start(3));
  it('restores the previous day’s guesses only when the dead Juggler regains their ability', () => {
    const n = guesses();
    expect(turns(n, 'ann')).toEqual([]);
    const back = choose(n, 'bonecollector', ['ann']);
    expect(turns(back, 'ann')).toEqual(['juggler']);
    expect(number(back, 'juggler', 'ann').truth).toBe(1);
    expect(turns(apply(back, die('lou')), 'ann')).toEqual([]);
    expect(turns(next(back), 'ann')).toEqual([]);
  });
  it('never turns a bluff into a real guess if the Pit-Hag creates a Juggler later', () => {
    const back = choose(guesses('mutant'), 'bonecollector', ['ann']);
    expect(turns(apply(back, change('ann', 'juggler')), 'ann')).toEqual([]);
  });
  it('restores a Clockmaker first clue for one night only', () => {
    const n = choose(deadGame('clockmaker'), 'bonecollector', ['ann']);
    expect(turns(n, 'ann')).toEqual(['clockmaker']);
    expect(turns(next(n), 'ann')).toEqual([]);
  });
  it('lets a dead Philosopher choose again after spending their first choice', () => {
    const n = choose(
      game({}, [], [['Lou', 'bonecollector', 'good']]),
      'philosopher',
      [],
      'dreamer',
    );
    const back = choose(next(apply(n, die('jo'))), 'bonecollector', ['jo']);
    expect(turns(back, 'jo')[0]).toBe('philosopher');
    const replaced = choose(back, 'philosopher', [], 'oracle');
    expect(turns(replaced, 'jo')).toEqual(['oracle-philosopher']);
    expect(abilityWorks(replaced, 'ben')).toBe(true);
    expect(abilityWorks(replaced, 'ivy')).toBe(false);
    expect(abilityWorks(next(replaced), 'ivy')).toBe(true);
  });
});

describe('Unusual alignments after a Pit-Hag change', () => {
  it('the account of a swap should match the actual alignment on both new tokens', () => {
    const n = apply(
      game({ Hal: 'pithag' }),
      change('ben', 'fanggu'),
      change('dan', 'snakecharmer'),
    );
    const b = characterModule('snakecharmer').night;
    if (b?.kind !== 'choose') throw Error('Expected a Snake Charmer choice');
    const result = resolveChoice(ctx(n, 'dan'), b, ['ben'], {}, null);
    expect(result.summary).toContain('good Fang Gu');
    expect(result.summary).toContain('evil Snake Charmer');
    expect(apply(n, ...result.events).players.dan?.alignmentOverride).toBe('good');
  });
});

describe('A new life starts fresh', () => {
  const revive = (playerId: string): GameEvent => ({
    type: 'PlayerResurrected',
    playerId,
    cause: 'professor',
  });
  const demon = (playerId: string): GameEvent => ({
    type: 'PlayerDied',
    playerId,
    cause: 'demon',
    killerId: 'eve',
  });
  const guess: GameEvent = {
    type: 'JugglerGuessed',
    jugglerId: 'ann',
    guesses: [{ playerId: 'ben', characterId: 'dreamer' }],
  };
  it('a Juggler brought back on night two gets their new first day', () => {
    const n = apply(game({ Ann: 'juggler' }), die('ann'), revive('ann'));
    const fresh = apply(dawn(n), guess, start(3));
    expect(turns(fresh, 'ann')).toEqual(['juggler']);
    expect(turns(apply(dawn(fresh), guess, start(4)), 'ann')).toEqual([]);
  });
  it('a restored Juggler cannot collect guesses left over from an earlier life', () => {
    const n = apply(
      dawn(game({ Ann: 'juggler' }, [], [], 1)),
      guess,
      die('ann'),
      start(2),
      revive('ann'),
    );
    expect(turns(n, 'ann')).toEqual([]);
  });
  it('a second, non-Demon death does not reuse a Sage trigger from earlier that night', () => {
    const n = apply(game({ Ann: 'sage' }), demon('ann'), revive('ann'), die('ann'));
    expect(turns(n, 'ann')).toEqual([]);
  });
  it('a Sage attacked after an earlier non-Demon death gets the killer in their new life', () => {
    const n = apply(game({ Ann: 'sage' }), die('ann'), revive('ann'), demon('ann'));
    expect(turns(n, 'ann')).toEqual(['sage']);
  });
  it('a Juggler losing the role and receiving a new copy overnight cannot collect the old clue', () => {
    const n = apply(
      dawn(game({ Ann: 'juggler' }, [], [], 1)),
      guess,
      start(2),
      change('ann', 'mutant'),
      change('ann', 'juggler'),
    );
    expect(turns(n, 'ann')).toEqual([]);
  });
});

describe('A Philosopher sobering up after choosing while impaired', () => {
  const failed = (role: string) =>
    next(choose(apply(game(), mark('jo', 'Poisoned', 'poisoner')), 'philosopher', [], role));
  it('does not accidentally turn a pretend Savant visit into true information', () => {
    expect(savantRule(dawn(failed('savant')), 'jo')).toBe('any');
  });
  it('still requires false Savant information under a Vortox', () => {
    expect(savantRule(dawn(apply(failed('savant'), change('eve', 'vortox'))), 'jo')).toBe(
      'both-false',
    );
  });
  it('reminds the Storyteller why the borrowed ability never started', () => {
    const n = failed('dreamer');
    expect(
      statusNotices(n, n.players.jo!)
        .map((a) => a.text)
        .join(' '),
    ).toMatch(/did not gain/);
  });
  it('a pretend Mutant cannot be executed for madness', () => {
    expect(notes(dawn(failed('mutant')), 'mutant')).toEqual([]);
  });
  it('a pretend Klutz choosing evil should not blame the Twins or award a loss', () => {
    const n = dawn(apply(failed('klutz'), die('jo')));
    const proposal = proposeDayAction(
      n,
      { kind: 'klutz', klutzId: 'jo', chosenId: 'dan' },
      {},
      () => 'klutz',
    );
    expect(proposal.win).toBeNull();
    expect(proposal.lines[0]?.text).toContain('nothing happens');
  });
});

describe('Role changes at the Traveller boundary', () => {
  function request(
    n: GameState,
    actor: string,
    role: string,
    ids: string[],
    picked: string | null = null,
  ) {
    const b = characterModule(role).night;
    if (b?.kind !== 'choose') throw Error('Expected a choice');
    const c = ctx(n, actor);
    return {
      questions: choiceDecisions(c, b, ids, {}, picked),
      unanswered: resolveChoice(c, b, ids, {}, picked).events,
      allow: resolveChoice(c, b, ids, { travellerChange: 'allow' }, picked).events,
    };
  }
  const table = () =>
    game(
      { Hal: 'pithag', Fin: 'barber' },
      [],
      [
        ['Lou', 'matron', 'good'],
        ['Max', 'barista', 'evil'],
      ],
    );
  it('requires an explicit experimental ruling before a Pit-Hag makes a Traveller a Townsfolk', () => {
    const n = table(),
      result = request(n, 'hal', 'pithag', ['lou'], 'sage');
    expect(result.questions[0]?.id).toBe('travellerChange');
    expect(result.unanswered).toEqual([]);
    expect(apply(n, ...result.allow).players.lou?.characterId).toBe('sage');
    expect(request(n, 'hal', 'pithag', ['lou'], 'dreamer').questions[0]?.id).toBe(
      'travellerChange',
    );
  });
  it('a Barber pair can be two Travellers, but a mixed pair needs a private ruling', () => {
    const n = apply(table(), die('fin'));
    expect(request(n, 'eve', 'barber', ['lou', 'max']).questions).toEqual([]);
    const result = request(n, 'eve', 'barber', ['lou', 'eve']);
    expect(result.questions[0]?.id).toBe('travellerChange');
    expect(result.unanswered).toEqual([]);
    expect(apply(n, ...result.allow).players.lou?.characterId).toBe('vigormortis');
  });
  it('an Apprentice hitting the Demon must not reveal a successful hit by being asked to re-pick', () => {
    const n = apply(game({}, [], [['Lou', 'apprentice', 'good']]), {
      type: 'AbilityGained',
      playerId: 'lou',
      characterId: 'snakecharmer',
      cause: 'apprentice',
    });
    const result = request(n, 'lou', 'snakecharmer', ['eve']);
    expect(result.questions[0]?.options.map((o) => o.value)).toEqual(['stay', 'allow']);
    expect(result.unanswered).toEqual([]);
    expect(request(n, 'lou', 'snakecharmer', ['ben']).questions).toEqual([]);
  });
});

describe('Clockmaker after the Pit-Hag makes another Demon', () => {
  const n = () =>
    choose(
      game({ Ann: 'vortox', Eve: 'oracle', Jo: 'clockmaker', Hal: 'pithag' }),
      'pithag',
      ['eve'],
      'fanggu',
      { death1: 'none' },
    );
  it('uses the closest live Demon to Minion pair, even if the Demon sits later in the circle', () => {
    expect(number(n(), 'clockmaker', 'jo').reference).toBe(1);
  });
  it('prefers a living Demon over a dead one even if the dead one is closer', () => {
    expect(number(apply(n(), die('eve')), 'clockmaker', 'jo').reference).toBe(3);
  });
});

describe('Effects depend on the people who were there at the trigger', () => {
  it('keeps each warning with its own Witch, including a second caster', () => {
    const n = apply(game({}, [], [['Lou', 'apprentice', 'evil']]), {
      type: 'AbilityGained',
      playerId: 'lou',
      characterId: 'witch',
      cause: 'apprentice',
    });
    const d = apply(dawn(choose(choose(n, 'witch', ['ben']), 'witch-apprentice', ['cat'])), {
      type: 'NominationsOpened',
    });
    const curses = notes(d, 'witch');
    expect(curses).toHaveLength(2);
    expect(curses).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/Ben.*Dan/),
        expect.stringMatching(/Cat.*Lou/),
      ]),
    );
  });
  it('a fourth player coming back does not restore a curse that ended at three', () => {
    const n = apply(
      choose(game(), 'witch', ['ben']),
      ...['ann', 'cat', 'fin', 'gus', 'hal', 'ivy', 'jo'].map(die),
    );
    const back = apply(n, { type: 'PlayerResurrected', playerId: 'ann', cause: 'professor' });
    expect(notes(apply(dawn(back), { type: 'NominationsOpened' }), 'witch')).toEqual([]);
    expect(ids(next(back))).toContain('witch');
  });
  it('swapping the Sage token onto the Demon’s dead victim does not retroactively kill a Sage', () => {
    const n = apply(game({ Ann: 'sage', Fin: 'barber' }), die('fin'));
    const swap = choose(choose(n, 'vigormortis', ['ben']), 'barber', ['ann', 'ben']);
    expect(swap.players.ben?.characterId).toBe('sage');
    expect(turns(swap, 'ben')).not.toContain('sage');
  });
});

describe('Barista with a Philosopher', () => {
  const table = () => game({}, [], [['Lou', 'barista', 'good']]);
  const bonus = (n: GameState) => apply(n, mark('jo', 'Acts Twice', 'barista', 'lou'));
  it('can choose again after the first gain and clear the previous drunkenness', () => {
    const n = choose(bonus(table()), 'philosopher', [], 'dreamer');
    expect(turns(n, 'jo')[0]).toBe('philosopher-twice');
    const again = choose(n, 'philosopher-twice', [], 'oracle');
    expect(abilityWorks(again, 'ben')).toBe(true);
    expect(abilityWorks(again, 'ivy')).toBe(false);
    expect(turns(again, 'jo')).toEqual(['oracle-philosopher']);
    expect(turns(next(again), 'jo')).toEqual(['oracle-philosopher']);
  });
  it('a previous night’s gain leaves one fresh Philosopher choice and allows choosing the same spent ability', () => {
    const n = choose(table(), 'philosopher', [], 'seamstress');
    const spent = choose(n, 'seamstress-philosopher', ['ann', 'ben']);
    const later = bonus(next(spent));
    expect(turns(later, 'jo')[0]).toBe('philosopher');
    const fresh = choose(later, 'philosopher', [], 'seamstress');
    expect(turns(fresh, 'jo')).toEqual(['seamstress-philosopher']);
    expect(usesLeft(fresh, 'jo', 'seamstress')).toBe(1);
  });
  it('passing the fresh choice lets an earlier borrowed Dreamer act twice', () => {
    const n = choose(table(), 'philosopher', [], 'dreamer');
    const pass = done(bonus(next(n)), 'philosopher', { kind: 'declined' });
    expect(turns(pass, 'jo')).toEqual(['dreamer-philosopher', 'dreamer-philosopher-twice']);
  });
  it('a second chance clears a failed acquisition from a previous night', () => {
    const poisoned = apply(table(), mark('jo', 'Poisoned', 'poisoner'));
    const n = bonus(next(choose(poisoned, 'philosopher', [], 'artist')));
    const fresh = choose(n, 'philosopher', [], 'dreamer');
    expect(ctx(fresh, 'jo').sober).toBe(true);
    expect(abilityWorks(fresh, 'ben')).toBe(false);
  });
});

describe('Savant history after the grimoire changes', () => {
  const base = () => game({ Ann: 'savant' }, [], [['Lou', 'barista', 'evil']], 1);
  const ideas = (s: GameState) => savantIdeas(dawn(s), 'ann', { random: seededRandom(42) });
  const yes = (s: GameState) =>
    ideas(s)
      .filter((i) => i.truth)
      .map((i) => i.text);
  const ballot = () =>
    apply(
      dawn(base()),
      { type: 'NominationMade', nominationId: 'a', nominatorId: 'ben', nomineeId: 'fin' },
      ...['cat', 'fin'].map((voterId): GameEvent => ({
        type: 'VoteRecorded',
        nominationId: 'a',
        voterId,
        voted: true,
      })),
      start(2),
    );
  it('an Outsider nominated and voting before the Fang Gu jump remains a good Outsider in the report of yesterday', () => {
    const n = choose(apply(ballot(), change('eve', 'fanggu')), 'fanggu', ['fin'], null, {
      arbitrary: 'yes',
    });
    expect(n.players.fin?.characterId).toBe('fanggu');
    expect(yes(n)).toEqual(
      expect.arrayContaining([
        'An Outsider voted yesterday.',
        'An Outsider was nominated yesterday.',
        'No evil players voted yesterday.',
        'No evil player was nominated yesterday.',
      ]),
    );
  });
  it('retains both once-per-game actions when one Philosopher chose the Seamstress and used it before a character change', () => {
    const n = choose(next(base()), 'philosopher', [], 'seamstress');
    const spent = choose(n, 'seamstress-philosopher', ['dan', 'hal']);
    expect(yes(apply(spent, change('jo', 'mutant')))).toContain(
      'The Artist, Philosopher and Seamstress abilities have been used 2 times in total.',
    );
  });
  it('a later Snake Charmer swap cannot rewrite the voter’s team', () => {
    expect(yes(choose(ballot(), 'snakecharmer', ['eve']))).toContain(
      'No evil players voted yesterday.',
    );
  });
  it('remembers a nominator whose token was moved overnight', () => {
    const n = apply(ballot(), change('ben', 'mutant'));
    expect(yes(n)).toContain('The Dreamer nominated yesterday.');
    expect(yes(n)).not.toContain('The Mutant nominated yesterday.');
  });
  it('counts people shown numbers once even after two Barista turns', () => {
    const n = done(done(next(base()), 'oracle', { kind: 'number', value: 1 }), 'oracle-twice', {
      kind: 'number',
      value: 1,
    });
    expect(yes(n)).toContain('Exactly 1 player was shown a number last night.');
  });
  it('both Witch targets count for last night’s hints', () => {
    const n = choose(
      choose(apply(next(base()), mark('dan', 'Acts Twice')), 'witch', ['ben']),
      'witch-twice',
      ['eve'],
    );
    expect(yes(n)).toEqual(
      expect.arrayContaining([
        'The Witch chose a good player last night.',
        'The Witch chose an evil player last night.',
      ]),
    );
  });
  it('a target who became a Minion after a Snake Charmer miss was still a Townsfolk when chosen', () => {
    const n = apply(choose(next(base()), 'snakecharmer', ['ben']), change('ben', 'eviltwin'));
    expect(yes(n)).toContain('The Snake Charmer chose a Townsfolk last night.');
  });
  it('one Townsfolk picking an evil player twice is still just one person', () => {
    const n = done(
      done(next(base()), 'dreamer', {
        kind: 'pair',
        playerIds: ['dan'],
        characterIds: ['witch', 'oracle'],
      }),
      'dreamer-twice',
      { kind: 'pair', playerIds: ['eve'], characterIds: ['vigormortis', 'mutant'] },
    );
    expect(yes(n)).toContain('Exactly 1 Townsfolk chose an evil player last night.');
  });
  it('the Storyteller choosing a Demon for a Barber swap does not count as a player visiting the Savant’s neighbour', () => {
    const n = done(next(base()), 'choose-barber', { kind: 'choice', playerIds: ['ben'] });
    expect(yes(n)).toContain('Neither of your neighbours was chosen by another player last night.');
  });
});

describe('Identity follows fresh tokens', () => {
  it('a Pope copy handed to a new Dreamer still receives a separate choice from the original', () => {
    const n = apply(game({ Ann: 'dreamer', Fin: 'barber' }, [extra('pope')]), die('fin'));
    const swap = choose(n, 'barber', ['ben', 'ivy']);
    expect(
      plan(swap)
        .filter((st) => st.characterId === 'dreamer' && st.kind === 'character')
        .map((st) => st.actorIds[0])
        .sort(),
    ).toEqual(['ann', 'ivy']);
  });
  it('a poisoned Philosopher who only believes they are the Barber does not grant a swap', () => {
    const n = choose(
      apply(game(), mark('jo', 'Poisoned', 'poisoner')),
      'philosopher',
      [],
      'barber',
    );
    expect(ids(apply(next(n), die('jo')))).not.toContain('barber');
  });
});
