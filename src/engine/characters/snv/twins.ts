import type { GameState, PlayerState } from '../../model/state';
import type { NightBehaviour } from '../../night/behaviour';
import type { Decision } from '../../resolution/decisions';
import { twinPartner } from '../../selectors/twins';
import { hasAbility } from '../../selectors/status';
import { alignmentOf, playerLabel, seatedPlayers, stepIdOf } from '../../selectors/players';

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
      question: `${playerLabel(state, owner.id)} has the Evil Twin ability and is ${team}. Who is their ${team === 'good' ? 'evil' : 'good'} twin?`,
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
      events: [{ type: 'TwinChosen', ownerId: ctx.actor.id, playerId: id }],
    };
  },
};

/** Check again after each night action, including changes of team without changing token. */
export function twinMeeting(state: GameState, owner: PlayerState, night: number) {
  if (!hasAbility(state, owner.id)) return null;
  const partner = twinPartner(state, owner.id);
  const key = twinSuffix(state, owner, night);
  const count = state.completedSteps.filter(
    (s) =>
      s.night === night &&
      s.result.kind === 'choice' &&
      /^choose-twin-\d+(.*)$/.exec(s.stepId)?.[1] === key,
  ).length;
  if (!partner || alignmentOf(partner) === alignmentOf(owner)) {
    return chooseTwin(state, owner).length ? { choose: true, count, key } : null;
  }
  return count ? { choose: false, count, key } : null;
}

/** Match each visit to the right token, including an Apprentice or a second copy.
 * A transfer after the first meeting tonight needs another introduction. */
export function twinSuffix(state: GameState, owner: PlayerState, night: number) {
  const copy = stepIdOf(owner, 'eviltwin').slice('eviltwin'.length);
  if (copy || owner.newRole?.night !== night) return copy;
  const i = state.characterChanges.findLastIndex(
    (c) => c.playerId === owner.id && c.to === 'eviltwin',
  );
  const change = state.characterChanges[i];
  if (!change || change.phase.kind !== 'night' || change.phase.night !== night) return copy;
  const alreadyMet = state.completedSteps
    .slice(0, change.afterStep)
    .some(
      (s) =>
        s.night === night &&
        (s.stepId === 'eviltwin' ||
          s.stepId === 'tor-twin-1' ||
          s.stepId.startsWith('eviltwin-meeting-') ||
          s.stepId.startsWith('tor-twin-1-meeting-')),
    );
  return alreadyMet ? '@' + (i + 1) : copy;
}
