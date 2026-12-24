import { describe, expect, it } from 'vitest';
import {
  BAD_MOON_RISING,
  SECTS_AND_VIOLETS,
  TROUBLE_BREWING,
  type Script,
} from '../../data/scripts';
import { proposeDayAction, type DayAction } from '../day/actions';
import { noteText, type Emphasis, type NotePart } from '../day/note';
import type { GameEvent, LoggedEvent, StepResult } from '../model/events';
import type { GameState, Phase } from '../model/state';
import { nightContext } from '../night/brief';
import { resolveChoice } from '../night/choice';
import { buildNightPlan, stepBehaviour } from '../night/plan';
import { applyEvent } from '../reducer';
import type { Answers } from '../resolution/decisions';
import { detectWin } from '../resolution/wins';
import { seatEvents, type SeatSpec } from '../testing/builders';
import { randomGame } from '../testing/randomGame';
import { gameRecap, type RecapEntry } from './recap';

const AT = '2026-10-06T00:00:00Z';

/** A game played through the same code as the app, so its review can be read. */
function table(script: Script, seats: readonly SeatSpec[], setup: GameEvent[] = []) {
  const log: LoggedEvent[] = [];
  let state = null as unknown as GameState;
  let ids = 0;
  const newId = () => `r${++ids}`;
  const record = (...events: GameEvent[]) => {
    const action = (log.at(-1)?.action ?? 0) + 1;
    for (const event of events) {
      log.push({ seq: log.length + 1, action, at: AT, event });
      state = applyEvent(state, event);
    }
  };
  const night = () => (state.phase.kind === 'night' ? state.phase.night : 0);
  const stepOf = (stepId: string) => {
    const step = buildNightPlan(state, script, night()).find((s) => s.id === stepId);
    if (!step) throw new Error(`Nobody wakes for "${stepId}" tonight`);
    return step;
  };
  /** Records a step and what it did, with the end of the game if that's what it came to. */
  const complete = (stepId: string, result: StepResult, effects: GameEvent[] = []) => {
    stepOf(stepId);
    const win = detectWin(effects.reduce(applyEvent, state));
    record(
      ...effects,
      { type: 'NightStepCompleted', night: night(), stepId, result },
      ...(win ? [{ type: 'GameEnded' as const, ...win }] : []),
    );
  };
  record(...seatEvents(seats, script.id), ...setup);
  return {
    record,
    night: (n: number) => record({ type: 'NightStarted', night: n }),
    dawn: (n: number) => record({ type: 'DawnReached', night: n }),
    /** They learned something, or the step was just marked as done. */
    learns: (stepId: string, result: StepResult) => complete(stepId, result),
    /** They chose, and whatever that does happens. */
    chooses: (stepId: string, playerIds: string[], answers: Answers = {}, picked?: string) => {
      const step = stepOf(stepId);
      const { actorIds } = step;
      const behaviour = stepBehaviour(step, night());
      if (behaviour?.kind !== 'choose') throw new Error(`${stepId} doesn't choose`);
      const ctx = nightContext(state, night(), state.players[actorIds[0]!]!, newId);
      const { events } = resolveChoice(ctx, behaviour, playerIds, answers, picked ?? null);
      complete(
        stepId,
        picked ? { kind: 'picked', playerIds, characterId: picked } : { kind: 'choice', playerIds },
        events,
      );
    },
    /** The Storyteller decides (the Gossip, the Tinker, the Moonchild). */
    decides: (stepId: string, answers: Answers = {}) => {
      const step = stepOf(stepId);
      const { actorIds } = step;
      const behaviour = stepBehaviour(step, night());
      if (behaviour?.kind !== 'decide') throw new Error(`${stepId} isn't decided`);
      const ctx = nightContext(state, night(), state.players[actorIds[0]!]!, newId);
      const playerIds = Object.values(answers).filter(
        (id): id is string => !!id && !!state.players[id],
      );
      complete(stepId, { kind: 'choice', playerIds }, behaviour.resolve(ctx, answers).events);
    },
    /** The Exorcist chose them, so they don't wake: only what they did before catches up. */
    sleeps: (stepId: string, answers: Answers = {}) => {
      const step = stepOf(stepId);
      const { actorIds, asleep } = step;
      const behaviour = stepBehaviour(step, night());
      if (!asleep || behaviour?.kind !== 'choose') throw new Error(`${stepId} isn't asleep`);
      const ctx = nightContext(state, night(), state.players[actorIds[0]!]!, newId);
      complete(stepId, { kind: 'done' }, behaviour.asleep?.resolve(ctx, answers).events ?? []);
    },
    does: (action: DayAction, answers: Answers = {}) => {
      const { blocked, events, win } = proposeDayAction(state, action, answers, newId);
      if (blocked) throw new Error(blocked);
      record(...events, ...(win ? [{ type: 'GameEnded' as const, ...win }] : []));
    },
    recap: () => gameRecap(log, script),
    /** Each beat with this title. */
    told: (title: string) =>
      gameRecap(log, script)
        .filter((e) => e.title === title)
        .map(words),
  };
}

