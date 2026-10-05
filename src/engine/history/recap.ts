import { getCharacter } from '../../data/characters';
import type { Script } from '../../data/scripts';
import type { GameEvent, LoggedEvent, StepResult } from '../model/events';
import type { GameState, Phase, PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import { characterModule } from '../characters/registry';
import { buildNightPlan, evilTeam, type NightStep } from '../night/plan';
import { applyEvent } from '../reducer';
import { deathsDuring } from '../selectors/life';
import { characterOf, characterSummary, isTraveller, seatedPlayers } from '../selectors/players';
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
    return p ? `${p.name} (${characterSummary(p)})` : '?';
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
  const changes = all('CharacterChanged').map(
    (c) => `${who(c.playerId)} became the ${getCharacter(c.characterId).name}.`,
  );

  const started = find('NightStarted');
  if (started?.night === 1) {
    return [entry({ title: 'The grimoire', lines: setupLines(after), playerIds: [] }, after.phase)];
  }

  const step = find('NightStepCompleted');
  if (step) {
    const planned = buildNightPlan(before, script, step.night).find((s) => s.id === step.stepId);
    if (!planned || planned.kind === 'dusk') return [];
    return [entry(describeStep(before, planned, step.result, events, who, name))];
  }

  const dawn = find('DawnReached');
  if (dawn) {
    const deaths = deathsDuring(after, { kind: 'night', night: dawn.night });
    return [
      entry({
        title: `Dawn`,
        lines: [
          deaths.length === 0
            ? 'Nobody died in the night.'
            : `${deaths.map((d) => who(d.playerId)).join(' and ')} died in the night.`,
        ],
        playerIds: deaths.map((d) => d.playerId),
      }),
    ];
  }

  const ended = find('GameEnded');
  const endLine = ended && `${ended.winner === 'good' ? 'Good' : 'Evil'} wins: ${ended.reason}`;
  const result: RecapEntry[] = [];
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
      p?.alive
        ? `${who(executed.playerId)} was executed.`
        : `${who(executed.playerId)} was executed (already dead).`,
      [executed.playerId],
    );
  } else if (died.length > 0) {
    for (const d of died) {
      push(
        d.cause === 'gunslinger' ? 'Gunslinger shot' : 'Death',
        d.cause === 'gunslinger'
          ? `${who(d.playerId)} was shot by the Gunslinger and died.`
          : `${who(d.playerId)} died.`,
        [d.playerId],
        d.cause === 'gunslinger' ? 'gunslinger' : undefined,
      );
    }
  }

  for (const exile of all('Exiled')) {
    push('Exile', `${who(exile.playerId)} was exiled.`, [exile.playerId]);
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

function describeStep(
  before: GameState,
  step: NightStep,
  result: StepResult,
  events: GameEvent[],
  who: (id: PlayerId) => string,
  name: (id: PlayerId) => string,
): Omit<RecapEntry, 'state' | 'phase'> {
  const actors = step.actorIds;
  const names = (ids: readonly PlayerId[]) => ids.map(who).join(' and ');
  const team = evilTeam(before);

  switch (step.kind) {
    case 'minioninfo':
      return {
        title: 'Minion info',
        lines: [
          `The Minions (${names(actors)}) woke and learned the Demon is ${team.demon ? who(team.demon.id) : 'nobody'}.`,
        ],
        playerIds: [...actors, ...(team.demon ? [team.demon.id] : [])],
      };
    case 'demoninfo':
      return {
        title: 'Demon info',
        lines: [
          `${names(actors)} woke and learned their Minions: ${names(team.minions.map((p) => p.id)) || 'none'}.`,
          ...(before.bluffs.length > 0
            ? [`Bluffs: ${before.bluffs.map((id) => getCharacter(id).name).join(', ')}.`]
            : []),
        ],
        playerIds: [...actors, ...team.minions.map((p) => p.id)],
      };
    case 'travellerinfo':
      return {
        title: 'Evil Travellers',
        lines: [
          `${names(actors)} learned the Demon is ${team.demon ? who(team.demon.id) : 'nobody'}.`,
        ],
        playerIds: [...actors, ...(team.demon ? [team.demon.id] : [])],
      };
    case 'youare':
      return {
        title: `New ${getCharacter(step.characterId!).name}`,
        characterId: step.characterId!,
        lines: [
          `${actors.map(name).join(', ')} was told they're now the ${getCharacter(step.characterId!).name}.`,
        ],
        playerIds: actors,
      };
    default:
      break;
  }

  const actor = before.players[actors[0]!]!;
  const characterId = step.characterId!;
  const character = getCharacter(characterId).name;
  const status = abilityStatus(before, actor.id);
  const note = status.drunk
    ? `${actor.name} was the Drunk: it did nothing, and any info could have been false.`
    : status.poisonedBy
      ? `${actor.name} was poisoned: it did nothing, and any info could have been false.`
      : undefined;
  const base = { title: character, characterId, ...(note && { note }) };
  const me = who(actor.id);

  switch (result.kind) {
    case 'choice': {
      const targets = names(result.playerIds);
      const playerIds = [actor.id, ...result.playerIds];
      if (characterId === 'imp') {
        const deaths = events.filter((e) => e.type === 'PlayerDied').map((e) => e.playerId);
        const becameDemon = events
          .filter((e) => e.type === 'CharacterChanged')
          .map((e) => `${who(e.playerId)} became the ${getCharacter(e.characterId).name}.`);
        return {
          ...base,
          lines: [
            result.playerIds[0] === actor.id
              ? `${me} chose themself.`
              : `${me} attacked ${targets}.`,
            deaths.length === 0
              ? 'Nobody died.'
              : deaths.includes(result.playerIds[0]!)
                ? `${names(deaths)} died.`
                : `${names(deaths)} died instead.`,
            ...becameDemon,
          ],
          playerIds: [...playerIds, ...deaths],
        };
      }
      const verb = CHOICE_VERBS[characterId] ?? ((t: string) => `chose ${t}`);
      return { ...base, lines: [`${me} ${verb(targets)}.`], playerIds };
    }
    case 'yesno':
      return {
        ...base,
        lines: [`${me} chose ${names(result.playerIds)}: told ${result.value ? 'yes' : 'no'}.`],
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
            ? `${me} was told there are no Outsiders in play.`
            : `${me} was shown ${result.playerIds.map(name).join(' and ')}: one of them is the ${getCharacter(result.shownCharacterId).name}.`,
        ],
        playerIds: [actor.id, ...result.playerIds],
      };
    case 'character': {
      const shown = getCharacter(result.characterId).name;
      const about = result.playerIds.map(name).join(' and ');
      return {
        ...base,
        lines: [
          characterId === 'ravenkeeper'
            ? `${me} chose ${about}: shown the ${shown}.`
            : `${me} was shown the ${shown}${about ? ` (${about})` : ''}.`,
        ],
        playerIds: [actor.id, ...result.playerIds],
      };
    }
    case 'done':
      return {
        ...base,
        lines: [
          characterId === 'spy'
            ? `${me} looked at the Grimoire.`
            : characterModule(characterId).night?.kind === 'choose'
              ? `${me}: skipped (no choice recorded).`
              : `${me} woke.`,
        ],
        playerIds: [actor.id],
      };
  }
}

