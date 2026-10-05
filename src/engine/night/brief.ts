import { findCharacter, getCharacter } from '../../data/characters';
import { characterModule } from '../characters/registry';
import type { GameState, PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import { deathsDuring } from '../selectors/life';
import { playerLabel } from '../selectors/players';
import { abilityStatus, abilityWorks } from '../selectors/status';
import type { Highlight, NightContext, Notice } from './behaviour';
import { evilTeam, type NightStep } from './plan';

export function nightContext(
  state: GameState,
  night: number,
  actor: PlayerState,
  newId: () => string,
): NightContext {
  return {
    state,
    night,
    actor,
    sober: abilityWorks(state, actor.id),
    label: (id) => playerLabel(state, id),
    newId,
  };
}

/** Drunk/poisoned warnings for a player, shown before they're woken. */
export function statusNotices(state: GameState, player: PlayerState): Notice[] {
  const status = abilityStatus(state, player.id);
  const notices: Notice[] = [];
  if (status.drunk) {
    const believed = player.believedCharacterId && findCharacter(player.believedCharacterId);
    notices.push({
      tone: 'warning',
      text: `${player.name} is the DRUNK${believed ? ` (thinks they're the ${believed.name})` : ''}. Their ability doesn't work: any info is your call.`,
    });
  }
  if (status.poisonedBy) {
    const by = status.poisonedBy.sourcePlayerId;
    const source = getCharacter(status.poisonedBy.sourceCharacterId).name;
    notices.push({
      tone: 'warning',
      text: `${player.name} is POISONED (by ${by ? `${state.players[by]?.name}, the ` : 'the '}${source}). Their ability doesn't work: any info is your call.`,
    });
  }
  if (notices.length === 0)
    notices.push({ tone: 'ok', text: `${player.name} is sober and healthy.` });
  return notices;
}

/** Everything the Storyteller should know before running a step. */
export function stepNotices(
  state: GameState,
  step: NightStep,
  night: number,
  newId: () => string,
): Notice[] {
  const team = evilTeam(state);
  const label = (id: PlayerId) => playerLabel(state, id);
  switch (step.kind) {
    case 'dusk':
      // Drunk and poisoned players are flagged at their own step, not all at once here.
      return [{ tone: 'info', text: 'Everyone closes their eyes.' }];
    case 'minioninfo':
      return [
        {
          tone: 'info',
          text: `Wake the Minions: ${team.minions.map((p) => label(p.id)).join(', ')}.`,
        },
        { tone: 'info', text: 'Show them who the Demon is. Minions see each other.' },
      ];
    case 'demoninfo':
      return [
        { tone: 'info', text: `Wake the Demon: ${team.demon ? label(team.demon.id) : 'none'}.` },
      ];
    case 'travellerinfo':
      return [
        {
          tone: 'info',
          text: `Wake the evil Travellers: ${team.evilTravellers.map((p) => label(p.id)).join(', ')}. Show them who the Demon is.`,
        },
      ];
    case 'youare': {
      const actor = state.players[step.actorIds[0]!]!;
      const change = state.characterChanges.findLast((c) => c.playerId === actor.id);
      const name = getCharacter(step.characterId!).name;
      const how =
        change?.cause === 'scarletwoman'
          ? `the Scarlet Woman, became the ${name} when the Demon died`
          : `became the ${name}`;
      return [
        { tone: 'warning', text: `${label(actor.id)}, ${how}.` },
        { tone: 'info', text: `Wake them: show "You are", then the ${name} token.` },
      ];
    }
    case 'storyteller': {
      const def = getCharacter(step.characterId!);
      return [
        {
          tone: 'info',
          text: `${def.name} (${def.team === 'loric' ? 'Loric' : 'Fabled'}) has a step now. Its reminder is below.`,
        },
      ];
    }
    case 'dawn': {
      const deaths = deathsDuring(state, { kind: 'night', night });
      const notices: Notice[] = [
        deaths.length === 0
          ? { tone: 'ok', text: 'Nobody died tonight.' }
          : {
              tone: 'warning',
              text: `Announce: ${deaths.map((d) => state.players[d.playerId]?.name ?? 'Unnamed').join(' and ')} died tonight. (Don't say how.)`,
            },
      ];
      notices.push({ tone: 'info', text: `Night ${night} is over. Wake everyone.` });
      return notices;
    }
    case 'character': {
      const actor = state.players[step.actorIds[0]!]!;
      const ctx = nightContext(state, night, actor, newId);
      const behaviour = characterModule(step.characterId!).night;
      return [...statusNotices(state, actor), ...(behaviour?.notices?.(ctx) ?? [])];
    }
  }
}

/**
 * Players to point out on the grimoire before a step (the woken players are marked separately),
 * e.g. the Empath's neighbours, or the Demon and red herring for the Fortune Teller.
 */
export function stepHighlights(
  state: GameState,
  step: NightStep,
  night: number,
  newId: () => string,
): Highlight[] {
  const team = evilTeam(state);
  const demon = (p: PlayerState): Highlight => ({ playerId: p.id, tone: 'demon', label: 'Demon' });
  const minion = (p: PlayerState): Highlight => ({ playerId: p.id, tone: 'evil', label: 'Minion' });
  switch (step.kind) {
    case 'minioninfo':
    case 'travellerinfo':
      return team.demon ? [demon(team.demon)] : [];
    case 'demoninfo':
      return team.minions.map(minion);
    case 'character': {
      const behaviour = characterModule(step.characterId!).night;
      if (behaviour?.kind === 'oneOfTwo') {
        const info = state.startingInfo[behaviour.rules.holderId];
        return (info?.playerIds ?? []).map((id) => ({
          playerId: id,
          tone: 'info',
          label: 'Their info points here',
        }));
      }
      const actor = state.players[step.actorIds[0]!]!;
      return behaviour?.highlights?.(nightContext(state, night, actor, newId)) ?? [];
    }
    default:
      return [];
  }
}

/** The info shown to evil players on the first night. */
export interface EvilInfoCard {
  /** "This is the Demon" (Minion and Traveller info). */
  demon?: PlayerState;
  /** Minions shown (to the Demon, or to each other). */
  minions: PlayerState[];
  /** "These characters are not in play" (Demon info). */
  bluffs: CharacterId[];
}

export function evilInfoCard(state: GameState, step: NightStep): EvilInfoCard {
  const team = evilTeam(state);
  switch (step.kind) {
    case 'minioninfo':
      // Minions see each other; a lone Minion doesn't need to be shown themself.
      return {
        ...(team.demon && { demon: team.demon }),
        minions: team.minions.length > 1 ? team.minions : [],
        bluffs: [],
      };
    case 'demoninfo':
      return { minions: team.minions, bluffs: state.bluffs };
    case 'travellerinfo':
      return { ...(team.demon && { demon: team.demon }), minions: [], bluffs: [] };
    default:
      throw new Error(`${step.kind} has no evil info`);
  }
}

/** The official reminder text for a character step (used for characters without dedicated support). */
export function officialReminder(step: NightStep, night: number): string | undefined {
  const def = step.characterId ? findCharacter(step.characterId) : undefined;
  return night === 1 ? def?.firstNightReminder : def?.otherNightReminder;
}

/** Who's awake for a step, for display. */
export function stepActors(state: GameState, step: NightStep): PlayerState[] {
  return step.actorIds.map((id) => state.players[id]!).filter(Boolean);
}