/** A beat in plain words: "Pat poisoned Em / and what came of it [why it may be false]". */
const words = ({ lines, note, state }: RecapEntry) =>
  `${lines.map((l) => noteText(l, state)).join(' / ')}${note ? ` [${noteText(note, state)}]` : ''}`;

/** The picked-out words of a beat, and what colour they are. */
function toned({ lines, note, state }: RecapEntry): Array<[Emphasis, string]> {
  return [...lines, note ?? []].flatMap((parts) =>
    parts.flatMap((p): Array<[Emphasis, string]> =>
      typeof p === 'object' && 'em' in p ? [[p.tone, noteText(p.em, state)]] : [],
    ),
  );
}

describe('the review of a game', () => {
  const GAME: SeatSpec[] = [
    ['Zoe', 'imp'],
    ['Pat', 'poisoner'],
    ['Mia', 'chef'],
    ['Em', 'empath'],
    ['Sam', 'drunk', 'monk'],
  ];
  it('ties each Doomsayer call to the caller and the outcome, even when someone survives', () => {
    const t = table(
      TROUBLE_BREWING,
      [...GAME, ['Ben', 'fool']],
      [{ type: 'StorytellerCharacterAdded', characterId: 'doomsayer' }],
    );
    t.night(1);
    t.dawn(1);
    t.does({ kind: 'doomsayer', playerId: 'mia' }, { target: 'ben' });
    t.does({ kind: 'doomsayer', playerId: 'em' }, { target: 'mia' });
    expect(t.told('Doomsayer')).toEqual([
      'Mia called as good. Ben survived',
      'Em called as good. Mia died',
    ]);
    expect(t.told('Death')).toEqual([]);
  });

  it('keeps unanswered, declined and awarded MVPs distinct on the final result', () => {
    const t = table(TROUBLE_BREWING, GAME);
    t.night(1);
    t.dawn(1);
    t.record({ type: 'GameEnded', winner: 'good', reason: 'Last Demon died' });
    const ending = () => t.recap().at(-1)!;
    const count = t.recap().length;
    expect(ending().state.mvpId).toBeUndefined();
    t.record({ type: 'MvpSet', playerId: 'mia' });
    expect(ending().state.mvpId).toBe('mia');
    // Older versions let the Storyteller remove an award without deciding.
    t.record({ type: 'MvpSet', playerId: null });
    expect(ending().state.mvpId).toBeUndefined();
    t.record({ type: 'MvpSet', playerId: null, declined: true });
    expect(ending().state.mvpId).toBeNull();
    t.record({ type: 'MvpSet', playerId: 'zoe' });
    expect(ending()).toMatchObject({ kind: 'over', winner: 'good', state: { mvpId: 'zoe' } });
    expect(t.recap()).toHaveLength(count);
  });
  it('shows a confirmed Storyteller on the same result without adding a turn', () => {
    const t = table(TROUBLE_BREWING, GAME);
    t.night(1);
    t.dawn(1);
    t.record({ type: 'GameEnded', winner: 'good', reason: 'Last Demon died' });
    const count = t.recap().length;
    t.record({ type: 'StorytellerSet', name: 'Lou', rosterId: 'lou', recordedLater: true });
    t.record({ type: 'MvpSet', playerId: 'mia' });
    expect(t.recap()).toHaveLength(count);
    expect(t.recap().at(-1)).toMatchObject({
      kind: 'over',
      winner: 'good',
      state: { mvpId: 'mia', storyteller: { name: 'Lou', rosterId: 'lou' } },
    });
  });
  it('shows who the Judge ruled on, separately from the execution', () => {
    const t = table(TROUBLE_BREWING, [...GAME, ['Jon', 'judge', 'good']]);
    t.night(1);
    t.dawn(1);
    t.record({ type: 'NominationsOpened' });
    t.does({ kind: 'execute', playerId: 'mia' }, { judgeForced: 'yes' });
    expect(t.told('Judge')).toEqual(['Jon made the vote on Mia pass']);
    expect(t.told('Execution')).toEqual(['Mia was executed']);
  });
  const played = () => {
    const t = table(TROUBLE_BREWING, GAME);
    t.night(1);
    t.learns('dusk', { kind: 'done' });
    t.chooses('poisoner', ['em']);
    t.learns('chef', { kind: 'number', value: 1 });
    t.learns('empath', { kind: 'number', value: 2 });
    t.dawn(1);
    t.does({ kind: 'execute', playerId: 'mia' });
    t.night(2);
    t.chooses('monk', ['em']);
    t.chooses('imp', ['em']);
    t.dawn(2);
    return t;
  };

  it('tells it in order, one short beat per action, skipping routine steps', () => {
    expect(
      played()
        .recap()
        .map((e) => `${e.title}: ${words(e)}`),
    ).toEqual([
      'The grimoire: ',
      'Poisoner: Pat poisoned Em',
      'Chef: Mia learned 1 pair of evil players',
      'Empath: Em learned 2 evil neighbours [Poisoned (the Poisoner): may be false]',
      'Execution: Mia was executed',
      'Monk: Sam protected Em [The Drunk: no effect]',
      'Imp: Zoe attacked Em, who died',
    ]);
  });

  it('a death at night that ends the game is told before how it ended', () => {
    const t = played();
    t.night(3);
    t.chooses('imp', ['sam']);
    const last = t.recap().slice(-2);
    expect(last.map((e) => `${e.title}: ${words(e)}`)).toEqual([
      'Imp: Zoe attacked Sam, who died',
      'Game over: Evil wins / Only 2 players are alive.',
    ]);
    expect(last[1]).toMatchObject({ kind: 'over', winner: 'evil' });
  });

  it('says when each thing happened, with the grimoire as it was then', () => {
    const recap = played().recap();
    const execution = recap.find((e) => e.title === 'Execution')!;
    expect(execution.phase).toEqual({ kind: 'day', day: 1 });
    expect(execution.state.players.mia!.alive).toBe(false);
    expect(execution.state.players.em!.alive).toBe(true);
    expect(recap.find((e) => e.title === 'Imp')!.playerIds).toEqual(['zoe', 'em']);
    expect(recap[0]).toMatchObject({ kind: 'start', phase: { kind: 'setup' } });
  });

  it('leads each beat with the token it belongs to: under a shroud if it’s how they died', () => {
    const icons = Object.fromEntries(
      played()
        .recap()
        .map((e) => [e.title, e.icon]),
    );
    expect(icons.Poisoner).toEqual({ characterId: 'poisoner', alignment: 'evil' });
    // Sam is the Drunk: it was the Monk's step, but not really a Monk.
    expect(icons.Monk).toEqual({ characterId: 'monk' });
    expect(icons.Execution).toEqual({ characterId: 'chef', alignment: 'good', dead: true });
  });

  it('colours how it turned out: red for executed, died and no, green for yes and lived', () => {
    const t = table(TROUBLE_BREWING, [
      ['Zoe', 'imp'],
      ['Pat', 'baron'],
      ['Mia', 'fortuneteller'],
      ['Em', 'soldier'],
      ['Sam', 'monk'],
      ['Jo', 'virgin'],
    ]);
    t.night(1);
    t.learns('fortuneteller', { kind: 'yesno', playerIds: ['zoe', 'sam'], value: true });
    t.dawn(1);
    t.does({ kind: 'virgin', virginId: 'jo', nominatorId: 'sam' });
    t.night(2);
    t.chooses('imp', ['em']);
    t.learns('fortuneteller', { kind: 'yesno', playerIds: ['em', 'sam'], value: false });
    const [first, virgin, imp, second] = t.recap().slice(1);
    expect(words(first!)).toBe('Mia chose Zoe and Sam: yes');
    expect(toned(first!)).toEqual([['positive', 'yes']]);
    expect(words(virgin!)).toBe('Sam nominated Jo and was executed');
    expect(toned(virgin!)).toEqual([['negative', 'executed']]);
    expect(toned(imp!)).toEqual([['positive', 'nobody died']]);
    expect(toned(second!)).toEqual([['negative', 'no']]);
  });

  it('says who ran the game and whose prepared bag it was, as they were then', () => {
    const t = table(TROUBLE_BREWING, GAME, [
      { type: 'StorytellerSet', rosterId: 'f-nick', name: 'Nick' },
      { type: 'PreparedBagChosen', bagId: 'b1', preparedBy: 'f-ed', preparedByName: 'Ed' },
    ]);
    t.record({ type: 'StorytellerSet', rosterId: 'f-ed', name: 'Ed' });
    t.night(1);
    expect(t.told('The grimoire')).toEqual([
      "Storyteller: Ed / The characters came from Ed's prepared bag",
    ]);
    // Older games noted neither.
    expect(played().recap()[0]!.lines).toEqual([]);
  });

  it('players come with who they were then, not who they became', () => {
    const t = table(TROUBLE_BREWING, [...GAME.slice(0, 4), ['Sam', 'monk'], ['Jo', 'saint']]);
    t.night(1);
    t.chooses('poisoner', ['jo']);
    t.dawn(1);
    t.night(2);
    t.chooses('imp', ['zoe'], { starpass: 'pat' });
    t.dawn(2);
    t.does({ kind: 'execute', playerId: 'pat' });
    expect(t.told('Imp')).toEqual(['Zoe chose themself and died / Pat became the Imp']);
    const [, poisoned, starpass, executed] = t.recap();
    expect(poisoned!.icon?.characterId).toBe('poisoner');
    expect(starpass!.lines[1]![0]).toEqual({
      player: 'pat',
      as: { characterId: 'poisoner', alignment: 'evil' },
    });
    expect(executed!.icon).toMatchObject({ characterId: 'imp', dead: true });
  });

  it('why a "yes" with no Demon there: the red herring', () => {
    const t = table(
      TROUBLE_BREWING,
      [
        ['Zoe', 'imp'],
        ['Pat', 'baron'],
        ['Mia', 'fortuneteller'],
        ['Em', 'soldier'],
        ['Sam', 'monk'],
      ],
      [{ type: 'RedHerringSet', playerId: 'em' }],
    );
    t.night(1);
    t.learns('fortuneteller', { kind: 'yesno', playerIds: ['em', 'sam'], value: true });
    expect(t.told('Fortune Teller')).toEqual(['Mia chose Em and Sam: yes (Em is the red herring)']);
  });
});

