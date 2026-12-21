import { getCharacter } from '../../../data/characters';
import { inform, yesNoSuggestions } from '../../night/answers';
import type { AnswerOption } from '../../night/behaviour';
import { alignmentOf, characterOf, seatedPlayers } from '../../selectors/players';
import { registersAs } from '../../selectors/registration';
import type { SetupIssue } from '../../setup/issues';
import type { CharacterModule } from '../types';

/**
 * "Each night, choose 2 players: you learn if either is a Demon. There is a good player that
 * registers as a Demon to you." The red herring is any good player (even the Fortune Teller
 * themself), chosen at setup and fixed for the game.
 */
export const fortuneteller: CharacterModule = {
  id: 'fortuneteller',

  validateSetup(ctx) {
    const issues: SetupIssue[] = [];
    const redHerringId = ctx.state.redHerringId;
    const realFortuneTeller = ctx.withCharacter('fortuneteller').length > 0;

    if (redHerringId === null) {
      // A Drunk who only thinks they're the Fortune Teller has no ability, so it's optional.
      if (realFortuneTeller) {
        issues.push({
          severity: 'error',
          section: 'bag',
          topic: 'fortuneteller',
          message: 'Choose the Fortune Teller’s red herring (any good player).',
        });
      }
      return issues;
    }

    const redHerring = ctx.state.players[redHerringId];
    if (redHerring && alignmentOf(redHerring) === 'evil') {
      issues.push({
        severity: 'error',
        section: 'bag',
        topic: 'fortuneteller',
        message: `The red herring must be a good player, but ${ctx.label(redHerringId)} is evil.`,
        playerIds: [redHerringId],
      });
    }
    return issues;
  },

  night: {
    kind: 'choose',
    prompt: 'Choose 2 players. You will learn if either is a Demon.',
    count: 2,
    allowSelf: true,
    givesInfo: true,

    notices(ctx) {
      const { state } = ctx;
      const players = seatedPlayers(state);
      // Dead Demons still count (e.g. the old Imp after a starpass).
      const demons = players.filter((p) => characterOf(p)?.team === 'demon');
      const notices = [];
      // Who the answer is "yes" for, together.
      const yes = [
        !ctx.trueInfo && state.redHerringId && `Red herring: ${ctx.label(state.redHerringId)}`,
        ...demons.map(
          (demon) => `Demon: ${ctx.label(demon.id)}${demon.alive ? '' : ' (dead, still counts)'}`,
        ),
      ].filter(Boolean);
      if (yes.length > 0) notices.push({ tone: 'info' as const, text: `${yes.join(', ')}.` });
      if (ctx.trueInfo) return notices;
      for (const p of players) {
        if (registersAs(p, demons[0]?.characterId ?? 'imp', state) === 'maybe') {
          notices.push({
            tone: 'warning' as const,
            text: `Your call: ${ctx.labelWithRole(p.id)} might register as the Demon.`,
          });
        }
      }
      return notices;
    },

    highlights(ctx) {
      const { state } = ctx;
      const players = seatedPlayers(state);
      const demons = players.filter((p) => characterOf(p)?.team === 'demon');
      return [
        ...demons.map((p) => ({ playerId: p.id, tone: 'demon' as const, label: 'Demon' })),
        ...(!ctx.trueInfo && state.redHerringId
          ? [{ playerId: state.redHerringId, tone: 'redherring' as const, label: 'Red herring' }]
          : []),
        ...players
          .filter(
            (p) =>
              !ctx.trueInfo && registersAs(p, demons[0]?.characterId ?? 'imp', state) === 'maybe',
          )
          .map((p) => ({
            playerId: p.id,
            tone: 'info' as const,
            label: 'Might register as the Demon',
          })),
      ];
    },

    resolve(ctx, choices) {
      const { state } = ctx;
      const chosen = choices.map((id) => state.players[id]!);
      const names = choices.map(ctx.label).join(' and ');

      const demon = chosen.find((p) => characterOf(p)?.team === 'demon');
      const redHerring = !ctx.trueInfo && chosen.find((p) => p.id === state.redHerringId);
      const truth = Boolean(demon || redHerring);
      const options: AnswerOption<boolean>[] = [];
      if (!truth) {
        const recluse = chosen.find(
          (p) => p.characterId && registersAs(p, 'imp', state) === 'maybe',
        );
        if (recluse) {
          options.push({
            value: true,
            reason: `If ${ctx.label(recluse.id)} (${getCharacter(recluse.characterId!).name}) registers as the Demon`,
          });
        }
      }
      const why = demon
        ? ctx.revolutionary?.playerId === demon.id
          ? `${ctx.label(demon.id)} registers as the Demon for this check`
          : `${ctx.label(demon.id)} is the Demon`
        : redHerring
          ? `${ctx.label(redHerring.id)} is the red herring`
          : ctx.trueInfo
            ? 'neither is a Demon (Barista)'
            : 'neither is the Demon or the red herring';
      return {
        summary: `${ctx.actor.name} chose ${names}: ${why}.`,
        events: [],
        yesNo: inform(ctx, { truth, options }, yesNoSuggestions),
      };
    },
  },
};
