import { revolutionaryChange } from '../storyteller/revolutionary';
import type { NightContext } from '../../night/behaviour';
import type { Answers } from '../../resolution/decisions';
import { getCharacter } from '../../../data/characters';
import type { GameEvent } from '../../model/events';
import { noEffect } from '../../night/effects';
import { demonsInPlay } from '../../night/plan';
import { isDemon } from '../../resolution/death';
import { alignmentOf } from '../../selectors/players';
import type { CharacterModule } from '../types';

function changingPair(ctx: NightContext, id: string, answers: Answers) {
  const target = ctx.state.players[id],
    actor = ctx.actor;
  if (!target || !isDemon(target) || !ctx.sober || target === actor) return null;
  return (
    revolutionaryChange(ctx.state, actor, alignmentOf(target) ?? 'evil', answers, target) ??
    revolutionaryChange(ctx.state, target, alignmentOf(actor) ?? 'good', answers, actor)
  );
}

/**
 * "Each night, choose an alive player: a chosen Demon swaps characters & alignments with you &
 * is then poisoned." The poison lasts the rest of the game (S&V rules §1.3).
 */
export const snakecharmer: CharacterModule = {
  id: 'snakecharmer',
  night: {
    kind: 'choose',
    prompt: 'Choose an alive player.',
    count: 1,
    allowSelf: true,
    canChoose: (ctx, id) => ctx.state.players[id]!.alive,
    chooseHint: 'Only living players.',
    notices(ctx) {
      const demons = demonsInPlay(ctx.state).filter((p) => p.alive);
      return demons.map((d) => ({
        tone: 'info' as const,
        text: `If they choose ${ctx.label(d.id)}, the ${getCharacter(d.characterId!).name}, they swap characters and alignments, and the new Snake Charmer is poisoned for the rest of the game.`,
      }));
    },
    highlights: (ctx) =>
      demonsInPlay(ctx.state)
        .filter((p) => p.alive)
        .map((p) => ({ playerId: p.id, tone: 'demon' as const, label: 'Demon' })),
    decisions(ctx, [id], answers) {
      const pair = changingPair(ctx, id!, answers);
      return pair ? [pair.decision] : [];
    },
    resolve(ctx, [targetId], answers) {
      const pair = changingPair(ctx, targetId!, answers);
      if (pair && !pair.change) return { summary: pair.text, events: pair.events };
      const target = ctx.state.players[targetId!]!;
      const { actor } = ctx;
      if (!isDemon(target) || target.id === actor.id) {
        return {
          summary: `${ctx.label(target.id)} isn't the Demon: nothing happens.`,
          events: [],
        };
      }
      if (!ctx.sober) return { summary: noEffect(ctx), events: [] };
      const demonName = getCharacter(target.characterId!).name;
      // A Philosopher or Apprentice with the Snake Charmer's ability: the Demon becomes them,
      // with the ability.
      const gainedBy = actor.gainedAbility ? (actor.gainedBy ?? actor.characterId!) : null;
      const becomes = gainedBy
        ? `the good ${getCharacter(actor.characterId!).name} with the Snake Charmer's ability`
        : 'the good Snake Charmer';
      const events: GameEvent[] = [
        ...(pair?.events ?? []),
        {
          type: 'CharacterChanged',
          playerId: actor.id,
          characterId: target.characterId!,
          cause: 'snakecharmer',
          alignment: alignmentOf(target) ?? 'evil',
        },
        {
          type: 'CharacterChanged',
          playerId: target.id,
          characterId: actor.characterId!,
          cause: 'snakecharmer',
          alignment: alignmentOf(actor) ?? 'good',
        },
        ...(gainedBy
          ? [
              {
                type: 'AbilityGained' as const,
                playerId: target.id,
                characterId: 'snakecharmer',
                cause: gainedBy,
              },
            ]
          : []),
        {
          type: 'ReminderAdded',
          reminderId: ctx.newId(),
          playerId: target.id,
          label: 'Poisoned',
          sourceCharacterId: 'snakecharmer',
          // No source player: it lasts the rest of the game.
          sourcePlayerId: null,
          expires: 'never',
        },
      ];
      return {
        summary: pair
          ? `${pair.text} ${actor.name} becomes the ${demonName}. ${target.name} takes the Snake Charmer’s role and is poisoned. Tell both players.`
          : `${ctx.label(target.id)} is the ${demonName}! They swap: ${actor.name} becomes the evil ${demonName}, and ${target.name} becomes ${becomes}, poisoned for the rest of the game. Both are told next.`,
        events,
      };
    },
  },
};