describe('the review of Bad Moon Rising', () => {
  const SEATS: Record<string, string> = {
    Ann: 'grandmother',
    Ben: 'sailor',
    Cat: 'chambermaid',
    Dan: 'godfather',
    Eve: 'zombuul',
    Fin: 'goon',
    Gus: 'tealady',
    Hal: 'assassin',
    Ivy: 'innkeeper',
    Jo: 'fool',
  };
  const bmr = (changes: Record<string, string> = {}) =>
    table(BAD_MOON_RISING, Object.entries({ ...SEATS, ...changes }) as SeatSpec[]);
  /** A game where nothing's happened yet, up to the start of this night. */
  const atNight = (n: number, changes: Record<string, string> = {}) => {
    const t = bmr(changes);
    for (let i = 1; i < n; i++) {
      t.night(i);
      t.dawn(i);
    }
    t.night(n);
    return t;
  };

  it('remembers the Tea Lady protecting a Fool in the night and the Saint at execution', () => {
    const t = atNight(2, { Ann: 'fool', Ben: 'tealady', Cat: 'spy', Jo: 'gambler' });
    t.chooses('zombuul', ['ann'], { 'tea-ann-ben': 'yes' });
    expect(t.told('Tea Lady')).toEqual(['Ben counted both neighbours as good and protected Ann.']);
    expect(t.told('Zombuul')[0]).not.toContain('Fool');
    const byDay = atNight(1, { Ann: 'saint', Ben: 'tealady', Cat: 'spy' });
    byDay.dawn(1);
    byDay.record({ type: 'NominationsOpened' });
    byDay.does({ kind: 'execute', playerId: 'ann' }, { 'tea-ann-ben': 'yes' });
    expect(byDay.told('Execution').join(' ')).toContain('Tea Lady');
  });
  it('the Po: waiting, then three attacks', () => {
    const t = atNight(2, { Eve: 'po', Fin: 'tinker' });
    t.learns('po', { kind: 'declined' });
    t.dawn(2);
    t.night(3);
    t.chooses('po', ['cat', 'dan', 'fin']);
    expect(t.told('Po')).toEqual([
      'Eve chose no-one: 3 attacks next time',
      'Eve attacked Cat, Dan and Fin: all 3 died',
    ]);
  });

  it('the revival appears before the new attack, once, as its own decision', () => {
    const t = atNight(2, { Eve: 'shabaloth', Gus: 'pacifist' });
    t.chooses('shabaloth', ['ben', 'hal']);
    t.dawn(2);
    t.night(3);
    t.decides('before-turn-shabaloth', { regurgitate: 'hal' });
    t.chooses('shabaloth', ['cat', 'dan']);
    expect(t.told('Shabaloth')).toEqual([
      'Eve attacked Ben and Hal: Hal died',
      'Hal came back to life (regurgitated)',
      'Eve attacked Cat and Dan: both died',
    ]);
  });

  it('the Fool saved by the Pacifist and a self-drunk Innkeeper get the actual protection in review', () => {
    const t = atNight(1, { Gus: 'pacifist' });
    t.dawn(1);
    t.does({ kind: 'execute', playerId: 'jo' }, { pacifist: 'no' });
    expect(t.told('Execution')[0]).toContain('the Pacifist');
    t.night(2);
    t.chooses('innkeeper', ['ivy', 'ann'], { drunk: 'ivy' });
    expect(t.told('Innkeeper')[0]).toContain('Neither was protected');
  });

  it('the Shabaloth in older games with a single combined step', () => {
    const t = atNight(2, { Eve: 'shabaloth', Gus: 'pacifist' });
    t.chooses('shabaloth', ['ben', 'hal']);
    t.dawn(2);
    t.night(3);
    t.chooses('shabaloth', ['cat', 'dan'], { regurgitate: 'hal' });
    expect(t.told('Shabaloth')).toEqual([
      'Eve attacked Ben and Hal: Hal died',
      'Hal came back to life (regurgitated) / Eve attacked Cat and Dan: both died',
    ]);
  });

  it('does not report that the Philosopher gained a Goon ability that failed immediately', () => {
    const t = atNight(1, { Ann: 'philosopher' });
    t.chooses('philosopher', [], {}, 'goon');
    expect(t.told('Philosopher')[0]).not.toContain('gained');
    expect(t.told('Philosopher')[0]).toContain('Goon');
  });
  it('keeps a Barista-protected chooser sober in the recap when they pick the Goon', () => {
    const t = atNight(2, { Eve: 'shabaloth' });
    t.record({
      type: 'ReminderAdded',
      playerId: 'eve',
      label: 'Sober & Healthy',
      sourceCharacterId: 'barista',
      sourcePlayerId: null,
      reminderId: 'coffee',
      expires: 'dusk',
    });
    t.chooses('shabaloth', ['fin', 'dan']);
    expect(t.told('Shabaloth')[0]).not.toContain('Drunk');
  });
  it('shows a poisoned Sage clue even after removing the Pukka token', () => {
    const t = atNight(1, { Eve: 'pukka', Ben: 'sage' });
    t.chooses('pukka', ['ben']);
    t.dawn(1);
    t.night(2);
    t.chooses('pukka', ['cat']);
    t.learns('sage', { kind: 'players', playerIds: ['dan', 'hal'] });
    expect(t.told('Sage')[0]).toContain('Poisoned (the Pukka)');
  });
  it('the Pukka: poison one night, death the next, even when the Exorcist stops it waking', () => {
    const t = atNight(1, { Eve: 'pukka', Cat: 'exorcist' });
    t.chooses('pukka', ['hal']);
    t.dawn(1);
    t.night(2);
    t.chooses('pukka', ['dan']);
    t.dawn(2);
    t.night(3);
    t.chooses('exorcist', ['eve']);
    t.sleeps('pukka');
    expect(t.told('Pukka')).toEqual([
      'Eve poisoned Hal',
      'Eve poisoned Dan / Hal was poisoned earlier and died',
      "Eve didn't wake (the Exorcist) / Dan was poisoned earlier and died",
    ]);
    expect(t.told('Exorcist')).toEqual(["Cat chose Eve, so the Demon didn't wake"]);
  });

  it('both Grandmothers and the correct grandchild are identified in the same review', () => {
    const t = bmr({ Ben: 'grandmother', Eve: 'po' });
    t.record({ type: 'StorytellerCharacterAdded', characterId: 'pope' });
    t.night(1);
    t.learns('grandmother', { kind: 'players', playerIds: ['cat'] });
    t.learns('grandmother@p2', { kind: 'players', playerIds: ['cat'] });
    t.dawn(1);
    t.night(2);
    t.chooses('po', ['cat']);
    expect(t.told('Po')).toEqual([
      'Eve attacked Cat, who died / Ann died too: Cat was their grandchild / Ben died too: Cat was their grandchild',
    ]);
  });
  it('a public non-change still has both halves of the story in review', () => {
    const t = atNight(2, { Eve: 'shabaloth', Gus: 'pacifist' });
    t.chooses('shabaloth', ['ben', 'hal']);
    t.dawn(2);
    t.night(3);
    t.decides('before-turn-shabaloth', { regurgitate: 'hal' });
    t.chooses('shabaloth', ['hal', 'dan']);
    expect(t.told('Shabaloth').slice(-2)).toEqual([
      'Hal came back to life (regurgitated)',
      'Eve attacked Hal and Dan: both died',
    ]);
  });
  it('the Grandmother dies with her grandchild', () => {
    const t = atNight(1, { Eve: 'po' });
    t.learns('grandmother', { kind: 'players', playerIds: ['cat'] });
    t.dawn(1);
    t.night(2);
    t.chooses('po', ['cat']);
    expect(t.told('Grandmother')).toEqual(['Ann learned Cat is their grandchild']);
    expect(t.told('Po')).toEqual([
      'Eve attacked Cat, who died / Ann died too: Cat was their grandchild',
    ]);
  });

  it('why nobody died, unless their own icon says it', () => {
    const t = atNight(2, { Eve: 'po' });
    t.chooses('innkeeper', ['cat', 'dan'], { drunk: 'dan' });
    t.chooses('po', ['cat']);
    expect(t.told('Innkeeper')).toEqual(['Ivy protected Cat and Dan: Dan is drunk until dusk']);
    expect(t.told('Po')).toEqual(['Eve attacked Cat: nobody died (the Innkeeper)']);
    const other = atNight(2, { Eve: 'po' });
    other.chooses('po', ['jo']);
    expect(other.told('Po')).toEqual(['Eve attacked Jo: nobody died']);
  });

  it('a fresh claim can save an executed player and the review credits the Ventriloquist', () => {
    const t = atNight(2, { Gus: 'pacifist' });
    t.record({ type: 'StorytellerCharacterAdded', characterId: 'ventriloquist' });
    t.dawn(2);
    t.does({ kind: 'execute', playerId: 'cat' }, { ventriloquist: 'save' });
    expect(t.told('Execution')[0]).toBe("Cat was executed, but didn't die (the Ventriloquist)");
  });
  it('why someone survived their execution', () => {
    const survive = (changes: Record<string, string>, playerId: string, answers: Answers = {}) => {
      const t = atNight(2, changes);
      if (changes.Hal === 'devilsadvocate') t.chooses('devilsadvocate', ['cat']);
      t.dawn(2);
      t.does({ kind: 'execute', playerId }, answers);
      return t.told('Execution')[0];
    };
    expect(survive({ Hal: 'devilsadvocate' }, 'cat')).toBe(
      "Cat was executed, but didn't die (the Devil's Advocate)",
    );
    // Gus's neighbours are the Goon (good so far) and the Innkeeper.
    expect(survive({ Hal: 'innkeeper', Ivy: 'assassin' }, 'hal')).toBe(
      "Hal was executed, but didn't die (the Tea Lady)",
    );
    expect(survive({ Gus: 'pacifist' }, 'cat', { pacifist: 'no' })).toBe(
      "Cat was executed, but didn't die (the Pacifist)",
    );
    expect(survive({}, 'jo')).toBe("Jo was executed, but didn't die");
    expect(survive({}, 'eve')).toBe('Eve was executed and seemed to die, but lives on');
  });

  it('reports the apparent death, the new Zombuul and each separate attack once', () => {
    const t = atNight(1, { Dan: 'scarletwoman' });
    t.dawn(1);
    t.does({ kind: 'execute', playerId: 'eve' });
    t.night(2);
    t.dawn(2);
    t.night(3);
    t.chooses('zombuul', ['cat']);
    t.chooses('zombuul@1', ['ivy']);
    const lines = t.recap().map(words).join(' ');
    expect(lines.match(/Eve was executed and seemed to die/g)).toHaveLength(1);
    expect(lines.match(/Dan became the Zombuul/g)).toHaveLength(1);
    expect(lines).toContain('Eve attacked Cat');
    expect(lines).toContain('Dan attacked Ivy');
  });

  it('the Gambler: wrong and dead, wrong but saved, or right', () => {
    const t = atNight(2, { Cat: 'gambler' });
    t.chooses('innkeeper', ['cat', 'ben'], { drunk: 'ben' });
    t.chooses('gambler', ['eve'], {}, 'po');
    t.dawn(2);
    t.night(3);
    t.chooses('gambler', ['eve'], {}, 'zombuul');
    t.dawn(3);
    t.night(4);
    t.chooses('gambler', ['cat'], {}, 'fool');
    expect(t.told('Gambler')).toEqual([
      "Cat guessed Eve is the Po: wrong, but they didn't die (the Innkeeper)",
      'Cat guessed Eve is the Zombuul: right',
      "Cat guessed they're the Fool: wrong, so they died",
    ]);
  });

  it('the Goon turns evil and dies when the Assassin chooses them first', () => {
    const t = atNight(2);
    t.chooses('assassin', ['fin']);
    t.chooses('chambermaid', ['ann', 'ben']);
    expect(t.told('Assassin')).toEqual(['Hal chose Fin, who died / Fin turned evil']);
  });

  it('the Assassin, the Godfather, the Gossip and the Tinker', () => {
    const t = atNight(2, { Cat: 'gossip', Fin: 'tinker', Eve: 'po' });
    t.chooses('assassin', ['jo']);
    t.dawn(2);
    t.record({ type: 'DayFlagSet', flag: 'gossipTrue', value: true });
    t.does({ kind: 'execute', playerId: 'fin' });
    t.night(3);
    t.chooses('godfather', ['ivy']);
    t.decides('gossip', { victim: 'ann' });
    expect(t.told('Assassin')).toEqual(['Hal chose Jo, who died']);
    expect(t.told('Godfather')).toEqual(['Dan chose Ivy, who died']);
    expect(t.told('Gossip')).toEqual(["Cat's statement was true, so Ann died"]);
    const u = atNight(2, { Fin: 'tinker' });
    u.decides('tinker', { dies: 'yes' });
    expect(u.told('Tinker')).toEqual(['Fin died']);
  });

  it('the Moonchild: only a good player dies', () => {
    const chose = (chosenId: string) => {
      const t = atNight(1, { Fin: 'moonchild' });
      t.dawn(1);
      t.does({ kind: 'execute', playerId: 'fin' });
      t.does({ kind: 'moonchild', moonchildId: 'fin', chosenId });
      t.night(2);
      t.decides('moonchild');
      return t.told('Moonchild');
    };
    expect(chose('cat')).toEqual(['Fin chose Cat', 'Fin had chosen Cat, who died']);
    expect(chose('dan')).toEqual(['Fin chose Dan', "Fin had chosen Dan, who's evil: nobody died"]);
  });

  it('the Lunatic’s made-up night, and what the Apprentice became', () => {
    const t = atNight(1, { Fin: 'lunatic', Cat: 'apprentice' });
    t.learns('lunatic', {
      kind: 'pair',
      playerIds: ['ann'],
      characterIds: ['fool', 'gambler', 'gossip'],
    });
    t.dawn(1);
    t.night(2);
    t.chooses('lunatic', ['ben']);
    expect(t.told('Lunatic')).toEqual([
      'Fin was shown Ann as their Minion / Fin was shown these bluffs: Fool, Gambler, Gossip',
      'Fin thought they attacked Ben',
    ]);
  });

  it('someone using another character’s ability: who got drunk', () => {
    const t = table(
      BAD_MOON_RISING,
      [['Ann', 'apprentice', 'good'], ...Object.entries({ ...SEATS, Ben: 'gambler' }).slice(1)],
      [],
    );
    t.night(1);
    t.record({
      type: 'AbilityGained',
      playerId: 'ann',
      characterId: 'sailor',
      cause: 'apprentice',
    });
    t.chooses('sailor-apprentice', ['cat'], { drunk: 'cat' });
    expect(t.told('Sailor')).toEqual(['Ann chose Cat, who is drunk until dusk']);
  });

  it('what an execution set off: the Minstrel and the Mastermind', () => {
    const t = atNight(1, { Cat: 'minstrel' });
    t.dawn(1);
    t.does({ kind: 'execute', playerId: 'hal' });
    expect(t.told('Execution')).toEqual([
      'Hal was executed / Everyone else is drunk until dusk tomorrow (the Minstrel)',
    ]);
    const u = atNight(1, { Dan: 'mastermind', Eve: 'po' });
    u.dawn(1);
    u.does({ kind: 'execute', playerId: 'eve' });
    expect(u.told('Execution')).toEqual([
      'Eve was executed / The Mastermind keeps the game going for one more day',
    ]);
  });
});

