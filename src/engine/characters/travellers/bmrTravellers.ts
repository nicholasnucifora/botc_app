import { getCharacter } from '../../../data/characters';
import { getScript } from '../../../data/scripts';
import type { GameEvent } from '../../model/events';
import type { CharacterId } from '../../model/types';
import type { Decision } from '../../resolution/decisions';
import { alignmentOf, seatedPlayers } from '../../selectors/players';
import { hasAbility } from '../../selectors/status';
import type { DayStage } from '../../day/notices';
import type { CharacterModule } from '../types';
import { note, who } from '../../day/note';
import { masterNightOrder } from '../../night/nightOrder';

/** Abilities that do nothing for a Traveller: they're never nominated, and setup's over. */
const NO_USE: Partial<Record<CharacterId, string>> = {
  virgin: "The Virgin's ability does nothing for them: Travellers are never nominated.",
  baron: "The Baron's ability does nothing for them: it only changes the setup.",
};

/**
 * "On your 1st night, you gain a Townsfolk ability (if good), or a Minion ability (if evil)."
 * ★ You choose which (from the script, as tokens). They're shown it at their own step, the
 * first time they wake, and use it from then on: tonight too, if it acts tonight. Their first
 * night is whenever they arrive, so one who joins later wakes straight after dusk.
 */
export const apprentice: CharacterModule = {
  id: 'apprentice',
  wakesOnArrival: true,
  wakes: ({ state, player }) => hasAbility(state, player.id) && !player.gainedAbility,
  night: {
    kind: 'gain',
    notices(ctx) {
      const evil = alignmentOf(ctx.actor) === 'evil';
      const notices = [
        {
          tone: 'info' as const,
          text: `${ctx.actor.name} is ${alignmentOf(ctx.actor) ?? 'on no side yet'}, so they gain a ${evil ? 'Minion' : 'Townsfolk'}'s ability: you choose which. One that's not in play is usually best.`,
        },
      ];
      if (evil && ctx.state.goodTwinId !== null) {
        notices.push({
          tone: 'info',
          text: "Not the Evil Twin: there's already a pair of Twins.",
        });
      }
      return notices;
    },
    choices(ctx) {
      const team = alignmentOf(ctx.actor) === 'evil' ? 'minion' : 'townsfolk';
      const others = seatedPlayers(ctx.state).filter((p) => p.id !== ctx.actor.id);
      return getScript(ctx.state.scriptId)
        .characterIds.filter((id) => getCharacter(id).team === team)
        .map((id) => {
          const note = others.some((p) => p.characterId === id || p.gainedAbility === id)
            ? 'In play'
            : others.some((p) => p.believedCharacterId === id)
              ? 'Drunk thinks'
              : ctx.state.bluffs.includes(id)
                ? 'Bluff'
                : NO_USE[id]
                  ? 'Does nothing'
                  : undefined;
          return {
            characterId: id,
            ...(note && { note }),
            ...(id === 'eviltwin' && ctx.state.goodTwinId !== null && { disabled: true }),
          };
        });
    },
    questions(ctx, characterId) {
      const decisions: Decision[] = [];
      const good = seatedPlayers(ctx.state).filter((p) => alignmentOf(p) === 'good');
      if (characterId === 'fortuneteller' && ctx.state.redHerringId === null) {
        decisions.push({
          id: 'redherring',
          question: 'Who is their red herring? (a good player, even themselves)',
          pick: 'player',
          options: good.map((p) => ({ value: p.id, label: p.name })),
        });
      }
      if (characterId === 'eviltwin') {
        decisions.push({
          id: 'twin',
          question: 'Who is their twin? (a good player)',
          pick: 'player',
          options: good
            .filter((p) => p.id !== ctx.actor.id)
            .map((p) => ({ value: p.id, label: p.name })),
        });
      }
      return decisions;
    },
    outcome(ctx, characterId, answers) {
      const name = getCharacter(characterId).name;
      const events: GameEvent[] = [
        { type: 'AbilityGained', playerId: ctx.actor.id, characterId, cause: 'apprentice' },
      ];
      if (answers.redherring) events.push({ type: 'RedHerringSet', playerId: answers.redherring });
      if (answers.twin) events.push({ type: 'TwinChosen', playerId: answers.twin });
      // It's their first night with it: a first-night ability works tonight.
      const script = getScript(ctx.state.scriptId);
      const later = masterNightOrder('other', script).includes(characterId);
      const when = masterNightOrder('first', script).includes(characterId)
        ? `Their ${name} step is later tonight.`
        : later && ctx.night > 1
          ? `They wake whenever the ${name} would, tonight too.`
          : later
            ? `The ${name} doesn't wake on the first night: they wake for it from tomorrow night.`
            : undefined;
      const lines = [
        `${ctx.actor.name} gains the ${name}'s ability: they act as the ${name} from now on.`,
        when,
        NO_USE[characterId],
      ];
      return { summary: lines.filter(Boolean).join(' '), events };
    },
  },
};

/** Day-only Travellers about seats, nominations and votes: a reminder, you run them. */
const rule = (id: string, text: string, when?: DayStage): CharacterModule => ({
  id,
  ...(when && { dayNoticesWhen: when }),
  dayNotices: (ctx) => [{ tone: 'info', parts: note`${who(ctx.player)}: ${text}` }],
});

export const matron = rule(
  'matron',
  'each day they may swap up to 3 pairs of players’ seats, and players may not leave their seats to talk in private.',
);
export const judge = rule(
  'judge',
  'once per game, after someone else nominates, they may force that execution to pass or fail (record a forced execution with Execution).',
  'nominations',
);
export const bishop = rule(
  'bishop',
  'only you (the Storyteller) can nominate, and at least 1 opposing player must be nominated each day.',
  'nominations',
);
export const voudon = rule(
  'voudon',
  "only they and the dead can vote (no vote tokens needed), and a 50% majority isn't required.",
  'nominations',
);
