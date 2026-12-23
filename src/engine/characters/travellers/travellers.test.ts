import { describe, expect, it } from 'vitest';
import { TROUBLE_BREWING } from '../../../data/scripts';
import { dayActors, dayIsOver, proposeDayAction } from '../../day/actions';
import { matronPlan, matronLimit } from '../../day/matron';
import type { DayAction } from '../../day/actions';
import { canNominate, canVote, theBlock, voteCount } from '../../day/nominations';
import { noteText } from '../../day/note';
import { dayNotices } from '../../day/notices';
import type { GameEvent } from '../../model/events';
import type { GameState } from '../../model/state';
import type { NightBehaviour } from '../../night/behaviour';
import { nightContext } from '../../night/brief';
import { buildNightPlan, stepBehaviour, stepTitle } from '../../night/plan';
import type { Answers } from '../../resolution/decisions';
import { abilityStatus, abilityWorks, hasAbility, usesLeft } from '../../selectors/status';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { characterModule } from '../registry';

let ids = 0;
const newId = () => `r${++ids}`;

/** Trouble Brewing, clockwise from Ann, with Travellers added per test (they're always allowed). */
const SEATS: SeatSpec[] = [
  ['Ann', 'slayer'],
  ['Ben', 'fortuneteller'],
  ['Cat', 'empath'],
  ['Dan', 'poisoner'],
  ['Eve', 'imp'],
  ['Fin', 'washerwoman'],
  ['Gus', 'spy'],
];

const game = (travellers: SeatSpec[], events: GameEvent[]) =>
  buildGame([...SEATS, ...travellers], events);

const night = (state: GameState) => (state.phase.kind === 'night' ? state.phase.night : 1);
const plan = (state: GameState) => buildNightPlan(state, TROUBLE_BREWING, night(state));
const planIds = (state: GameState) => plan(state).map((s) => s.id);
const ctxFor = (state: GameState, playerId: string) =>
  nightContext(state, night(state), state.players[playerId]!, newId);
const act = (state: GameState, action: DayAction, answers: Answers = {}) =>
  proposeDayAction(state, action, answers, newId);
const texts = (lines: ReadonlyArray<{ text: string }>) => lines.map((l) => l.text).join(' ');

function behaviour<K extends NightBehaviour['kind']>(id: string, kind: K) {
  const b = characterModule(id).night;
  if (b?.kind !== kind) throw new Error(`${id} isn't ${kind}`);
  return b as Extract<NightBehaviour, { kind: K }>;
}

/** A night step done, with its effects first (as the app records it). */
function complete(state: GameState, stepId: string, effects: GameEvent[] = []) {
  return apply(state, ...effects, {
    type: 'NightStepCompleted',
    night: night(state),
    stepId,
    result: { kind: 'done' },
  });
}

const died = (playerId: string): GameEvent => ({ type: 'PlayerDied', playerId, cause: 'other' });
const reminder = (
  playerId: string,
  label: string,
  sourceCharacterId: string,
  sourcePlayerId: string | null,
  expires: 'dusk' | 'never' = 'dusk',
): GameEvent => ({
  type: 'ReminderAdded',
  reminderId: newId(),
  playerId,
  label,
  sourceCharacterId,
  sourcePlayerId,
  expires,
});
const usedUp = (playerId: string, characterId: string) =>
  reminder(playerId, 'No Ability', characterId, null, 'never');

