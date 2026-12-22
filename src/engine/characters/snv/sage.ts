import { findCharacter } from '../../../data/characters';
import type { GameState, PlayerState } from '../../model/state';
import { inform } from '../../night/answers';
import { demonsInPlay } from '../../night/plan';
import { deathsDuring } from '../../selectors/life';
import { seatedPlayers } from '../../selectors/players';
import { registersAsTeam } from '../../selectors/registration';
import type { CharacterModule } from '../types';

/** Killed by a Demon's attack tonight (not executed, not a Pit-Hag's arbitrary death). */
function killedByDemon(state: GameState, player: PlayerState, night: number): boolean {
  return deathsDuring(state, { kind: 'night', night }).some(
    (d) => d.playerId === player.id && d.cause === 'demon',
  );
}

/** The Demon whose attack killed them: the one that chose them tonight, else the Demon. */
function killer(state: GameState, sageId: string, night: number): PlayerState | undefined {
  const step = state.completedSteps.find(
    (s) =>
      s.night === night &&
      findCharacter(s.stepId)?.team === 'demon' &&
      s.result.kind === 'choice' &&
      s.result.playerIds.includes(sageId),
  );
  return (
    (step && seatedPlayers(state).find((p) => p.characterId === step.stepId)) ??
    demonsInPlay(state)[0]
  );
}

/** "If the Demon kills you, you learn that it is 1 of 2 players." */
export const sage: CharacterModule = {
  id: 'sage',
  wakes: ({ state, player, night }) => !player.alive && killedByDemon(state, player, night),
  night: {
    kind: 'players',
    prompt: 'The Demon who killed you is one of these players',
    count: 2,
    notices: (ctx) => {
      const demon = killer(ctx.state, ctx.actor.id, ctx.night);
      return [
        { tone: 'info', text: `${ctx.actor.name} was killed by the Demon tonight, so they wake.` },
        ...(demon
          ? [{ tone: 'info' as const, text: `The Demon who killed them: ${ctx.label(demon.id)}.` }]
          : []),
      ];
    },
    highlights: (ctx) => {
      const demon = killer(ctx.state, ctx.actor.id, ctx.night);
      return demon ? [{ playerId: demon.id, tone: 'demon', label: 'Killed them' }] : [];
    },
    answer(ctx) {
      const demon = killer(ctx.state, ctx.actor.id, ctx.night);
      if (!demon) return { truth: null, options: [] };
      // Showing the real killer would always be true, even with a Recluse.
      if (ctx.falseInfo || ctx.fibbin || ctx.knavesLie)
        return inform(ctx, { truth: demon.id, options: [] }, () => []);
      const options = seatedPlayers(ctx.state)
        .filter((p) => registersAsTeam(p, 'demon', ctx.state) === 'maybe')
        .map((p) => ({ value: p.id, reason: 'if you let the Recluse register as the Demon' }));
      return inform(ctx, { truth: demon.id, options }, () => []);
    },
  },
};
