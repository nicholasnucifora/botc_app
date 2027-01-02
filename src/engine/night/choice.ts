import { registeredView } from '../characters/storyteller/revolutionary';
import { courtierTarget } from '../characters/bmr/courtier';
import { goonEffects } from './goon';
import { applyEvent } from '../reducer';
export { goonTrigger } from './goon';
import type { CharacterId, PlayerId } from '../model/types';
import { allAnswered, type Answers, type Decision } from '../resolution/decisions';
import { hasLeft } from '../day/nominations';
import { asAnnounced, asSeenBy, samePhase } from '../selectors/life';
import { appearsAlive } from '../selectors/players';
import { abilityWorks } from '../selectors/status';
import {
  chooseCount,
  chooseOptional,
  type ChoiceOutcome,
  type NightBehaviour,
  type NightContext,
} from './behaviour';

type ChooseBehaviour = Extract<NightBehaviour, { kind: 'choose' }>;

/** The Courtier points to a token. If there are several copies we need the
 * Storyteller's choice before we can tell which Goon, if any, reacts. */
function beforeChoice(
  ctx: NightContext,
  behaviour: ChooseBehaviour,
  choices: PlayerId[],
  answers: Answers,
  picked: CharacterId | null,
) {
  const decisions: Decision[] = [];
  const selecting = behaviour.character?.targets;
  // A new Philosopher choice does not inherit the failure of an earlier one.
  if (selecting === 'philosopher') ctx = { ...ctx, sober: abilityWorks(ctx.state, ctx.actor.id) };
  // Demon attacks check each Goon at the moment of that hit.
  let targets = behaviour.attackOrder === 'real' ? [] : choices;
  if (picked && selecting === 'courtier' && (ctx.sober || picked === 'goon')) {
    const { holder, decision } = courtierTarget(ctx.state, picked, answers);
    if (decision) decisions.push(decision);
    if (picked === 'goon' && holder) targets = [holder.id];
  }
  if (picked === 'goon' && selecting === 'philosopher') {
    targets = ctx.state.seating.filter((id) => ctx.state.players[id]?.characterId === 'goon');
  }
  const reaction = goonEffects(ctx, targets, answers);
  decisions.push(...reaction.decisions);
  return { decisions, context: reaction.blocked ? { ...ctx, sober: false } : ctx, reaction };
}

/** The Storyteller's questions for a choice (Goon included). */
export function choiceDecisions(
  ctx: NightContext,
  behaviour: ChooseBehaviour,
  choices: PlayerId[],
  answers: Answers,
  picked: CharacterId | null,
): Decision[] {
  // Ask before checking the role or health so a re-pick cannot confirm a secret.
  if (behaviour.crossesTravellerBoundary?.(ctx, choices) && answers.travellerChange !== 'allow') {
    return [
      {
        id: 'travellerChange',
        reselect: 'usual',
        question:
          'Travellers normally stay Travellers. Only allow this choice if your group agreed to experiment and everyone involved can stay.',
        options: [{ value: 'allow', label: 'Allow this experimental choice' }],
      },
    ];
  }
  const { decisions, context } = beforeChoice(ctx, behaviour, choices, answers, picked);
  if (allAnswered(decisions, answers))
    decisions.push(...(behaviour.decisions?.(context, choices, answers, picked) ?? []));
  return decisions;
}

/** What a player's choice does, including the Goon's effect on the chooser. */
export function resolveChoice(
  ctx: NightContext,
  behaviour: ChooseBehaviour,
  choices: PlayerId[],
  answers: Answers,
  picked: CharacterId | null,
): ChoiceOutcome {
  if (behaviour.crossesTravellerBoundary?.(ctx, choices) && answers.travellerChange !== 'allow')
    return { summary: 'Ask for a new choice.', events: [] };
  const {
    context: effective,
    decisions,
    reaction,
  } = beforeChoice(ctx, behaviour, choices, answers, picked);
  if (!allAnswered(decisions, answers)) return { summary: '', events: [] };
  const check =
    ctx.revolutionary && behaviour.givesInfo && effective.sober
      ? { ...effective, state: registeredView(ctx.state, ctx.revolutionary) }
      : effective;
  // A Goon can wake as a result of this very choice. Include the change
  // in information (even a drunk player's reference) before it is committed.
  const outcome = behaviour.resolve(
    behaviour.givesInfo && reaction.events.length
      ? { ...check, state: reaction.events.reduce(applyEvent, check.state) }
      : check,
    choices,
    answers,
    picked,
  );
  if (!reaction.events.length) return outcome;
  return {
    ...outcome,
    summary: [...reaction.lines.map((l) => l.text), outcome.summary].join(' '),
    events: [...reaction.events, ...outcome.events],
  };
}