describe('Barista: their ability works twice', () => {
  const barista = (state: GameState, who: string, what: 'twice' | 'sober') =>
    behaviour('barista', 'decide').resolve(ctxFor(state, 'kim'), { who, what });

  it('wakes them again straight after, for a second go', () => {
    const start = game([['Kim', 'barista', 'good']], until({ kind: 'night', night: 2 }));
    const state = complete(start, 'barista', barista(start, 'ben', 'twice').events);
    const ids = planIds(state);
    expect(ids.indexOf('fortuneteller-twice')).toBe(ids.indexOf('fortuneteller') + 1);
    const again = plan(state).find((s) => s.id === 'fortuneteller-twice')!;
    expect(stepTitle(again)).toBe('Fortune Teller again');
    expect(stepBehaviour(again, 2)?.kind).toBe('choose');
    // Done steps keep their place.
    const done = complete(complete(upTo(state, 'fortuneteller'), 'fortuneteller'), again.id);
    const after = planIds(done);
    expect(after.indexOf('fortuneteller-twice')).toBe(after.indexOf('fortuneteller') + 1);
  });

  it('only for the one they chose, and not with "sober and healthy"', () => {
    const start = game([['Kim', 'barista', 'good']], until({ kind: 'night', night: 2 }));
    const state = complete(start, 'barista', barista(start, 'ben', 'sober').events);
    expect(planIds(state).some((id) => id.endsWith('-twice'))).toBe(false);
  });

  it('a once-per-game ability not used yet works twice; one used before, once more', () => {
    const day2 = (before: GameEvent[]) =>
      game(
        [['Kim', 'barista', 'good']],
        [
          ...until({ kind: 'day', day: 1 }),
          ...before,
          { type: 'NightStarted', night: 2 },
          reminder('ann', 'Acts Twice', 'barista', 'kim'),
          { type: 'DawnReached', night: 2 },
        ],
      );
    let state = day2([]);
    expect(usesLeft(state, 'ann', 'slayer')).toBe(2);
    const first = act(state, { kind: 'slayer', slayerId: 'ann', targetId: 'ben' });
    expect(texts(first.lines)).toContain('they can shoot once more today');
    state = apply(state, ...first.events);
    expect(dayActors(state).slayers[0]?.id).toBe('ann');
    state = apply(
      state,
      ...act(state, { kind: 'slayer', slayerId: 'ann', targetId: 'cat' }).events,
    );
    expect(dayActors(state).slayers).toEqual([]);

    const usedBefore = day2([usedUp('ann', 'slayer')]);
    expect(usesLeft(usedBefore, 'ann', 'slayer')).toBe(1);
  });
});

/** Runs tonight's steps up to (not including) this one, as if each was skipped. */
function upTo(state: GameState, stepId: string): GameState {
  for (const step of plan(state)) {
    if (step.id === stepId || step.kind === 'dawn') return state;
    if (!state.completedSteps.some((s) => s.night === night(state) && s.stepId === step.id)) {
      state = complete(state, step.id);
    }
  }
  return state;
}

describe('Bone Collector', () => {
  const collect = (state: GameState, chosen: string) =>
    complete(
      upTo(state, 'bonecollector'),
      'bonecollector',
      behaviour('bonecollector', 'choose').resolve(ctxFor(state, 'kim'), [chosen], {}, null).events,
    );
  const night2 = (before: GameEvent[], travellers: SeatSpec[] = []) =>
    game(
      [['Kim', 'bonecollector', 'good'], ...travellers],
      [...until({ kind: 'day', day: 1 }), ...before, { type: 'NightStarted', night: 2 }],
    );

  it('gives a dead player their ability back, and they wake at their usual time', () => {
    const state = collect(night2([died('ben')]), 'ben');
    expect(hasAbility(state, 'ben')).toBe(true);
    const ids = planIds(state);
    expect(ids.indexOf('fortuneteller')).toBeGreaterThan(ids.indexOf('bonecollector'));
  });

  it('they lose it if the Bone Collector dies', () => {
    const state = apply(collect(night2([died('ben')]), 'ben'), died('kim'));
    expect(hasAbility(state, 'ben')).toBe(false);
    expect(planIds(state)).not.toContain('fortuneteller');
  });

  it('what they started knowing, they learn again, straight after the Bone Collector', () => {
    const state = collect(night2([died('fin')]), 'fin');
    const ids = planIds(state);
    expect(ids.indexOf('washerwoman')).toBe(ids.indexOf('bonecollector') + 1);
    const step = plan(state).find((s) => s.id === 'washerwoman')!;
    expect(step.first).toBe(true);
    expect(stepBehaviour(step, 2)?.kind).toBe('oneOfTwo');
  });

  it("doesn't wake anyone whose turn has already passed tonight", () => {
    const state = collect(night2([died('lou')], [['Lou', 'harlot', 'good']]), 'lou');
    expect(hasAbility(state, 'lou')).toBe(true);
    expect(planIds(state)).not.toContain('harlot');
  });

  it('one they had used can be used again: a dead Slayer shoots again by day', () => {
    let state = collect(night2([usedUp('ann', 'slayer'), died('ann')]), 'ann');
    state = apply(state, { type: 'DawnReached', night: 2 });
    expect(dayActors(state).slayers[0]?.id).toBe('ann');
    expect(dayNotices(state).some((n) => n.characterId === 'slayer')).toBe(true);
    state = apply(
      state,
      ...act(state, { kind: 'slayer', slayerId: 'ann', targetId: 'ben' }).events,
    );
    expect(dayActors(state).slayers).toEqual([]);
  });
});

