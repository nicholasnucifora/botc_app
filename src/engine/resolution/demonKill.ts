import { getCharacter } from '../../data/characters';
import type { GameEvent } from '../model/events';
import type { GameState, PlayerState } from '../model/state';
import type { PlayerId } from '../model/types';
import { alivePlayers } from '../selectors/life';
import { characterOf, characterSummary, playerLabel, seatedPlayers } from '../selectors/players';
import { abilityWorks, impairment, remindersOn } from '../selectors/status';
import { deathAftermath, scarletWomanHeir } from './death';
import { allAnswered, type Answers, type Decision, type Line } from './decisions';

/** What the Demon's kill does: questions for the Storyteller, then lines and events. */
export interface KillResolution {
  decisions: Decision[];
  lines: Line[];
  events: GameEvent[];
}

/** Protected by a Monk whose ability works (the Safe reminder is only placed if it does). */
export function monkProtected(state: GameState, playerId: PlayerId): boolean {
  return remindersOn(state, playerId).some(
    (r) => r.label === 'Safe' && r.sourceCharacterId === 'monk',
  );
}

export function soberSoldier(state: GameState, player: PlayerState): boolean {
  return player.characterId === 'soldier' && abilityWorks(state, player.id);
}

/**
 * The Imp's night kill (rules §4.2): poisoned Imp, dead target, Monk, Soldier, the Mayor's
 * bounce (★ who dies instead) and the starpass (★ which Minion, unless the Scarlet Woman must
 * take it).
 */
export function resolveDemonKill(
  state: GameState,
  demonId: PlayerId,
  targetId: PlayerId,
  answers: Answers,
): KillResolution {
  const label = (id: PlayerId) => playerLabel(state, id);
  const demon = state.players[demonId]!;
  const target = state.players[targetId]!;
  const nobody = (text: string): KillResolution => ({
    decisions: [],
    lines: [{ tone: 'ok', text: `${text} Nobody dies.` }],
    events: [],
  });

  if (!abilityWorks(state, demon.id)) {
    return nobody(`${label(demon.id)} is the Demon, but ${impairment(state, demon.id)}.`);
  }
  if (!target.alive) return nobody(`${label(target.id)} is already dead.`);
  if (monkProtected(state, target.id)) {
    return nobody(
      target.id === demon.id
        ? `${label(target.id)} chose themself, but the Monk is protecting them, so there's no starpass.`
        : `${label(target.id)} is protected by the Monk.`,
    );
  }
  if (target.id === demon.id) return starpass(state, demon, answers);
  if (soberSoldier(state, target)) return nobody(`${label(target.id)} is the Soldier.`);

  if (target.characterId === 'mayor' && abilityWorks(state, target.id)) {
    const others = seatedPlayers(state).filter((p) => p.id !== target.id);
    const cantDie = (p: PlayerState) =>
      !p.alive || monkProtected(state, p.id) || soberSoldier(state, p);
    const decision: Decision = {
      id: 'mayor',
      pick: 'player',
      question: `${label(target.id)} is the Mayor: you may have someone else die instead. Who dies?`,
      options: [
        { value: target.id, label: `${target.name} (the Mayor) dies` },
        ...others
          .filter((p) => !cantDie(p))
          .map((p) => ({ value: p.id, label: `${p.name} dies instead (${characterSummary(p)})` })),
        // Choosing a dead, Soldier or Monk-protected player means nobody dies.
        ...(others.some(cantDie)
          ? [
              {
                value: 'nobody',
                label: 'Nobody dies (you pick a dead, Soldier or protected player)',
              },
            ]
          : []),
      ],
    };
    if (!allAnswered([decision], answers)) return { decisions: [decision], lines: [], events: [] };
    if (answers.mayor === 'nobody') {
      return {
        ...nobody("The Mayor's death goes to someone who can't die."),
        decisions: [decision],
      };
    }
    const dying = state.players[answers.mayor!]!;
    return { decisions: [decision], ...dies(state, dying) };
  }

  return { decisions: [], ...dies(state, target) };
}

/** The target dies, plus what follows (Scarlet Woman, Ravenkeeper). */
function dies(state: GameState, player: PlayerState): Omit<KillResolution, 'decisions'> {
  const aftermath = deathAftermath(state, player.id);
  const lines: Line[] = [
    {
      tone: 'warning',
      text: `${playerLabel(state, player.id)}, the ${characterSummary(player)}, dies.`,
    },
    ...aftermath.lines,
  ];
  if (player.believedCharacterId === 'ravenkeeper') {
    lines.push({
      tone: 'info',
      text:
        player.characterId === 'ravenkeeper'
          ? 'They are the Ravenkeeper, so they wake tonight to choose a player.'
          : "They think they're the Ravenkeeper, so they still wake tonight to choose a player (any info is your call).",
    });
  }
  return {
    lines,
    events: [{ type: 'PlayerDied', playerId: player.id, cause: 'demon' }, ...aftermath.events],
  };
}

/** The Imp killed themself: an alive Minion becomes the Imp (rules §4.4). */
function starpass(state: GameState, demon: PlayerState, answers: Answers): KillResolution {
  const label = (id: PlayerId) => playerLabel(state, id);
  const demonCharacter = demon.characterId!;
  const demonName = getCharacter(demonCharacter).name;
  const died: GameEvent = { type: 'PlayerDied', playerId: demon.id, cause: 'demon' };
  const first: Line = { tone: 'warning', text: `${label(demon.id)} chose themself and dies.` };
  const becomes = (heir: PlayerState, cause: string): GameEvent => ({
    type: 'CharacterChanged',
    playerId: heir.id,
    characterId: demonCharacter,
    cause,
  });
  const told: Line = {
    tone: 'info',
    text: `The new ${demonName} is woken next and told. They don't kill tonight.`,
  };

  const heir = scarletWomanHeir(state, demon.id);
  if (heir) {
    return {
      decisions: [],
      lines: [
        first,
        {
          tone: 'warning',
          text: `${label(heir.id)}, the Scarlet Woman, must become the ${demonName}.`,
        },
        told,
      ],
      events: [died, becomes(heir, 'scarletwoman')],
    };
  }

  const minions = alivePlayers(state).filter(
    (p) => p.id !== demon.id && characterOf(p)?.team === 'minion',
  );
  if (minions.length === 0) {
    return {
      decisions: [],
      lines: [first, { tone: 'warning', text: `No Minion is alive to become the ${demonName}.` }],
      events: [died],
    };
  }
  if (minions.length === 1) {
    const only = minions[0]!;
    return {
      decisions: [],
      lines: [
        first,
        {
          tone: 'warning',
          text: `${label(only.id)}, the ${characterSummary(only)}, is the only Minion alive, so they become the ${demonName}.`,
        },
        told,
      ],
      events: [died, becomes(only, demonCharacter)],
    };
  }

  const decision: Decision = {
    id: 'starpass',
    pick: 'player',
    question: `Which Minion becomes the ${demonName}?`,
    options: minions.map((p) => ({ value: p.id, label: `${p.name} (${characterSummary(p)})` })),
  };
  if (!allAnswered([decision], answers))
    return { decisions: [decision], lines: [first], events: [] };
  const chosen = state.players[answers.starpass!]!;
  return {
    decisions: [decision],
    lines: [
      first,
      { tone: 'warning', text: `${label(chosen.id)} becomes the ${demonName}.` },
      told,
    ],
    events: [died, becomes(chosen, demonCharacter)],
  };
}