describe('the review of Sects & Violets', () => {
  const SEATS: Record<string, string> = {
    Ann: 'flowergirl',
    Ben: 'sweetheart',
    Eve: 'savant',
    Cat: 'witch',
    Dan: 'vortox',
    Fin: 'juggler',
    Gus: 'artist',
    Hal: 'snakecharmer',
  };
  const snv = (changes: Record<string, string> = {}) =>
    table(SECTS_AND_VIOLETS, Object.entries({ ...SEATS, ...changes }) as SeatSpec[]);

  it('why what they were told might not be true', () => {
    const t = snv({ Ann: 'clockmaker' });
    t.night(1);
    t.learns('clockmaker', { kind: 'number', value: 3 });
    expect(t.told('Clockmaker')).toEqual([
      'Ann learned the Demon is 3 steps from its nearest Minion [Had to be false (the Vortox)]',
    ]);
    const u = snv({ Cat: 'clockmaker', Dan: 'nodashii' });
    u.night(1);
    u.learns('clockmaker', { kind: 'number', value: 1 });
    expect(u.told('Clockmaker')).toEqual([
      'Cat learned the Demon is 1 step from its nearest Minion [Poisoned (the No Dashii): may be false]',
    ]);
  });

  it('what a death set off: someone drunk from now on', () => {
    const t = snv();
    t.night(1);
    t.dawn(1);
    t.night(2);
    t.chooses('vortox', ['ben'], { sweetheart: 'ann' });
    expect(t.told('Vortox')).toEqual([
      'Dan attacked Ben, who died / Ann is drunk from now on (the Sweetheart)',
    ]);
    const u = snv();
    u.night(1);
    u.dawn(1);
    u.does({ kind: 'execute', playerId: 'ben' }, { sweetheart: 'ann' });
    // The Sweetheart's own token leads this one, so it isn't said twice.
    expect(u.told('Execution')).toEqual(['Ben was executed / Ann is drunk from now on']);
  });

  it('who became what', () => {
    const t = snv();
    t.night(1);
    t.chooses('snakecharmer', ['dan']);
    expect(t.told('Snake Charmer')).toEqual([
      'Hal chose Dan / Hal became the Vortox, now evil / Dan became the Snake Charmer, now good / Dan is poisoned for the rest of the game',
    ]);
  });

  it('names a Traveller who joined between nominations in the same review entry', () => {
    const t = snv();
    t.night(1);
    t.dawn(1);
    t.record({ type: 'NominationMade', nominationId: 'a', nominatorId: 'cat', nomineeId: 'ben' });
    t.record({ type: 'PlayerSeated', playerId: 'late', name: 'Pat', seatIndex: 0 });
    t.record({ type: 'CharacterAssigned', playerId: 'late', characterId: 'beggar' });
    t.record({ type: 'TravellerAlignmentSet', playerId: 'late', alignment: 'good' });
    t.record({ type: 'NominationMade', nominationId: 'b', nominatorId: 'late', nomineeId: 'ann' });
    expect(t.told('Nominations').join(' ')).toContain('Pat nominated Ann');
  });

  it('the day in the order it happened, each thing as it ended up', () => {
    const t = snv();
    t.night(1);
    t.dawn(1);
    t.record({
      type: 'NominationMade',
      nominationId: 'a',
      nominatorId: 'cat',
      nomineeId: 'ben',
    });
    t.record({ type: 'JugglerGuessed', jugglerId: 'fin', guesses: [] });
    const cat = { playerId: 'cat', characterId: 'witch' };
    t.record({ type: 'JugglerGuessed', jugglerId: 'fin', guesses: [cat] });
    t.record({
      type: 'ReminderAdded',
      reminderId: 'used',
      playerId: 'gus',
      label: 'No Ability',
      sourceCharacterId: 'artist',
      sourcePlayerId: null,
      expires: 'never',
    });
    t.record({
      type: 'JugglerGuessed',
      jugglerId: 'fin',
      guesses: [cat, { playerId: 'ann', characterId: 'sage' }],
    });
    t.record({ type: 'VoteRecorded', nominationId: 'a', voterId: 'dan', voted: true });
    t.does({ kind: 'execute', playerId: 'ann' });
    expect(
      t
        .recap()
        .slice(1)
        .map((e) => `${e.title}: ${words(e)}`),
    ).toEqual([
      'Nominations: Cat nominated Ben: 1 vote',
      'Juggler: Fin guessed 1 of 2 right: / Cat as the Witch: right / Ann as the Sage: wrong',
      'Artist: Gus asked their question [Had to be false (the Vortox)]',
      'Execution: Ann was executed',
    ]);
  });
});