describe('Harlot', () => {
  it("asks the chosen player on the phone, with the Harlot's token, never who chose them", () => {
    const state = game([['Kim', 'harlot', 'good']], until({ kind: 'night', night: 2 }));
    const harlot = behaviour('harlot', 'choose');
    const [agree] = harlot.decisions!(ctxFor(state, 'kim'), ['ben'], {}, null);
    expect(agree?.ask).toMatchObject({
      playerId: 'ben',
      characterId: 'harlot',
      caption: 'This character selected you',
    });
    expect(agree?.ask?.question).not.toContain('Kim');
    // Then the Storyteller decides whether they both die.
    const next = harlot.decisions!(ctxFor(state, 'kim'), ['ben'], { agree: 'yes' }, null);
    expect(next.map((d) => d.id)).toEqual(['agree', 'die']);
  });
});

describe('Matron', () => {
  const day = (before: GameEvent[] = []) =>
    game([['Mia', 'matron', 'good']], [...until({ kind: 'day', day: 1 }), ...before]);
  const pair: [string, string] = ['ann', 'cat'];

  it('previews consecutive swaps in order without moving anyone until confirmed', () => {
    const state = day([reminder('ann', 'Poisoned', 'poisoner', 'dan')]);
    const plan = matronPlan(state, 'mia', [pair, ['ann', 'ben'], ['fin', 'mia']])!;
    expect(state.seating.slice(0, 3)).toEqual(['ann', 'ben', 'cat']);
    expect(plan.preview.seating).toEqual(['cat', 'ann', 'ben', 'dan', 'eve', 'mia', 'gus', 'fin']);
    const moved = apply(state, plan.event);
    expect(moved.seating).toEqual(plan.preview.seating);
    expect(moved.players.ann?.characterId).toBe('slayer');
    expect(abilityWorks(moved, 'ann')).toBe(false);
    expect(dayActors(moved).matron).toBeNull();
  });
  it('finishing early closes the turn, keeps the seating rule and resets tomorrow', () => {
    const state = day();
    const moved = apply(state, matronPlan(state, 'mia', [pair])!.event);
    expect(matronLimit(moved, 'mia')).toBe(0);
    expect(matronPlan(moved, 'mia', [pair])).toBeNull();
    const notice = dayNotices(moved).find((n) => n.characterId === 'matron')!;
    expect(notice.act).toBeUndefined();
    expect(noteText(notice.parts, moved)).toContain('private');
    const tomorrow = apply(
      moved,
      { type: 'NightStarted', night: 2 },
      { type: 'DawnReached', night: 2 },
    );
    expect(matronLimit(tomorrow, 'mia')).toBe(3);
    expect(tomorrow.seating).toEqual(moved.seating);
  });
  it('rejects invalid pairs and unavailable Matrons', () => {
    const state = day();
    for (const pairs of [[], [['ann', 'ann']], [['ann', 'missing']], [pair, pair, pair, pair]] as [
      string,
      string,
    ][][]) {
      expect(matronPlan(state, 'mia', pairs)).toBeNull();
    }
    expect(matronPlan(state, 'ann', [pair])).toBeNull();
    expect(matronPlan(apply(state, { type: 'Exiled', playerId: 'mia' }), 'mia', [pair])).toBeNull();
    expect(
      matronPlan(day([{ type: 'PlayerDied', playerId: 'ann', cause: 'left' }]), 'mia', [pair]),
    ).toBeNull();
  });
  it('previews the same choices for a poisoned Matron but moves nobody', () => {
    const state = day([reminder('mia', 'Poisoned', 'poisoner', 'dan')]);
    const plan = matronPlan(state, 'mia', [pair])!;
    expect(plan.preview.seating[0]).toBe('cat');
    expect(apply(state, plan.event).seating).toEqual(state.seating);
  });
  it('moves the No Dashii’s poison to the new neighbour', () => {
    const state = buildGame(
      [
        ['Ann', 'flowergirl'],
        ['Ben', 'towncrier'],
        ['Cat', 'savant'],
        ['Dan', 'cerenovus'],
        ['Eve', 'nodashii'],
        ['Mia', 'matron', 'evil'],
      ],
      until({ kind: 'day', day: 1 }),
      'sects-and-violets',
    );
    expect(abilityWorks(state, 'ann')).toBe(false);
    expect(abilityWorks(state, 'ben')).toBe(true);
    const moved = apply(state, matronPlan(state, 'mia', [['ann', 'ben']])!.event);
    expect(abilityWorks(moved, 'ann')).toBe(true);
    expect(abilityWorks(moved, 'ben')).toBe(false);
  });
  it('the Barista grants a second turn, each limited to three swaps', () => {
    const state = game(
      [
        ['Mia', 'matron', 'good'],
        ['Bo', 'barista', 'evil'],
      ],
      [...until({ kind: 'day', day: 1 }), reminder('mia', 'Acts Twice', 'barista', 'bo')],
    );
    const moved = apply(state, matronPlan(state, 'mia', [pair])!.event);
    expect(matronLimit(moved, 'mia')).toBe(3);
    expect(matronPlan(moved, 'mia', [pair, pair, pair, pair])).toBeNull();
    const twice = apply(moved, matronPlan(moved, 'mia', [pair, pair, pair])!.event);
    expect(matronLimit(twice, 'mia')).toBe(0);
  });
  it('still replays swaps recorded individually on older phones', () => {
    const moved = day([{ type: 'SeatsSwapped', playerIds: pair }]);
    expect(moved.seating.slice(0, 3)).toEqual(['cat', 'ben', 'ann']);
    expect(matronLimit(moved, 'mia')).toBe(0);
  });
});

