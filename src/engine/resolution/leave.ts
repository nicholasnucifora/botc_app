import { changeInstructions } from '../selectors/storyteller';
import { getCharacter } from '../../data/characters';
import type { GameEvent } from '../model/events';
import type { GameState } from '../model/state';
import type { PlayerId } from '../model/types';
import { applyEvent } from '../reducer';
import { alivePlayers } from '../selectors/life';
import {
  isTraveller,
  characterOf,
  characterSummary,
  playerLabel,
  seatedPlayers,
} from '../selectors/players';
import { deathAftermath, isDemon, scarletWomanHeir } from './death';
import { allAnswered, type Answers, type Decision, type Proposal } from './decisions';
import { detectWin } from './wins';

/**
 * A player has to leave the game early (day or night): they're dead from now on, so they don't
 * count as alive and don't vote. It isn't an ability, so nothing protects them. If they were
 * the Demon and nobody takes over by the rules, ★ you may make a Minion the Demon so the game
 * can go on.
 */
export function proposeLeave(
  state: GameState,
  playerId: PlayerId,
  answers: Answers,
  newId: () => string,
): Proposal {
  const player = state.players[playerId];
  const label = playerLabel(state, playerId);
  if (player && isTraveller(player) && state.seating.includes(playerId)) {
    const events: GameEvent[] = [{ type: 'TravellerLeft', playerId }];
    return {
      events,
      decisions: [],
      lines: [
        {
          tone: 'info',
          text: `Remove ${label} from the circle. They leave without a death or a vote.`,
        },
      ],
      win: detectWin(events.reduce(applyEvent, state)),
    };
  }
  if (!player?.alive) {
    return {
      decisions: [],
      events: [],
      lines: [],
      win: null,
      blocked: `${label} is already dead.`,
    };
  }
  const aftermath = deathAftermath(state, playerId, answers, newId, true);
  const events: GameEvent[] = [
    { type: 'PlayerDied', playerId, cause: 'left' },
    ...aftermath.events,
  ];
  const lines = [
    {
      tone: 'info' as const,
      text: `${label}, the ${characterSummary(player)}, leaves: they're dead from now on (no vote, not counted as alive). Announce it however suits the game.`,
    },
    ...aftermath.lines,
  ];
  const decisions: Decision[] = [...aftermath.decisions];

  // The Demon leaving would hand good the win: a Minion may take over instead (your call).
  const otherDemon = seatedPlayers(state).some((p) => p.id !== playerId && p.alive && isDemon(p));
  if (isDemon(player) && !otherDemon && !scarletWomanHeir(state, playerId)) {
    const minions = alivePlayers(state).filter((p) => characterOf(p)?.team === 'minion');
    const demon = getCharacter(player.characterId!).name;
    if (minions.length > 0) {
      const takeOver: Decision = {
        id: 'newDemon',
        pick: 'player',
        question: `${player.name} was the Demon. Does a Minion become the ${demon} so the game goes on? (Your call.)`,
        options: [
          ...minions.map((p) => ({
            value: p.id,
            label: `${p.name} (${characterSummary(p)}) becomes the ${demon}`,
          })),
          { value: 'none', label: 'Nobody: good wins' },
        ],
      };
      decisions.push(takeOver);
      const heir = answers.newDemon;
      if (allAnswered([takeOver], answers) && heir && heir !== 'none') {
        events.push({
          type: 'CharacterChanged',
          playerId: heir,
          characterId: player.characterId!,
          cause: player.characterId!,
        });
        lines.push({
          tone: 'warning',
          text: `${playerLabel(state, heir)} becomes the ${demon}. ${changeInstructions(state, "They're told tonight.")}`,
        });
      }
    }
  }
  const next = events.reduce(applyEvent, state);
  return { decisions, events, lines, win: detectWin(next) };
}
