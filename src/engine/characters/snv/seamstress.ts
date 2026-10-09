import type { GameEvent } from '../../model/events';
import { inform, yesNoSuggestions } from '../../night/answers';
import type { AnswerOption } from '../../night/behaviour';
import { alignmentScenarios } from '../../night/scenarios';
import { hasAbility, abilityUsed } from '../../selectors/status';
import { alignmentOf } from '../../selectors/players';
import type { CharacterModule } from '../types';

/**
 * "Once per game, at night, choose 2 players (not yourself): you learn if they are the same
 * alignment." They may wait: each night they can choose not to use it.
 */
export const seamstress: CharacterModule = {
  id: 'seamstress',
  wakes: ({ state, player }) =>
    hasAbility(state, player.id) && !abilityUsed(state, player.id, 'seamstress'),
  night: {
    kind: 'choose',
    prompt: 'You may choose 2 players (not yourself): you learn if they are the same alignment.',
    count: 2,
    allowSelf: false,
    givesInfo: true,
    optional: true,
    yesNoMeaning: ['They are the same alignment.', 'They are different alignments.'],
    resolve(ctx, choices) {
      const [a, b] = choices.map((id) => ctx.state.players[id]!);
      const used: GameEvent = {
        type: 'ReminderAdded',
        reminderId: ctx.newId(),
        playerId: ctx.actor.id,
        label: 'No Ability',
        sourceCharacterId: 'seamstress',
        // Used up whatever happens, even if drunk or poisoned.
        sourcePlayerId: null,
        expires: 'never',
      };
      const scenarios = alignmentScenarios(ctx.state, [a!, b!], ctx.label);
      const same = (evil: ReadonlySet<string>) => evil.has(a!.id) === evil.has(b!.id);
      const truth = alignmentOf(a!) === alignmentOf(b!);
      const options: AnswerOption<boolean>[] = [];
      const other = scenarios.find((s) => same(s.evil) !== truth);
      if (other) options.push({ value: !truth, reason: `If ${other.notes.join(' and ')}` });
      return {
        summary: `${ctx.actor.name} chose ${ctx.label(a!.id)} (${alignmentOf(a!)}) and ${ctx.label(b!.id)} (${alignmentOf(b!)}). Their ability is now used up.`,
        events: [used],
        yesNo: inform(ctx, { truth, options }, yesNoSuggestions),
      };
    },
  },
};