describe('Judge', () => {
  const day = () =>
    game(
      [['Jon', 'judge', 'good']],
      [...until({ kind: 'day', day: 1 }), { type: 'NominationsOpened' }],
    );
  const rule = (verdict: string) =>
    act(day(), { kind: 'judge', judgeId: 'jon', playerId: 'ben' }, { verdict });

  it.each(['trouble-brewing', 'bad-moon-rising', 'sects-and-violets'])(
    'asks whether the Judge forced an execution on %s and spends the ability only on yes',
    (script) => {
      const s = buildGame(
        [...SEATS, ['Jon', 'judge', 'evil']],
        until({ kind: 'day', day: 1 }),
        script,
      );
      const execution = { kind: 'execute', playerId: 'ben' } as const;
      expect(act(s, execution).decisions).toEqual([]);
      const open = apply(s, { type: 'NominationsOpened' });
      const prompt = act(open, execution);
      expect(prompt.decisions.map((d) => d.id)).toEqual(['judgeForced']);
      expect(prompt.events).toEqual([]);
      for (const judgeForced of ['no', 'yes']) {
        const result = act(open, execution, { judgeForced });
        const next = apply(open, ...result.events);
        expect(next.executions.map((e) => e.playerId)).toEqual(['ben']);
        const tomorrow = apply(
          next,
          { type: 'NightStarted', night: 2 },
          { type: 'DawnReached', night: 2 },
          { type: 'NominationsOpened' },
        );
        expect(!!dayActors(tomorrow).judge).toBe(judgeForced === 'no');
      }
    },
  );

  it('a failed vote restores the previous leader without erasing who voted', () => {
    const votes = (id: string, names: string[]): GameEvent[] =>
      names.map((voterId) => ({
        type: 'VoteRecorded',
        nominationId: id,
        voterId,
        voted: true,
      }));
    const s = apply(
      day(),
      { type: 'NominationMade', nominationId: 'one', nominatorId: 'cat', nomineeId: 'ann' },
      ...votes('one', ['ann', 'ben', 'cat', 'dan']),
      { type: 'NominationMade', nominationId: 'two', nominatorId: 'ann', nomineeId: 'ben' },
      ...votes('two', ['ann', 'ben', 'cat', 'dan', 'eve']),
    );
    expect(theBlock(s, 1)?.nomineeId).toBe('ben');
    const fail = { kind: 'judge', judgeId: 'jon', playerId: 'ben', verdict: 'fail' } as const;
    expect(act(s, { ...fail, playerId: 'ann' }).blocked).toBeTruthy();
    expect(act(s, { kind: 'execute', playerId: 'ann' }).decisions).toEqual([]);
    const result = act(s, fail);
    expect(result.decisions).toEqual([]);
    const next = apply(s, ...result.events);
    expect(theBlock(next, 1)).toEqual({ nomineeId: 'ann', votes: 4 });
    expect(voteCount(next, next.nominations[1]!)).toBe(0);
    expect(next.dayFlags[1]?.demonVoted).toBe(true);
    expect(next.executions).toHaveLength(0);
    expect(dayActors(next).judge).toBeNull();
    expect(act(next, { kind: 'execute', playerId: 'ben' }).blocked).toBeTruthy();
    expect(
      act(next, { kind: 'execute', playerId: 'ann' }).events.some((e) => e.type === 'Executed'),
    ).toBe(true);
  });

  it('skips the question on the Judge’s own nomination, after exile and after use', () => {
    const s = day();
    const own = apply(s, {
      type: 'NominationMade',
      nominationId: 'a',
      nominatorId: 'jon',
      nomineeId: 'ben',
    });
    for (const next of [
      own,
      apply(s, { type: 'Exiled', playerId: 'jon' }),
      apply(s, ...rule('fail').events),
    ]) {
      expect(act(next, { kind: 'execute', playerId: 'ben' }).decisions).toEqual([]);
      expect(dayActors(next).judge).toBeNull();
    }
  });

  it('uses up a poisoned Judge without changing the result or killing the nominee', () => {
    const s = apply(day(), {
      type: 'ReminderAdded',
      reminderId: 'p',
      playerId: 'jon',
      sourceCharacterId: 'poisoner',
      sourcePlayerId: 'dan',
      label: 'Poisoned',
      expires: 'dusk',
    });
    const result = act(s, { kind: 'execute', playerId: 'ben' }, { judgeForced: 'yes' });
    const next = apply(s, ...result.events);
    expect(next.executions).toEqual([]);
    expect(dayActors(next).judge).toBeNull();
    expect(texts(result.lines)).toContain('poisoned');
  });

  it('can block the Butcher’s extra vote without undoing the first execution', () => {
    const s = game(
      [
        ['Jon', 'judge', 'good'],
        ['Kit', 'butcher', 'evil'],
      ],
      [
        ...until({ kind: 'day', day: 1 }),
        { type: 'NominationsOpened' },
        { type: 'NominationMade', nominationId: 'first', nominatorId: 'jon', nomineeId: 'ann' },
        { type: 'Executed', playerId: 'ann' },
        { type: 'NominationMade', nominationId: 'second', nominatorId: 'kit', nomineeId: 'ben' },
      ],
    );
    expect(dayActors(s).judge?.id).toBe('jon');
    const next = apply(
      s,
      ...act(s, { kind: 'judge', judgeId: 'jon', playerId: 'ben', verdict: 'fail' }).events,
    );
    expect(next.executions.map((e) => e.playerId)).toEqual(['ann']);
    expect(dayActors(next).butcher).toBeUndefined();
    expect(dayIsOver(next)).toBe(true);
  });

  it('a forced pass keeps the Scapegoat choice and checks for a win', () => {
    const s = game(
      [
        ['Jon', 'judge', 'good'],
        ['Kit', 'scapegoat', 'evil'],
      ],
      [...until({ kind: 'day', day: 1 }), { type: 'NominationsOpened' }],
    );
    const execute = { kind: 'execute', playerId: 'eve' } as const;
    const pending = act(s, execute, { judgeForced: 'yes' });
    expect(pending.events).toEqual([]);
    expect(pending.decisions.map((d) => d.id)).toEqual(['judgeForced', 'scapegoat']);
    const pass = act(s, execute, { judgeForced: 'yes', scapegoat: 'no' });
    expect(pass.win?.winner).toBe('good');
    const save = act(s, execute, { judgeForced: 'yes', scapegoat: 'yes' });
    expect(save.win).toBeNull();
    expect(apply(s, ...save.events).executions[0]?.playerId).toBe('kit');
  });

  it('pass: the nominee is executed now, and the day ends', () => {
    const state = apply(day(), ...rule('pass').events);
    expect(state.executions.map((e) => e.playerId)).toEqual(['ben']);
    expect(dayIsOver(state)).toBe(true);
    expect(dayActors(state).judge).toBeNull();
  });

  it('fail: nobody is executed, and it’s used up', () => {
    const state = apply(day(), ...rule('fail').events);
    expect(state.executions).toEqual([]);
    expect(dayActors(state).judge).toBeNull();
    expect(dayNotices(state).some((n) => n.characterId === 'judge')).toBe(false);
  });

  it('only when someone else nominated, not on their own nomination', () => {
    const nominated = (nominatorId: string) =>
      apply(day(), { type: 'NominationMade', nominationId: 'n1', nominatorId, nomineeId: 'ben' });
    const judge: DayAction = { kind: 'judge', judgeId: 'jon', playerId: 'ben' };
    expect(act(nominated('jon'), judge).blocked).toContain('someone else nominates');
    expect(act(nominated('ann'), judge).blocked).toBeUndefined();
  });
});

