import { getCharacter } from '../../data/characters';
import type { Script } from '../../data/scripts';
import type { GameEvent, LoggedEvent, StepResult } from '../model/events';
import type { GameState, Phase, PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import { buildNightPlan, type NightStep } from '../night/plan';
import { applyEvent } from '../reducer';
import { characterSummary } from '../selectors/players';
import { abilityStatus } from '../selectors/status';

/**
 * A game told as a story, one beat per Storyteller action: who woke and what they chose or
 * learned, who died, what happened by day. For walking the players through a finished game.
 * Built entirely from the event log.
 */
export interface RecapEntry {
  /** When it happened. */
  phase: Phase;
  title: string;
  /** For the icon. */
  characterId?: CharacterId;
  lines: string[];
  /** E.g. the player was drunk or poisoned, so their info may have been false. */
  note?: string;
  /** Who was involved, to point out on the grimoire. */
  playerIds: PlayerId[];
  /** The grimoire just after it happened. */
  state: GameState;
}

export function gameRecap(log: readonly LoggedEvent[], script: Script): RecapEntry[] {
  const entries: RecapEntry[] = [];
  let state: GameState | null = null;
  for (const action of groupByAction(log)) {
    const before: GameState | null = state;
    const events = action.map((e) => e.event);
    const after: GameState = events.reduce<GameState | null>(applyEvent, before)!;
    state = after;
    if (before) entries.push(...describe(before, after, events, script));
  }
  return entries;
}

function groupByAction(log: readonly LoggedEvent[]): LoggedEvent[][] {
  const groups: LoggedEvent[][] = [];
  for (const logged of log) {
    const last = groups[groups.length - 1];
    if (last && last[0]!.action === logged.action) last.push(logged);
    else groups.push([logged]);
  }
  return groups;
}

function describe(
  before: GameState,
  after: GameState,
  events: GameEvent[],
  script: Script,
): RecapEntry[] {
  const name = (id: PlayerId) => before.players[id]?.name ?? after.players[id]?.name ?? '?';
  const who = (id: PlayerId) => {
    const p = before.players[id] ?? after.players[id];
    return p ? `${p.name} (${shortCharacter(p)})` : '?';
  };
  const entry = (e: Omit<RecapEntry, 'state' | 'phase'>, phase: Phase = before.phase) => ({
    ...e,
    playerIds: [...new Set(e.playerIds)],
    phase,
    state: after,
  });
  const find = <T extends GameEvent['type']>(type: T) =>
    events.find((e): e is Extract<GameEvent, { type: T }> => e.type === type);
  const all = <T extends GameEvent['type']>(type: T) =>
    events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
  // What a death led to: a new Demon, said once at the end of the beat.
  const changes = eventNotes(events, who);

  const started = find('NightStarted');
  if (started?.night === 1) {
    // The grimoire shows who's who (and the red herring and bluffs). Who ran it, and whose bag.
    const lines = [
      after.storyteller && `Storyteller: ${after.storyteller.name}.`,
      after.preparedBagBy && `The characters came from ${after.preparedBagBy.name}'s prepared bag.`,
    ].filter((line): line is string => Boolean(line));
    return [entry({ title: 'The grimoire', lines, playerIds: [] }, { kind: 'setup' })];
  }
  // The day's nominations and visits, told once the day is over and they're all in.
  const dayOver = before.phase.kind === 'day' && (started || find('GameEnded'));
  const summed = dayOver ? daySummary(before, who, name).map((e) => entry(e)) : [];
  if (started) return summed;

  const step = find('NightStepCompleted');
  if (step) {
    const planned = buildNightPlan(before, script, step.night).find((s) => s.id === step.stepId);
    const described = planned && describeStep(before, planned, step.result, events, who, name);
    return described ? [entry(described)] : [];
  }

  const ended = find('GameEnded');
  const endLine = ended && `${ended.winner === 'good' ? 'Good' : 'Evil'} wins: ${ended.reason}`;
  const result: RecapEntry[] = [...summed];
  const push = (title: string, line: string, playerIds: PlayerId[], characterId?: string) =>
    result.push(
      entry({ title, lines: [line, ...changes], playerIds, ...(characterId && { characterId }) }),
    );

  const virgin = find('VirginNominated');
  const slayer = find('SlayerShot');
  const executed = find('Executed');
  const died = all('PlayerDied');
  if (virgin) {
    push(
      'Virgin nominated',
      executed
        ? `${who(virgin.nominatorId)} nominated ${who(virgin.virginId)} and was executed immediately.`
        : `${who(virgin.nominatorId)} nominated ${who(virgin.virginId)}: nothing happened.`,
      [virgin.nominatorId, virgin.virginId],
      'virgin',
    );
  } else if (slayer) {
    push(
      'Slayer shot',
      died.length > 0
        ? `${who(slayer.slayerId)} shot ${who(slayer.targetId)}, who died.`
        : `${who(slayer.slayerId)} shot ${who(slayer.targetId)}: nothing happened.`,
      [slayer.slayerId, slayer.targetId],
      'slayer',
    );
  } else if (executed) {
    const p = before.players[executed.playerId];
    push(
      'Execution',
      !p?.alive
        ? `${who(executed.playerId)} was executed (already dead).`
        : executed.survived
          ? `${who(executed.playerId)} was executed but didn't die.`
          : `${who(executed.playerId)} was executed.`,
      [executed.playerId],
    );
  } else if (died.length > 0) {
    for (const d of died) {
      push(
        d.cause === 'gunslinger' ? 'Gunslinger shot' : d.cause === 'left' ? 'Left' : 'Death',
        d.cause === 'gunslinger'
          ? `${who(d.playerId)} was shot by the Gunslinger and died.`
          : d.cause === 'left'
            ? `${who(d.playerId)} left the game.`
            : `${who(d.playerId)} died.`,
        [d.playerId],
        d.cause === 'gunslinger' ? 'gunslinger' : undefined,
      );
    }
  }

  if (before.phase.kind !== 'setup') {
    for (const added of all('StorytellerCharacterAdded')) {
      const def = getCharacter(added.characterId);
      push(
        `${def.team === 'loric' ? 'Loric' : 'Fabled'} added`,
        `The ${def.name} joined the game.`,
        [],
        def.id,
      );
    }
    for (const removed of all('StorytellerCharacterRemoved')) {
      const def = getCharacter(removed.characterId);
      push(
        `${def.team === 'loric' ? 'Loric' : 'Fabled'} removed`,
        `The ${def.name} left the game.`,
        [],
        def.id,
      );
    }
  }
  for (const seeming of all('PlayerSeemedToDie')) {
    if (seeming.cause === 'execution') continue;
    push('Death', `${who(seeming.playerId)} "died" (the Zombuul: alive, but registers as dead).`, [
      seeming.playerId,
    ]);
  }
  for (const chose of all('MoonchildChose')) {
    push(
      'Moonchild',
      `${who(chose.moonchildId)} chose ${who(chose.chosenId)}.`,
      [chose.moonchildId, chose.chosenId],
      'moonchild',
    );
  }
  for (const chose of all('KlutzChose')) {
    push(
      'Klutz',
      `${who(chose.klutzId)} chose ${who(chose.chosenId)}.`,
      [chose.klutzId, chose.chosenId],
      'klutz',
    );
  }
  if (find('MastermindTriggered')) {
    push(
      'Mastermind',
      'The Demon was executed, but the Mastermind keeps the game going one more day.',
      [],
      'mastermind',
    );
  }
  for (const exile of all('Exiled')) {
    push('Exile', `${who(exile.playerId)} was exiled.`, [exile.playerId]);
  }
  for (const answered of all('ArtistAnswered')) {
    const said = { yes: 'yes', no: 'no', unknown: '"I don’t know"' }[answered.answer];
    push(
      'Artist',
      `${who(answered.artistId)} asked a question: the answer was ${said}.`,
      [answered.artistId],
      'artist',
    );
  }
  for (const revived of all('PlayerRevived')) {
    push('Correction', `${name(revived.playerId)} was marked alive again.`, [revived.playerId]);
  }
  const joined = find('PlayerSeated');
  if (joined && before.phase.kind !== 'setup') {
    const p = after.players[joined.playerId];
    if (p) {
      push(
        'Traveller joined',
        `${p.name} joined as the ${characterSummary(p)}.`,
        [p.id],
        p.characterId ?? undefined,
      );
    }
  }
  if (endLine) result.push(entry({ title: 'Game over', lines: [endLine], playerIds: [] }));
  return result;
}

/** What was said and done during a day that only adds up once it's over. */
function daySummary(
  state: GameState,
  who: (id: PlayerId) => string,
  name: (id: PlayerId) => string,
): Array<Omit<RecapEntry, 'state' | 'phase'>> {
  if (state.phase.kind !== 'day') return [];
  const day = state.phase.day;
  const entries: Array<Omit<RecapEntry, 'state' | 'phase'>> = [];
  const nominations = state.nominations.filter((n) => n.day === day);
  if (nominations.length > 0) {
    entries.push({
      title: 'Nominations',
      lines: nominations.map((n) => {
        const votes = n.voterIds.length;
        return `${who(n.nominatorId)} nominated ${who(n.nomineeId)}: ${votes} ${votes === 1 ? 'vote' : 'votes'}.`;
      }),
      playerIds: nominations.flatMap((n) => [n.nominatorId, n.nomineeId]),
    });
  }
  for (const visit of state.savantVisits.filter((v) => v.day === day)) {
    entries.push({
      title: 'Savant',
      characterId: 'savant',
      lines: [
        `${who(visit.savantId)} was told:`,
        ...visit.statements.map((s) => `${s.truth === null ? '•' : s.truth ? '✓' : '✗'} ${s.text}`),
      ],
      playerIds: [visit.savantId],
    });
  }
  for (const guesses of state.jugglerGuesses.filter((g) => g.day === day && g.guesses.length > 0)) {
    entries.push({
      title: 'Juggler',
      characterId: 'juggler',
      lines: [
        `${who(guesses.jugglerId)} guessed ${guesses.guesses
          .map((g) => `${name(g.playerId)} as the ${getCharacter(g.characterId).name}`)
          .join(', ')}.`,
        guesses.real
          ? `${guesses.correct} of ${guesses.guesses.length} correct.`
          : 'A fake-out: they weren’t really juggling.',
      ],
      playerIds: [guesses.jugglerId, ...guesses.guesses.map((g) => g.playerId)],
    });
  }
  return entries;
}

/**
 * One night step, kept short: the title already names the character. Routine steps (Minion and
 * Demon info, "You are", the Spy, skipped steps) are left out. Null when there's nothing to say.
 */
function describeStep(
  before: GameState,
  step: NightStep,
  result: StepResult,
  events: GameEvent[],
  who: (id: PlayerId) => string,
  name: (id: PlayerId) => string,
): Omit<RecapEntry, 'state' | 'phase'> | null {
  if (step.kind !== 'character' || result.kind === 'done') return null;
  const actor = before.players[step.actorIds[0]!]!;
  const characterId = step.characterId!;
  const status = abilityStatus(before, actor.id);
  const note = status.isTheDrunk
    ? `${actor.name} was the Drunk: no effect, info may be false.`
    : status.drunk
      ? `${actor.name} was drunk: no effect, info may be false.`
      : status.poisonedBy
        ? `${actor.name} was poisoned: no effect, info may be false.`
        : undefined;
  const base = { title: getCharacter(characterId).name, characterId, ...(note && { note }) };
  const me = actor.name;
  const names = (ids: readonly PlayerId[]) => ids.map(who).join(' and ');

  switch (result.kind) {
    case 'choice': {
      const [target] = result.playerIds;
      const playerIds = [actor.id, ...result.playerIds];
      const changes = eventNotes(events, who);
      if (getCharacter(characterId).team !== 'demon' || characterId === 'barber') {
        const verb = CHOICE_VERBS[characterId] ?? ((t: string) => `chose ${t}`);
        return {
          ...base,
          lines: [`${me} ${verb(names(result.playerIds))}.`, ...changes],
          playerIds,
        };
      }
      const deaths = events.flatMap((e) => (e.type === 'PlayerDied' ? [e.playerId] : []));
      const newDemon = changes;
      let line: string;
      if (target === actor.id) {
        line = deaths.includes(actor.id)
          ? `${me} chose themself and died.`
          : `${me} chose themself: nothing happened.`;
      } else if (deaths.length === 0) {
        line = `${me} attacked ${who(target!)}: nobody died.`;
      } else if (deaths.includes(target!)) {
        line = `${me} attacked ${who(target!)}, who died.`;
      } else {
        line = `${me} attacked ${who(target!)}: ${names(deaths)} died instead.`;
      }
      return { ...base, lines: [line, ...newDemon], playerIds: [...playerIds, ...deaths] };
    }
    case 'yesno':
      return {
        ...base,
        lines: [
          result.playerIds.length > 0
            ? `${me} chose ${names(result.playerIds)}: ${result.value ? 'yes' : 'no'}.`
            : `${me} was told ${result.value ? 'yes' : 'no'}.`,
        ],
        playerIds: [actor.id, ...result.playerIds],
      };
    case 'number':
      return {
        ...base,
        lines: [
          `${me} ${(NUMBER_PHRASES[characterId] ?? ((n) => `was shown ${n}`))(result.value)}.`,
        ],
        playerIds: [actor.id],
      };
    case 'oneOfTwo':
      return {
        ...base,
        lines: [
          result.shownCharacterId === null
            ? `${me} was shown 0 Outsiders.`
            : `${me} was shown ${result.playerIds.map(name).join(' and ')}: one is the ${getCharacter(result.shownCharacterId).name}.`,
        ],
        playerIds: [actor.id, ...result.playerIds],
      };
    case 'character': {
      const shown = getCharacter(result.characterId).name;
      return {
        ...base,
        lines: [
          characterId === 'ravenkeeper'
            ? `${me} chose ${result.playerIds.map(name).join(' and ')}: shown the ${shown}.`
            : `${me} was shown the ${shown}.`,
        ],
        playerIds: [actor.id, ...result.playerIds],
      };
    }
    case 'pair':
      return {
        ...base,
        lines: [
          `${me} chose ${names(result.playerIds)}: shown ${result.characterIds.map((id) => getCharacter(id).name).join(' and ')}.`,
        ],
        playerIds: [actor.id, ...result.playerIds],
      };
    case 'picked': {
      const character = result.characterId ? getCharacter(result.characterId).name : 'nothing';
      return {
        ...base,
        lines: [
          result.playerIds.length > 0
            ? `${me} chose ${names(result.playerIds)} and the ${character}.`
            : `${me} chose the ${character}.`,
        ],
        playerIds: [actor.id, ...result.playerIds],
      };
    }
    case 'players':
      return {
        ...base,
        lines: [`${me} was shown ${names(result.playerIds)}: one of them is the Demon.`],
        playerIds: [actor.id, ...result.playerIds],
      };
    case 'declined':
      return null;
  }
}

/** Short notes for changes an action caused: new characters, sides, abilities, comebacks. */
function eventNotes(events: readonly GameEvent[], who: (id: PlayerId) => string): string[] {
  return events.flatMap((e) => {
    switch (e.type) {
      case 'CharacterChanged':
        return [`${who(e.playerId)} became the ${getCharacter(e.characterId).name}.`];
      case 'AlignmentChanged':
        return [`${who(e.playerId)} turned ${e.alignment} (the ${getCharacter(e.cause).name}).`];
      case 'AbilityGained':
        return [`${who(e.playerId)} gained the ${getCharacter(e.characterId).name}'s ability.`];
      case 'PlayerResurrected':
        return [`${who(e.playerId)} came back to life (the ${getCharacter(e.cause).name}).`];
      case 'PlayerSeemedToDie':
        return e.cause === 'execution'
          ? [`${who(e.playerId)} is the Zombuul: they live on, registering as dead.`]
          : [];
      default:
        return [];
    }
  });
}

const CHOICE_VERBS: Record<string, (targets: string) => string> = {
  poisoner: (t) => `poisoned ${t}`,
  monk: (t) => `protected ${t}`,
  butler: (t) => `chose ${t} as Master`,
  bureaucrat: (t) => `gave ${t} 3 votes`,
  thief: (t) => `gave ${t} a negative vote`,
  witch: (t) => `cursed ${t}`,
  snakecharmer: (t) => `chose ${t}`,
  barber: (t) => `swapped ${t} (the Barber's haircut)`,
  bonecollector: (t) => `gave ${t} back their ability until dusk`,
  harlot: (t) => `visited ${t}`,
};

const NUMBER_PHRASES: Record<string, (n: number) => string> = {
  chef: (n) => `learned ${n} ${n === 1 ? 'pair' : 'pairs'} of evil players`,
  empath: (n) => `learned ${n} evil ${n === 1 ? 'neighbour' : 'neighbours'}`,
  clockmaker: (n) =>
    `learned the Demon is ${n} ${n === 1 ? 'step' : 'steps'} from its nearest Minion`,
  oracle: (n) => `learned ${n} dead ${n === 1 ? 'player is' : 'players are'} evil`,
  juggler: (n) => `learned ${n} ${n === 1 ? 'guess was' : 'guesses were'} correct`,
  mathematician: (n) => `learned ${n} ${n === 1 ? 'ability' : 'abilities'} worked abnormally`,
};

/** A character in a few words, for inside brackets: "Imp", "Drunk, thinks Empath", "Thief, evil". */
function shortCharacter(player: PlayerState): string {
  if (!player.characterId) return 'no character';
  const name = getCharacter(player.characterId).name;
  if (player.characterId === 'drunk' && player.believedCharacterId) {
    return `Drunk, thinks ${getCharacter(player.believedCharacterId).name}`;
  }
  if (getCharacter(player.characterId).team === 'traveller' && player.travellerAlignment) {
    return `${name}, ${player.travellerAlignment}`;
  }
  return name;
}