describe('the review of any game', () => {
  const same = (a: Phase, b: Phase) => JSON.stringify(a) === JSON.stringify(b);

  it.each([
    ['Trouble Brewing', TROUBLE_BREWING],
    ['Bad Moon Rising', BAD_MOON_RISING],
    ['Sects & Violets', SECTS_AND_VIOLETS],
  ])('%s: everything that matters is said, and only sense', (_, script) => {
    for (let seed = 1; seed <= 60; seed++) {
      const log = randomGame(script, 5 + (seed % 11), seed);
      const recap = gameRecap(log, script);
      const at = `${script.id}, game ${seed}`;

      expect(recap[0], at).toMatchObject({ kind: 'start' });
      expect(
        recap.findIndex((e) => e.kind === 'over'),
        at,
      ).toBe(recap.length - 1);
      for (const entry of recap.slice(1)) {
        expect(entry.lines.length, at).toBeGreaterThan(0);
        for (const line of [...entry.lines, ...(entry.note ? [entry.note] : [])]) {
          const text = noteText(line, entry.state);
          expect(text, at).not.toMatch(/undefined|null|\?| {2}| ,|^$|\(\)/);
          expect(iconsOf(line).filter((id) => id === '').length, at).toBe(0);
        }
      }

      // Everything that happened to someone is told, when it happened, naming them.
      const said = (phase: Phase, playerId: string, pattern: RegExp) =>
        recap.some(
          (e) => same(e.phase, phase) && e.playerIds.includes(playerId) && pattern.test(words(e)),
        );
      let state: GameState | null = null;
      for (const { event } of log) {
        const phase: Phase | undefined = state?.phase;
        state = applyEvent(state, event);
        if (!phase || phase.kind === 'setup') continue;
        const what = MATTERS[event.type];
        if (what && 'playerId' in event && event.playerId) {
          const detail = `${at}: ${event.type} of ${event.playerId}, ${JSON.stringify(phase)}`;
          expect(said(phase, event.playerId, what), detail).toBe(true);
        }
      }
    }
  });
});

/** The characters whose icons a line shows by players' names ('' if someone has none). */
const iconsOf = (parts: readonly NotePart[]): string[] =>
  parts.flatMap((p) =>
    typeof p === 'string'
      ? []
      : 'em' in p
        ? iconsOf(p.em)
        : 'player' in p && p.role !== false
          ? [p.as?.characterId ?? '']
          : [],
  );

/** What has to be in the review, whatever else isn't. */
const MATTERS: Partial<Record<GameEvent['type'], RegExp>> = {
  PlayerDied: /died|left the game/,
  PlayerSeemedToDie: /seemed to die/,
  Executed: /executed/,
  Exiled: /was exiled|survived exile/,
  PlayerResurrected: /came back to life/,
  CharacterChanged: /became the|into the|themself into/,
  AlignmentChanged: /turned (good|evil)|now (good|evil)/,
};