describe('Gunslinger', () => {
  it('shoots once a day', () => {
    let state = game([['Kit', 'gunslinger', 'evil']], until({ kind: 'day', day: 1 }));
    state = apply(
      state,
      ...act(state, { kind: 'gunslinger', gunslingerId: 'kit', targetId: 'ben' }).events,
    );
    expect(state.players.ben?.alive).toBe(false);
    expect(dayActors(state).gunslinger).toBeNull();
    expect(
      act(state, { kind: 'gunslinger', gunslingerId: 'kit', targetId: 'cat' }).blocked,
    ).toBeTruthy();
    state = apply(state, { type: 'NightStarted', night: 2 }, { type: 'DawnReached', night: 2 });
    expect(dayActors(state).gunslinger?.id).toBe('kit');
  });

  // Trouble Brewing doesn't record votes: the Storyteller judges the moment.
  const nominations = () =>
    game(
      [['Kit', 'gunslinger', 'evil']],
      [...until({ kind: 'day', day: 1 }), { type: 'NominationsOpened' }],
    );
  const note = (state: GameState) => dayNotices(state).find((n) => n.characterId === 'gunslinger');

  it('once someone is executed, the first vote is long gone', () => {
    const state = apply(
      nominations(),
      ...act(nominations(), { kind: 'execute', playerId: 'fin' }).events,
    );
    expect(dayActors(state).gunslinger).toBeNull();
    expect(note(state)).toBeUndefined();
  });

  it('"Didn’t shoot": that’s it for the day', () => {
    let state = nominations();
    expect(noteText(note(state)!.parts, state)).toContain(
      "Whether they do or not, they can't later today",
    );
    state = apply(state, ...note(state)!.mark!.events(newId));
    expect(dayActors(state).gunslinger).toBeNull();
    expect(note(state)).toBeUndefined();
    state = apply(state, { type: 'NightStarted', night: 2 }, { type: 'DawnReached', night: 2 });
    expect(dayActors(state).gunslinger?.id).toBe('kit');
  });

  it('where votes are recorded: straight after the first vote, and only someone who voted', () => {
    const nominate = (nominationId: string, nominatorId: string, nomineeId: string): GameEvent => ({
      type: 'NominationMade',
      nominationId,
      nominatorId,
      nomineeId,
    });
    const shoot = (state: GameState, targetId: string) =>
      act(state, { kind: 'gunslinger', gunslingerId: 'kit', targetId });
    let state = buildGame(
      [
        ['Ann', 'flowergirl'],
        ['Ben', 'towncrier'],
        ['Cat', 'savant'],
        ['Dan', 'witch'],
        ['Eve', 'nodashii'],
        ['Kit', 'gunslinger', 'evil'],
      ],
      [...until({ kind: 'day', day: 1 }), { type: 'NominationsOpened' }],
      'sects-and-violets',
    );
    // Not before the first vote.
    expect(dayActors(state).gunslinger).toBeNull();
    state = apply(state, nominate('n1', 'ann', 'ben'));
    expect(dayActors(state).gunslinger).toBeNull();
    state = apply(state, { type: 'VoteRecorded', nominationId: 'n1', voterId: 'cat', voted: true });
    expect(dayActors(state).gunslinger?.id).toBe('kit');
    expect(note(state)?.mark).toBeUndefined();
    expect(shoot(state, 'dan').blocked).toContain("didn't vote");
    expect(shoot(state, 'cat').blocked).toBeUndefined();
    // The next nomination: the moment has passed, shot or not.
    state = apply(state, nominate('n2', 'dan', 'eve'));
    expect(dayActors(state).gunslinger).toBeNull();
    expect(note(state)).toBeUndefined();
  });
});

