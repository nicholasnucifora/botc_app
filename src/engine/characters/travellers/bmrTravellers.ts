import { getCharacter } from '../../../data/characters';
import { getScript } from '../../../data/scripts';
import type { GameEvent } from '../../model/events';
import type { CharacterId } from '../../model/types';
import type { Decision } from '../../resolution/decisions';
import { alignmentOf, seatedPlayers } from '../../selectors/players';
import { hasAbility, remindersOn } from '../../selectors/status';
import { availableJudge, dayIsOver } from '../../day/actions';
import { matronLimit, matronTurnsToday } from '../../day/matron';
import { currentNomination, nominationsOn, tracksNominations } from '../../day/nominations';
import type { CharacterModule } from '../types';
import { note, strong, who } from '../../day/note';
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

/**
 * "Each day, you may choose up to 3 sets of 2 players to swap seats. Players may not leave their
 * seats to talk in private." Swapped on the Day screen, so neighbours are right from then on.
 */
export const matron: CharacterModule = {
  id: 'matron',
  dayNotices: ({ state, player, impaired }) => {
    const limit = matronLimit(state, player.id);
    const turns = matronTurnsToday(state, player.id);
    const swaps = turns.flatMap((turn) => (turn.worked ? turn.pairs : []));
    const moves = swaps.flatMap(([a, b], i) => note`\n${i + 1}. ${who(a)} ↔ ${who(b)}`);
    const instruction = limit
      ? note`${who(player)} (Matron) can swap up to ${limit} pairs in one go. Hand them the phone to choose.`
      : note`${who(player)} (Matron) has finished for today.`;
    return [
      {
        tone: impaired ? 'warning' : 'info',
        parts: note`${instruction} ${impaired ? note`${impaired}. Nobody moves and private chats are unrestricted.` : 'Stay seated for private chats with immediate neighbours only.'}${moves}`,
        ...(limit > 0 && {
          act: { label: 'Hand phone to Matron', kind: 'matron' as const, actorId: player.id },
        }),
      },
    ];
  },
};

/**
 * "Once per game, if another player nominated, you may choose to force the current execution to
 * pass or fail." Recorded on the Day screen, so it's used up.
 */
export const judge: CharacterModule = {
  id: 'judge',
  dayNoticesWhen: 'nominations',
  dayNotices({ state, player }) {
    if (availableJudge(state)?.id !== player.id) return [];
    const current = currentNomination(state);
    return [
      {
        tone: 'info',
        parts: note`Once per game, when someone else nominates, ${who(player)} may make the current vote pass or fail.`,
        act: {
          label: 'Judge rules on a vote',
          kind: 'judge',
          actorId: player.id,
          ...(current && { playerId: current.nomineeId }),
        },
      },
    ];
  },
};

/** Only the Storyteller nominates. The daily requirement is met on nomination, before any vote. */
export const bishop: CharacterModule = {
  id: 'bishop',
  dayNoticesWhen: 'nominations',
  dayNotices({ state, player, impaired }) {
    if (state.phase.kind !== 'day' || dayIsOver(state) || !player.alive) return [];
    if (impaired) {
      return [{ tone: 'warning', parts: note`${impaired}. Players nominate as usual.` }];
    }
    const side = alignmentOf(player);
    const onlyYou = 'Only you, the Storyteller, can nominate.';
    if (!side) {
      return [
        {
          tone: 'warning',
          parts: note`${who(player)} is the Bishop. ${onlyYou} Nominate at least one player on the opposite team today.`,
        },
      ];
    }
    const target = side === 'good' ? 'evil' : 'good';
    const tracking = tracksNominations(state);
    const label = `Nominated ${target}`;
    const done = tracking
      ? nominationsOn(state, state.phase.day).some(
          (n) => n.nominatorId === player.id && n.nomineeAlignment === target,
        )
      : remindersOn(state, player.id).some(
          (r) => r.sourceCharacterId === 'bishop' && r.label === label,
        );
    const instruction = done
      ? note`You’ve nominated ${target === 'evil' ? 'an evil' : 'a good'} player today.`
      : note`You must nominate ${strong(`at least one ${target} player`)} today.`;
    const record = tracking ? ' Tap the Bishop as the nominator.' : '';
    return [
      {
        tone: done ? 'info' : 'warning',
        parts: note`${who(player)} is the ${side} Bishop. ${onlyYou} ${instruction}${record}`,
        ...(!tracking &&
          !done && {
            mark: {
              label: 'Mark as done',
              events: (newId): GameEvent[] => [
                {
                  type: 'ReminderAdded',
                  reminderId: newId(),
                  playerId: player.id,
                  label,
                  sourceCharacterId: 'bishop',
                  sourcePlayerId: player.id,
                  expires: 'dusk',
                },
              ],
            },
          }),
      },
    ];
  },
};