const CHOICE_VERBS: Record<string, (targets: string) => string> = {
  poisoner: (t) => `poisoned ${t}`,
  monk: (t) => `protected ${t}`,
  butler: (t) => `chose ${t} as their Master`,
  bureaucrat: (t) => `gave ${t} 3 votes for the day`,
  thief: (t) => `made ${t}'s vote count negatively for the day`,
};

const NUMBER_PHRASES: Record<string, (n: number) => string> = {
  chef: (n) => `learned there ${n === 1 ? 'is 1 pair' : `are ${n} pairs`} of evil players`,
  empath: (n) => `learned ${n} of their alive neighbours ${n === 1 ? 'is' : 'are'} evil`,
};

/** Who was what at the start of the game. */
function setupLines(state: GameState): string[] {
  const players = seatedPlayers(state);
  const of = (team: string) => players.filter((p) => characterOf(p)?.team === team);
  const list = (ps: PlayerState[]) =>
    ps.map((p) => `${p.name} (${characterSummary(p)})`).join(', ');
  const lines = [
    `${players.filter((p) => !isTraveller(p)).length} players.`,
    `Demon: ${list(of('demon')) || 'none'}.`,
    `Minions: ${list(of('minion')) || 'none'}.`,
    `Outsiders: ${list(of('outsider')) || 'none'}.`,
    `Townsfolk: ${list(of('townsfolk')) || 'none'}.`,
  ];
  if (of('traveller').length > 0) lines.push(`Travellers: ${list(of('traveller'))}.`);
  if (state.redHerringId) {
    lines.push(`Fortune Teller's red herring: ${state.players[state.redHerringId]?.name}.`);
  }
  if (state.bluffs.length > 0) {
    lines.push(`Demon bluffs: ${state.bluffs.map((id) => getCharacter(id).name).join(', ')}.`);
  }
  return lines;
}