describe('Beggar', () => {
  it('is sober and healthy, even when poisoned', () => {
    const state = game(
      [['Bea', 'beggar', 'good']],
      [...until({ kind: 'day', day: 1 }), reminder('bea', 'Poisoned', 'poisoner', 'dan')],
    );
    expect(abilityWorks(state, 'bea')).toBe(true);
    expect(abilityStatus(state, 'bea').soberAndHealthy).toBe(true);
  });
});

describe('Scapegoat', () => {
  const day = game(
    [['Sam', 'scapegoat', 'good']],
    [...until({ kind: 'day', day: 1 }), { type: 'NominationsOpened' }],
  );
  const asked = (playerId: string) =>
    act(day, { kind: 'execute', playerId }).decisions.find((d) => d.id === 'scapegoat');

  it('a player on their side: might be executed instead', () => {
    expect(asked('ben')?.question).toContain('on the same side as Ben');
  });

  it('the Spy might register as good, so it counts for a good Scapegoat too', () => {
    expect(asked('gus')?.question).toContain('might register as good');
  });

  it('not for a player on the other side who can’t register as theirs', () => {
    expect(asked('eve')).toBeUndefined();
  });
});

describe('votes', () => {
  const day = (travellers: SeatSpec[], before: GameEvent[] = []) =>
    game(travellers, [...until({ kind: 'day', day: 1 }), ...before, { type: 'NominationsOpened' }]);
  const nominate = (nominatorId: string, nomineeId: string): GameEvent => ({
    type: 'NominationMade',
    nominationId: 'n1',
    nominatorId,
    nomineeId,
  });
  const vote = (voterId: string): GameEvent => ({
    type: 'VoteRecorded',
    nominationId: 'n1',
    voterId,
    voted: true,
  });
  const count = (state: GameState) => voteCount(state, state.nominations[0]!);

  it("the Bureaucrat's player's vote counts as 3, the Thief's as -1, and both as -3", () => {
    const travellers: SeatSpec[] = [
      ['Bob', 'bureaucrat', 'good'],
      ['Tia', 'thief', 'evil'],
    ];
    const votes = [nominate('ben', 'cat'), vote('ann'), vote('ben')];
    const bureaucrat = reminder('ann', '3 Votes', 'bureaucrat', 'bob');
    const thief = (on: string) => reminder(on, 'Negative Vote', 'thief', 'tia');
    expect(count(day(travellers, [bureaucrat, ...votes]))).toBe(4);
    expect(count(day(travellers, [bureaucrat, thief('ben'), ...votes]))).toBe(2);
    expect(count(day(travellers, [bureaucrat, thief('ann'), ...votes]))).toBe(-2);
  });

  it('with the Voudon, only they and the dead vote, freely, and no majority is needed', () => {
    let state = day([['Vic', 'voudon', 'evil']], [died('fin'), nominate('ben', 'cat')]);
    const nomination = state.nominations[0]!;
    expect(canVote(state, nomination, 'ann')).toBe(false);
    expect(canVote(state, nomination, 'vic')).toBe(true);
    expect(canVote(state, nomination, 'fin')).toBe(true);
    state = apply(state, vote('fin'));
    // Their ghost vote isn't used up.
    expect(state.nominations[0]!.ghostVoterIds).toEqual([]);
    expect(theBlock(state, 1)).toEqual({ nomineeId: 'cat', votes: 1 });
  });

  it('a dead player who spent their token can vote again when the Voudon recovers', () => {
    const poisoned = day(
      [['Vic', 'voudon', 'evil']],
      [
        died('fin'),
        reminder('vic', 'Poisoned', 'poisoner', 'dan'),
        nominate('ben', 'cat'),
        vote('fin'),
      ],
    );
    expect(canVote(poisoned, null, 'fin')).toBe(false);
    const recovered = apply(
      poisoned,
      { type: 'NightStarted', night: 2 },
      { type: 'DawnReached', night: 2 },
      { type: 'NominationsOpened' },
    );
    expect(canVote(recovered, null, 'fin')).toBe(true);
    expect(canVote(apply(recovered, { type: 'Exiled', playerId: 'vic' }), null, 'fin')).toBe(false);
  });

  it('with the Bishop, only the Storyteller nominates, recorded as the Bishop', () => {
    let state = day([['Bo', 'bishop', 'good']]);
    expect(canNominate(state, 'ann', 1)).toBe(false);
    expect(canNominate(state, 'bo', 1)).toBe(true);
    state = apply(state, nominate('bo', 'cat'));
    expect(canNominate(state, 'bo', 1)).toBe(true);
  });

  it('exiling the Voudon keeps the leader but restores the usual minimum for later votes', () => {
    const state = day(
      [['Vic', 'voudon', 'good']],
      [
        nominate('ben', 'cat'),
        vote('vic'),
        { type: 'Exiled', playerId: 'vic' },
        { type: 'NominationMade', nominationId: 'n2', nominatorId: 'ann', nomineeId: 'fin' },
      ],
    );
    const next = (voterId: string): GameEvent => ({
      type: 'VoteRecorded',
      nominationId: 'n2',
      voterId,
      voted: true,
    });
    const belowHalf = apply(state, next('ann'), next('ben'), next('cat'));
    expect(theBlock(belowHalf, 1)).toEqual({ nomineeId: 'cat', votes: 1 });
    expect(theBlock(apply(belowHalf, next('dan')), 1)).toEqual({ nomineeId: 'fin', votes: 4 });
  });
});

