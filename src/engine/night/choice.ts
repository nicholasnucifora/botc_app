import { revolutionaryChange, registeredView } from '../characters/storyteller/revolutionary';
import { ivoryBlocks } from '../characters/storyteller/spiritOfIvory';
import type { GameEvent } from '../model/events';
import type { PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import type { Answers, Decision } from '../resolution/decisions';
import { asAnnounced, samePhase } from '../selectors/life';
import { alignmentOf, appearsAlive } from '../selectors/players';
import { abilityOf, abilityWorks } from '../selectors/status';
import type { ChoiceOutcome, NightBehaviour, NightContext } from './behaviour';

type ChooseBehaviour = Extract<NightBehaviour, { kind: 'choose' }>;

/**
 * The Goon (BMR rules §1.5): the first player tonight to choose them with their own ability is
 * drunk until dusk, and the Goon turns to their alignment. Null if this choice doesn't do that.
 */
export function goonTrigger(
  ctx: Pick<NightContext, 'state' | 'actor'>,
  choices: readonly PlayerId[],
): { goon: PlayerState; at: number } | null {
  const { state, actor } = ctx;
  // The Lunatic has no real ability to choose with.
  if (actor.characterId === 'lunatic') return null;
  const at = choices.findIndex((id) => state.players[id]?.characterId === 'goon');
  if (at < 0) return null;
  const goon = state.players[choices[at]!]!;
  if (goon.id === actor.id || !goon.alive || !abilityWorks(state, goon.id)) return null;
  const tonight = state.phase;
  const alreadyTonight = state.reminders.some(
    (r) =>
      r.sourceCharacterId === 'goon' &&
      r.sourcePlayerId === goon.id &&
      r.label === 'Drunk' &&
      samePhase(r.phase, tonight),
  );
  return alreadyTonight ? null : { goon, at };
}

/** The Goon's Courtier example also applies when choosing the icon.
 * Keep the original character choice for resolution and the review. */
function goonTargets(ctx: NightContext, choices: PlayerId[], picked: CharacterId | null) {
  if (picked !== 'goon' || abilityOf(ctx.state, ctx.actor) !== 'courtier') return choices;
  return ctx.state.seating.filter(
    (id) => ctx.state.players[id]?.characterId === 'goon' && ctx.state.players[id]?.alive,
  );
}

/**
 * The context the choice resolves with: if the Goon makes the chooser drunk, their ability
 * fails. For several attacks one after another (`sequential`), only those from the Goon on.
 */
function contextFor(
  ctx: NightContext,
  behaviour: ChooseBehaviour,
  choices: readonly PlayerId[],
): NightContext {
  const trigger = goonTrigger(ctx, choices);
  // The Assassin overcomes the Goon's own interference, never prior drunkenness.
  if (!trigger || ctx.trueInfo || abilityOf(ctx.state, ctx.actor) === 'assassin') return ctx;
  if (behaviour.sequential && trigger.at > 0) return { ...ctx, goonAt: trigger.at };
  return { ...ctx, sober: false };
}

function goonPair(ctx: NightContext, choices: PlayerId[], answers: Answers) {
  const goon = goonTrigger(ctx, choices)?.goon;
  const side = alignmentOf(ctx.actor);
  if (!goon || !side) return null;
  const became = ctx.state.characterChanges.findLast((c) => c.playerId === goon.id);
  if (became?.to === 'goon' && became.cause === 'pithag' && became.wasEvil && side === 'good')
    return null;
  return revolutionaryChange(ctx.state, goon, side, answers);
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
  const targets = goonTargets(ctx, choices, picked);
  const pair = goonPair(ctx, targets, answers);
  if (pair && !pair.decision.options.some((o) => o.value === answers.revolutionary))
    return [pair.decision];
  const context = pair && !pair.change ? ctx : contextFor(ctx, behaviour, targets);
  return [
    ...(pair ? [pair.decision] : []),
    ...(behaviour.decisions?.(context, choices, answers, picked) ?? []),
  ];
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
  const targets = goonTargets(ctx, choices, picked);
  const pair = goonPair(ctx, targets, answers);
  if (pair && !pair.change) {
    if (!pair.decision.options.some((o) => o.value === answers.revolutionary))
      return { summary: '', events: [] };
    const normal = behaviour.resolve(ctx, choices, answers, picked);
    return {
      ...normal,
      events: [...pair.events, ...normal.events],
      summary: pair.text + ' ' + normal.summary,
    };
  }
  const effective = contextFor(ctx, behaviour, targets);
  const check =
    ctx.revolutionary && behaviour.givesInfo && effective.sober
      ? { ...effective, state: registeredView(ctx.state, ctx.revolutionary) }
      : effective;
  const outcome = behaviour.resolve(check, choices, answers, picked);
  const trigger = goonTrigger(ctx, targets);
  if (!trigger) return outcome;
  const { goon } = trigger;
  const became = ctx.state.characterChanges.findLast((c) => c.playerId === goon.id);
  const chooserSide = alignmentOf(ctx.actor);
  const pitHagBlocked =
    became?.to === 'goon' && became.cause === 'pithag' && became.wasEvil && chooserSide === 'good';
  const ivoryBlocked = chooserSide === 'evil' && ivoryBlocks(ctx.state, goon);
  const side = pitHagBlocked || ivoryBlocked ? null : chooserSide;
  const events: GameEvent[] = [
    {
      type: 'ReminderAdded',
      reminderId: ctx.newId(),
      playerId: ctx.actor.id,
      label: 'Drunk',
      sourceCharacterId: 'goon',
      sourcePlayerId: goon.id,
      expires: 'dusk',
    },
    ...(side && side !== alignmentOf(goon)
      ? [{ type: 'AlignmentChanged' as const, playerId: goon.id, alignment: side, cause: 'goon' }]
      : []),
  ];
  if (ivoryBlocked)
    events.push({ type: 'TeamChangeBlocked', source: 'spiritofivory', playerIds: [goon.id] });
  if (pair) events.push(...pair.events);
  const turned = pair
    ? ' ' + pair.text
    : ivoryBlocked
      ? ` Spirit of Ivory · The evil team is full, so ${goon.name} stays good.`
      : pitHagBlocked
        ? ` The Pit-Hag made ${goon.name} an evil Goon, so this ability can't turn them good.`
        : side && side !== alignmentOf(goon)
          ? ` ${goon.name} turns ${side}. Wake them and show thumbs ${side === 'evil' ? 'down' : 'up'}.`
          : '';
  return {
    ...outcome,
    summary:
      abilityOf(ctx.state, ctx.actor) === 'assassin' && ctx.sober && !ctx.trueInfo
        ? `${ctx.label(goon.id)} is the Goon. The Goon cannot stop this Assassin attack.${turned} ${outcome.summary}`
        : ctx.trueInfo
          ? `${ctx.label(goon.id)} is the Goon, chosen first tonight. ${ctx.actor.name} stays sober.${turned} ${outcome.summary}`
          : `${ctx.label(goon.id)} is the Goon, chosen first tonight: ${ctx.actor.name} is drunk until dusk, so their ability fails${behaviour.sequential && trigger.at > 0 ? ' from the Goon on' : ''}.${turned} ${outcome.summary}`,
    events: [...events, ...outcome.events],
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
