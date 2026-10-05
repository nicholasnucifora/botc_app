import { getCharacter } from '../../../data/characters';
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
          section: 'prep',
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
        section: 'prep',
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

    notices(ctx) {
      const { state } = ctx;
      const players = seatedPlayers(state);
      // Dead Demons still count (e.g. the old Imp after a starpass).
      const demons = players.filter((p) => characterOf(p)?.team === 'demon');
      const notices = [];
      if (state.redHerringId) {
        notices.push({
          tone: 'info' as const,
          text: `Red herring: ${ctx.label(state.redHerringId)}.`,
        });
      }
      for (const demon of demons) {
        notices.push({
          tone: 'info' as const,
          text: `Demon: ${ctx.label(demon.id)}${demon.alive ? '' : ' (dead, still counts)'}.`,
        });
      }
      for (const p of players) {
        if (registersAs(p, demons[0]?.characterId ?? 'imp', state) === 'maybe') {
          notices.push({
            tone: 'info' as const,
            text: `${ctx.label(p.id)} is the ${getCharacter(p.characterId!).name} and might register as the Demon (your call).`,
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
        ...(state.redHerringId
          ? [{ playerId: state.redHerringId, tone: 'redherring' as const, label: 'Red herring' }]
          : []),
        ...players
          .filter((p) => registersAs(p, demons[0]?.characterId ?? 'imp', state) === 'maybe')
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
      if (!ctx.sober) {
        return {
          summary: `${ctx.actor.name} chose ${names}.`,
          events: [],
          yesNo: { truth: null, options: [] },
        };
      }

      const demon = chosen.find((p) => characterOf(p)?.team === 'demon');
      const redHerring = chosen.find((p) => p.id === state.redHerringId);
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
        ? `${ctx.label(demon.id)} is the Demon`
        : redHerring
          ? `${ctx.label(redHerring.id)} is the red herring`
          : 'neither is the Demon or the red herring';
      return {
        summary: `${ctx.actor.name} chose ${names}: ${why}.`,
        events: [],
        yesNo: { truth, options },
      };
    },
  },
};