describe('Bishop nomination reminder', () => {
  const notice = (state: GameState) => dayNotices(state).find((n) => n.characterId === 'bishop');
  const text = (state: GameState) => noteText(notice(state)?.parts ?? [], state);
  const open: GameEvent = { type: 'NominationsOpened' };
  const dawn = until({ kind: 'day', day: 1 });
  const tomorrow = (state: GameState) =>
    apply(state, { type: 'NightStarted', night: 2 }, { type: 'DawnReached', night: 2 }, open);

  it.each([
    ['trouble-brewing', 'good', 'evil'],
    ['bad-moon-rising', 'evil', 'good'],
  ])('on %s, the Storyteller can mark the nomination for today only', (script, side, target) => {
    const discussion = buildGame([...SEATS, ['Bo', 'bishop', side]], dawn, script);
    expect(notice(discussion)).toBeUndefined();
    const state = apply(discussion, open);
    expect(text(state)).toContain('Only you, the Storyteller, can nominate');
    expect(text(state)).toContain(`at least one ${target} player`);
    expect(text(state)).not.toContain('Tap');
    expect(notice(state)?.tone).toBe('warning');
    const done = apply(state, ...notice(state)!.mark!.events(newId));
    expect(notice(done)?.tone).toBe('info');
    expect(notice(done)?.mark).toBeUndefined();
    expect(text(done)).toContain('Only you, the Storyteller, can nominate');
    expect(notice(tomorrow(done))?.tone).toBe('warning');
  });

  it('on S&V, counts the opposite side at nomination, even without votes, until removed or dusk', () => {
    const state = buildGame(
      [
        ['Ann', 'savant'],
        ['Eve', 'vortox'],
        ['Bo', 'bishop', 'evil'],
      ],
      [...dawn, open],
      'sects-and-violets',
    );
    const nominate = (nomineeId: string): GameEvent => ({
      type: 'NominationMade',
      nominationId: nomineeId,
      nominatorId: 'bo',
      nomineeId,
    });
    expect(text(state)).toContain('at least one good player');
    expect(text(state)).toContain('Tap');
    expect(notice(state)?.mark).toBeUndefined();
    const same = apply(state, nominate('eve'));
    expect(notice(same)?.tone).toBe('warning');
    const done = apply(same, nominate('ann'));
    expect(notice(done)?.tone).toBe('info');
    expect(
      notice(
        apply(done, {
          type: 'AlignmentChanged',
          playerId: 'ann',
          alignment: 'evil',
          cause: 'test',
        }),
      )?.tone,
    ).toBe('info');
    expect(notice(apply(done, { type: 'NominationRemoved', nominationId: 'ann' }))?.tone).toBe(
      'warning',
    );
    expect(notice(tomorrow(done))?.tone).toBe('warning');
  });

  it('never gives the instruction if the Bishop cannot act or nominations are over', () => {
    const state = game([['Bo', 'bishop', 'good']], [...dawn, open]);
    const poisoned = apply(state, reminder('bo', 'Poisoned', 'poisoner', 'dan'));
    expect(text(poisoned)).toContain('poisoned');
    expect(text(poisoned)).not.toContain('evil player');
    expect(canNominate(poisoned, 'ann', 1)).toBe(true);
    expect(notice(apply(state, died('bo')))).toBeUndefined();
    expect(notice(apply(state, { type: 'Executed', playerId: 'ann' }))).toBeUndefined();
  });
});