/**
 * Chosen players the rules don't allow after all, because of something earlier tonight that
 * the chooser couldn't know about: they died (the Chambermaid's "alive players") or came back
 * to life (the Professor's "dead player"). The Storyteller asks them to choose again.
 */
export function changedTonight(
  ctx: NightContext,
  behaviour: ChooseBehaviour,
  choices: readonly PlayerId[],
): PlayerId[] {
  const { canChoose } = behaviour;
  if (!canChoose) return [];
  const now = { ...ctx, state: asAnnounced(ctx.state) };
  return choices.filter((id) => ctx.state.players[id] && !canChoose(now, id));
}

/** For the Storyteller: what happened to them tonight, and what choosing again tells the player. */
export function changedTonightNote(ctx: NightContext, playerIds: readonly PlayerId[]): string {
  const { state, actor } = ctx;
  if (playerIds.length === 1 && hasLeft(state, playerIds[0]!)) {
    return `${ctx.label(playerIds[0]!)} left the game. Ask ${actor.name} to choose again.`;
  }
  const leftTonight = (id: PlayerId) =>
    state.deaths.some(
      (d) => d.playerId === id && d.cause === 'left' && samePhase(d.phase, state.phase),
    );
  const groups = [
    {
      ids: playerIds.filter((id) => appearsAlive(state.players[id]!)),
      happened: 'came back to life',
      now: ['is alive', 'are alive'],
    },
    {
      ids: playerIds.filter((id) => !appearsAlive(state.players[id]!) && leftTonight(id)),
      happened: 'left the game',
      now: ['has left', 'have left'],
    },
    {
      ids: playerIds.filter((id) => !appearsAlive(state.players[id]!) && !leftTonight(id)),
      happened: 'died',
      now: ['is dead', 'are dead'],
    },
  ].filter((g) => g.ids.length > 0);
  const names = (ids: readonly PlayerId[]) =>
    ids.map((id) => state.players[id]!.name).join(' and ');
  const happened = groups
    .map((g) => `${names(g.ids)} ${g.happened} earlier tonight`)
    .join(', and ');
  const learn = groups
    .map((g) => `${names(g.ids)} ${g.now[g.ids.length > 1 ? 1 : 0]}`)
    .join(' and ');
  return `${happened}, so ${actor.name} can't choose them. Ask ${actor.name} to choose again: this tells them ${learn}.`;
}

/** Player-side availability must be based only on publicly known life tokens and
 * explicit corrections, even when an eligible player returned earlier tonight. */
export function nightPicker(
  ctx: NightContext,
  behaviour: ChooseBehaviour,
  toldAbout: readonly PlayerId[],
) {
  const seen = asSeenBy(ctx.state, ctx.actor.id, toldAbout);
  const { canChoose, checkPrivately, allowSelf } = behaviour;
  const allowed = (id: PlayerId) =>
    (allowSelf || ctx.actor.id !== id) &&
    !hasLeft(ctx.state, id) &&
    (!!checkPrivately || (canChoose?.({ ...ctx, state: seen }, id) ?? true));
  const required = chooseOptional(behaviour, ctx) ? 0 : chooseCount(behaviour, ctx);
  // Private only. If the circle has too few options, the Storyteller can
  // point out one eligible return and recheck before sharing anything else.
  const returns: PlayerId[] = [];
  if (
    canChoose &&
    !checkPrivately &&
    required > 0 &&
    seen.seating.filter(allowed).length < required
  ) {
    const now = { ...ctx, state: asAnnounced(ctx.state) };
    for (const id of ctx.state.seating) {
      if (
        !hasLeft(ctx.state, id) &&
        !appearsAlive(seen.players[id]!) &&
        appearsAlive(now.state.players[id]!) &&
        canChoose(now, id)
      )
        returns.push(id);
    }
  }
  return { seen, allowed, returns };
}
