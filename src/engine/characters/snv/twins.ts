import type { GameState, PlayerState } from '../../model/state';
import type { NightBehaviour } from '../../night/behaviour';
import type { Decision } from '../../resolution/decisions';
import { alignmentOf, playerLabel, seatedPlayers } from '../../selectors/players';

/** The token can end up on either team. The Storyteller chooses from the other team. */
export function chooseTwin(state: GameState, owner: PlayerState): Decision[] {
  const team = alignmentOf(owner);
  if (!team) return [];
  const options = seatedPlayers(state)
    .filter((p) => alignmentOf(p) === (team === 'good' ? 'evil' : 'good'))
    .map((p) => ({ value: p.id, label: playerLabel(state, p.id) }));
  if (!options.length) return [];
  return [
    {
      id: 'twin',
      pick: 'player',
      question: `${playerLabel(state, owner.id)} has the Evil Twin token and is ${team}. Who is their ${team === 'good' ? 'evil' : 'good'} twin?`,
      options,
    },
  ];
}

export const replaceTwin: NightBehaviour = {
  kind: 'decide',
  decisions: (ctx) => chooseTwin(ctx.state, ctx.actor),
  resolve(ctx, answers) {
    const id = answers.twin;
    if (!id) return { summary: '', events: [] };
    return {
      summary: `${playerLabel(ctx.state, id)} becomes the opposing twin. Introduce the pair privately.`,
      events: [{ type: 'TwinChosen', playerId: id }],
    };
  },
};

/** Check again after each night action, including changes of team without changing token. */
export function twinMeeting(state: GameState, owner: PlayerState, night: number) {
  if (!owner.alive) return null;
  const partner = state.goodTwinId ? state.players[state.goodTwinId] : null;
  const count = state.completedSteps.filter(
    (s) => s.night === night && s.stepId.startsWith('choose-twin-') && s.result.kind === 'choice',
  ).length;
  if (!partner || alignmentOf(partner) === alignmentOf(owner)) {
    return chooseTwin(state, owner).length ? { choose: true, count } : null;
  }
  return count ? { choose: false, count } : null;
}
