import { findCharacter } from '../../../data/characters';
import type { GameState, PlayerState } from '../../model/state';
import type { StepResult } from '../../model/events';
import type { NightStep } from '../../night/plan';
import { goonTrigger } from '../../night/choice';
import type { NightBehaviour, NightContext } from '../../night/behaviour';
import { applyEvent } from '../../reducer';
import { allAnswered, type Answers } from '../../resolution/decisions';
import { grandchildren, killPlayer } from '../../resolution/kill';
import { detectWin } from '../../resolution/wins';
import { aliveCount, alivePlayers } from '../../selectors/life';
import { hinduNumber } from './hindu';
import { lunaticDemon, characterOf, stepIdOf } from '../../selectors/players';
import { abilityStatus, abilityWorks } from '../../selectors/status';
import { hasStorytellerCharacter, startingEvilInfo } from '../../selectors/storyteller';
import { poCharged } from '../bmr/outsiders';

/** One obligation for the game. A death, a failed kill or an old generic skip proves nothing. */
export function toymakerPass(state: GameState) {
  return state.completedSteps.find(
    ({ result }) => (result.kind === 'declined' || result.kind === 'done') && result.toymaker,
  );
}

export function toymakerStatus(state: GameState) {
  const pass = toymakerPass(state);
  if (!pass) return 'The Demon still needs to skip an attack. A blocked attack doesn’t count.';
  return pass.result.kind === 'done'
    ? `The Toymaker kept the Demon asleep on night ${pass.night}. The requirement is met.`
    : `The Demon chose no attack on night ${pass.night}. The requirement is met.`;
}

export function toymakerIntro(state: GameState, night: number) {
  if (night !== 1) return toymakerStatus(state);
  return startingEvilInfo(state)
    ? 'Wake the Minions together to see the Demon and one another. Put them to sleep. At Demon info, show the Demon their Minions and three bluffs in private.'
    : 'Tor stops the introductions and bluffs. The Demon must still skip an attack.';
}

export interface ToymakerTurn {
  pretend: boolean;
  forced: boolean;
  mayPass: boolean;
}

/** Could attacks leave two non-Travellers? Check protection again after each possible
 * death (including the Grandmother). Never commit a hypothetical target or decision. */
function couldEnd(state: GameState, actor: PlayerState, attacks: number): boolean {
  if (!abilityWorks(state, actor.id)) return false;
  const alive = aliveCount(state, { travellers: false });
  if (alive <= 2) return true;
  if (attacks === 0 || alive > 2 + attacks + grandchildren(state).length) return false;
  const living = alivePlayers(state);
  // A successful starpass costs a life even when the other two players
  // are protected. A dead or protected Imp cannot pass the token.
  const canPass =
    actor.alive &&
    actor.characterId === 'imp' &&
    !hinduNumber(state) &&
    living.some((p) => characterOf(p)?.team === 'minion');
  // A Traveller can be attacked first, removing protection before a later hit.
  // Only ordinary lives count when checking the resulting position.
  for (const target of living) {
    if (
      (target.id === actor.id && !canPass) ||
      (!abilityStatus(state, actor.id).soberAndHealthy &&
        goonTrigger({ state, actor }, [target.id]))
    )
      continue;
    const hit = killPlayer(state, target.id, 'demon', {}, () => 'preview');
    if (!hit.died) continue;
    const after = hit.events.reduce(applyEvent, state);
    if (couldEnd(after, actor, attacks - 1)) return true;
  }
  return false;
}

/** Only real attack steps. The Lunatic gets the same controls but never settles the debt. */
export function withToymaker(state: GameState, step: NightStep, night: number): NightStep {
  if (step.kind !== 'character' || step.asleep || !hasStorytellerCharacter(state, 'toymaker'))
    return step;
  const actor = state.players[step.actorIds[0] ?? ''];
  const id = step.characterId;
  if (!actor || !id) return step;
  const pretend = id === 'lunatic' && (night > 1 || step.id.endsWith('-attack')) && !step.first;
  if (!pretend && findCharacter(id)?.team !== 'demon') return step;
  const demon = pretend ? lunaticDemon(actor) : id;
  const charged = demon === 'po' && poCharged(state, stepIdOf(actor, id), night);
  const attacks = charged ? 3 : demon === 'shabaloth' ? 2 : 1;
  const pass = toymakerPass(state);
  const forced = !pretend && !pass && couldEnd(state, actor, attacks);
  return {
    ...step,
    toymaker: { pretend, forced, mayPass: !charged && !forced },
    ...(forced && { asleep: true }),
  };
}

/** The Pukka's previous poison and Shabaloth's regurgitation can still resolve.
 * A forced pass never counts as waking or as a Po choosing to charge. */
export function noAttack(
  step: NightStep,
  ctx: NightContext,
  behaviour: NightBehaviour | undefined,
  answers: Answers,
) {
  const asleep = behaviour?.kind === 'choose' ? behaviour.asleep : undefined;
  const decisions = asleep?.decisions?.(ctx, answers) ?? [];
  const ready = allAnswered(decisions, answers);
  const outcome = ready && asleep ? asleep.resolve(ctx, answers) : null;
  const effects = outcome?.events ?? [];
  const real = step.toymaker && !step.toymaker.pretend;
  const result: StepResult = step.asleep
    ? { kind: 'done', ...(step.toymaker?.forced && { toymaker: true as const }) }
    : { kind: 'declined', ...(real && { toymaker: true as const }) };
  const win = ready ? detectWin(effects.reduce(applyEvent, ctx.state)) : null;
  return { decisions, ready, result, effects, win, summary: outcome?.summary };
}
