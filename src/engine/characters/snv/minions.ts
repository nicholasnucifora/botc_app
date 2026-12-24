import { redHerringQuestion, redHerringEvents } from '../tb/redHerring';
import { changeInstructions } from '../../selectors/storyteller';
import { twinPartner } from '../../selectors/twins';
import { chooseTwin } from './twins';
import { getCharacter } from '../../../data/characters';
import { gameScript } from '../../setup/bootlegger';
import type { GameEvent } from '../../model/events';
import type { GameState, PlayerState } from '../../model/state';
import { noEffect, reminderFromActor } from '../../night/effects';
import { applyEvent } from '../../reducer';
import { isDemon } from '../../resolution/death';
import { detectWin } from '../../resolution/wins';
import { killPlayer } from '../../resolution/kill';
import { allAnswered, type Decision } from '../../resolution/decisions';
import { alivePlayers, livingCounts } from '../../selectors/life';
import {
  alignmentOf,
  appearsAlive,
  characterSummary,
  isTraveller,
  firstNightWith,
  stepIdOf,
  TWICE,
  seatedPlayers,
} from '../../selectors/players';
import { hasAbility, remindersOn, witchCurse } from '../../selectors/status';
import type { SetupIssue } from '../../setup/issues';
import type { CharacterModule } from '../types';
import { note, strong, who } from '../../day/note';
import { whatHappens } from '../../day/outcome';

/**
 * "Each night, choose a player: if they nominate tomorrow, they die. If just 3 players live,
 * you lose this ability." The curse is checked on the Day screen.
 */
export const witch: CharacterModule = {
  id: 'witch',
  wakes: ({ state, player }) =>
    hasAbility(state, player.id) && livingCounts(state, 'ability').alive > 3,
  night: {
    kind: 'choose',
    prompt: 'Choose a player to curse.',
    count: 1,
    allowSelf: true,
    resolve(ctx, [target]) {
      if (!ctx.sober) return { summary: noEffect(ctx), events: [] };
      return {
        summary: `${ctx.label(target!)} is cursed: if they nominate tomorrow, they die.`,
        events: [reminderFromActor(ctx, target!, 'Cursed', 'dusk')],
      };
    },
  },
  dayNoticesWhen: 'nominations',
  dayNotices(ctx) {
    const cursed = alivePlayers(ctx.state).filter(
      (p) => appearsAlive(p) && witchCurse(ctx.state, p.id, ctx.player.id),
    );
    return cursed.map((p) => ({
      tone: 'warning' as const,
      parts: note`${who(p)} is cursed by ${who(ctx.player)}: if they nominate today, ${strong('they die')}${isDemon(p) ? note`, and ${whatHappens(ctx.state, p, 'witch')}` : []}.`,
      act: { label: 'They nominated', kind: 'witch' as const, playerId: p.id },
    }));
  },
};

/** Good characters on the script (Townsfolk and Outsiders). */
function goodCharacters(state: GameState): string[] {
  return gameScript(state).characterIds.filter((id) => {
    const team = getCharacter(id).team;
    return team === 'townsfolk' || team === 'outsider';
  });
}

/** A Barista can give the same Cerenovus two separate assignments. */
function assignments(state: GameState, day: number, source: PlayerState) {
  const id = stepIdOf(source, 'cerenovus');
  return state.completedSteps.flatMap((s) => {
    if (
      s.night !== day ||
      (s.stepId !== id && s.stepId !== id + TWICE) ||
      s.result.kind !== 'picked' ||
      !s.result.characterId
    )
      return [];
    const playerId = s.result.playerIds[0];
    if (
      !playerId ||
      !state.seating.includes(playerId) ||
      !remindersOn(state, playerId).some((r) => r.label === 'Mad' && r.sourcePlayerId === source.id)
    )
      return [];
    return [{ playerId, characterId: s.result.characterId }];
  });
}

/**
 * "Each night, choose a player & a good character: they are “mad” they are this character
 * tomorrow, or might be executed." They're woken and told straight after.
 */
export const cerenovus: CharacterModule = {
  id: 'cerenovus',
  night: {
    kind: 'choose',
    prompt: 'Choose a player, then a good character: they must be "mad" they are it tomorrow.',
    count: 1,
    allowSelf: true,
    character: { prompt: 'Choose a good character.', choices: (ctx) => goodCharacters(ctx.state) },
    resolve(ctx, [target], _answers, characterId) {
      const as = characterId ? getCharacter(characterId).name : '?';
      if (!ctx.sober) {
        return {
          summary: `${noEffect(ctx)} You may still wake ${ctx.state.players[target!]?.name} and tell them (your call).`,
          events: [],
        };
      }
      return {
        summary: `${ctx.label(target!)} must be mad they're the ${as} tomorrow, or might be executed. They're told next.`,
        events: [reminderFromActor(ctx, target!, 'Mad', 'dusk')],
      };
    },
  },
  dayNotices(ctx) {
    if (ctx.state.phase.kind !== 'day') return [];
    return assignments(ctx.state, ctx.state.phase.day, ctx.player).map((mad) => {
      const madPlayer = ctx.state.players[mad.playerId];
      const madDemon = madPlayer && isDemon(madPlayer) && !ctx.executionToday ? madPlayer : null;
      return {
        tone: 'info' as const,
        parts: note`${who(mad.playerId)} must convince the group they’re the ${strong(getCharacter(mad.characterId).name)} today. If they break madness, you may use today’s execution on them.${madDemon ? note` If you do, ${whatHappens(ctx.state, madDemon, 'execution')}.` : []}`,
        ...(!ctx.executionToday && {
          act: { label: 'Execute', kind: 'execute' as const, playerId: mad.playerId },
        }),
      };
    });
  },
};

/**
 * "Each night*, choose a player & a character they become (if not in play). If a Demon is
 * made, deaths tonight are arbitrary." Alignment stays the same. ★ If a Demon is made, you
 * choose who else dies tonight (and each Demon kill tonight is your call too).
 */
export const pithag: CharacterModule = {
  id: 'pithag',
  wakes: ({ state, player, night }) => night > 1 && hasAbility(state, player.id),
  night: {
    kind: 'choose',
    prompt: 'Choose a player, then a character for them to become.',
    crossesTravellerBoundary: (ctx, [id]) => !!id && isTraveller(ctx.state.players[id]!),
    count: 1,
    allowSelf: true,
    character: {
      prompt: 'Choose a character.',
      choices: (ctx) => gameScript(ctx.state).characterIds,
    },
    decisions(ctx, [target], answers, characterId) {
      if (!ctx.sober || !characterId || inPlay(ctx.state, characterId)) return [];
      if (!target) return [];
      if (characterId === 'fortuneteller') return redHerringQuestion(ctx.state, characterId);
      if (characterId === 'eviltwin') return chooseTwin(ctx.state, ctx.state.players[target]!);
      if (getCharacter(characterId).team !== 'demon') return [];
      const changed = applyEvent(ctx.state, {
        type: 'CharacterChanged',
        playerId: target,
        characterId,
        cause: 'pithag',
      });
      let n = 0;
      return arbitraryDeaths(changed, target, answers, () => `preview-${++n}`).decisions;
    },
    resolve(ctx, [targetId], answers, characterId) {
      const target = ctx.state.players[targetId!]!;
      if (!characterId) return { summary: 'No character chosen.', events: [] };
      const def = getCharacter(characterId);
      if (!ctx.sober) return { summary: noEffect(ctx), events: [] };
      if (inPlay(ctx.state, characterId)) {
        return { summary: `The ${def.name} is already in play: nothing happens.`, events: [] };
      }
      const events: GameEvent[] = [
        { type: 'CharacterChanged', playerId: target.id, characterId, cause: 'pithag' },
        ...redHerringEvents(ctx.state, characterId, answers.redherring),
      ];
      const instruction =
        characterId === 'lunatic'
          ? 'Choose a Demon token for them privately.'
          : characterId === 'drunk'
            ? 'Choose their Townsfolk token privately. If they already believe they are that Townsfolk, you can leave them asleep.'
            : "They're told next.";
      const lines = [
        `${ctx.label(target.id)}, the ${characterSummary(target)}, becomes the ${def.name} (still ${alignmentOf(target) ?? 'the same alignment'}).`,
      ];
      if (characterId === 'eviltwin') {
        events.push({
          type: 'TwinChosen',
          ownerId: target.id,
          playerId: answers.twin ?? null,
        });
      }
      if (def.team === 'demon') {
        const deaths = arbitraryDeaths(
          events.reduce(applyEvent, ctx.state),
          target.id,
          answers,
          ctx.newId,
        );
        events.push(...deaths.events);
        lines.push(...deaths.lines);
      }
      if (!detectWin(events.reduce(applyEvent, ctx.state))) {
        lines.push(changeInstructions(ctx.state, instruction));
        if (def.team === 'demon')
          lines.push('A Demon was made. You decide who dies tonight, including each Demon attack.');
      }
      return { summary: lines.join(' '), events };
    },
  },
};

/** Whether any player has this character. */
function inPlay(state: GameState, characterId: string): boolean {
  return seatedPlayers(state).some((p) => p.characterId === characterId);
}

/** ★ Who else dies tonight, one at a time, until "nobody else". */
function arbitraryDeaths(
  state: GameState,
  newDemonId: string,
  answers: Readonly<Record<string, string>>,
  newId: () => string,
) {
  const decisions: Decision[] = [];
  const events: GameEvent[] = [];
  const lines: string[] = [];
  const dying: string[] = [];
  for (let i = 1; i <= state.seating.length; i++) {
    if (detectWin(state)) break;
    const options = alivePlayers(state).filter((p) => !dying.includes(p.id));
    if (!options.length) break;
    const decision: Decision = {
      id: `death${i}`,
      pick: 'player',
      question:
        i === 1
          ? 'A Demon was made: does anyone else die tonight? (Pick them, or nobody.)'
          : 'Anyone else?',
      options: [
        ...options.map((p) => ({
          value: p.id,
          label: `${p.name} dies (${p.id === newDemonId ? 'the new Demon' : characterSummary(p)})`,
        })),
        { value: 'none', label: i === 1 ? 'Nobody' : 'Nobody else' },
      ],
    };
    decisions.push(decision);
    if (!allAnswered([decision], answers) || answers[decision.id] === 'none') break;
    const victim = answers[decision.id]!;
    dying.push(victim);
    // Resolve each death before asking for the next. Two deaths may ask the same question.
    const prefix = decision.id + ':';
    const mine = Object.fromEntries(
      Object.entries(answers)
        .filter(([key]) => key.startsWith(prefix))
        .map(([key, value]) => [key.slice(prefix.length), value]),
    );
    const kill = killPlayer(state, victim, 'other', mine, newId);
    decisions.push(...kill.decisions.map((d) => ({ ...d, id: prefix + d.id })));
    if (!allAnswered(kill.decisions, mine)) break;
    events.push(...kill.events);
    lines.push(...kill.lines.map((l) => l.text));
    state = kill.events.reduce(applyEvent, state);
  }
  return { decisions, events, lines };
}

/**
 * "You & an opposing player know each other. If the good player is executed, evil wins. Good
 * can't win if you both live." The twin is chosen at setup (★). On the first night both wake
 * together and learn each other's character.
 */
export const eviltwin: CharacterModule = {
  id: 'eviltwin',
  validateSetup(ctx) {
    const issues: SetupIssue[] = [];
    for (const evilTwin of ctx.withCharacter('eviltwin')) {
      const twin = twinPartner(ctx.state, evilTwin.id);
      if (!twin) {
        issues.push({
          severity: 'error',
          section: 'prep',
          topic: 'eviltwin',
          message: 'Choose the Evil Twin’s twin (a player of the opposite alignment).',
        });
      } else if (alignmentOf(twin) === alignmentOf(evilTwin)) {
        issues.push({
          severity: 'error',
          section: 'prep',
          topic: 'eviltwin',
          message: `${ctx.label(twin.id)} is the same alignment as the Evil Twin: the twin must be on the other side.`,
          playerIds: [twin.id],
        });
      }
    }
    return issues;
  },
  actors: ({ state, player }) => {
    const twin = twinPartner(state, player.id);
    return twin ? [player.id, twin.id] : [player.id];
  },
  // Their first night with the ability (night 1, or an Apprentice's): the Twins meet.
  wakes: ({ state, player, night }) =>
    night === firstNightWith(player) &&
    hasAbility(state, player.id) &&
    !!twinPartner(state, player.id),
  night: {
    kind: 'show',
    notices(ctx) {
      const twin = twinPartner(ctx.state, ctx.actor.id);
      if (!twin) return [];
      const notices = [
        {
          tone: 'info' as const,
          text: `Wake both Twins: ${ctx.label(ctx.actor.id)} (${characterSummary(ctx.actor)}) and ${ctx.label(twin.id)}, the ${characterSummary(twin)}. They see each other and each other's character.`,
        },
      ];
      if (twin.characterId === 'drunk') {
        notices.push({
          tone: 'info' as const,
          text: 'The twin is the Drunk: the rules show their real token (the Drunk), so both will see it.',
        });
      }
      return notices;
    },
    highlights(ctx) {
      const id = twinPartner(ctx.state, ctx.actor.id)?.id;
      return id ? [{ playerId: id, tone: 'info', label: 'Twin' }] : [];
    },
    card(ctx) {
      const twin = twinPartner(ctx.state, ctx.actor.id);
      return {
        title: 'The Twins',
        people: [
          { playerId: ctx.actor.id, characterId: ctx.actor.characterId! },
          ...(twin?.characterId ? [{ playerId: twin.id, characterId: twin.characterId }] : []),
        ],
      };
    },
  },
  dayNoticesWhen: 'nominations',
  dayNotices(ctx) {
    const twin = twinPartner(ctx.state, ctx.player.id);
    if (!twin || alignmentOf(twin) === alignmentOf(ctx.player)) return [];
    if (ctx.impaired) {
      return [
        {
          tone: 'info',
          parts: note`${ctx.impaired}. Their pair with ${who(twin)} has no effect while this lasts.`,
        },
      ];
    }
    const good = [ctx.player, twin].find((p) => alignmentOf(p) === 'good');
    const threat = !good
      ? []
      : isTraveller(good)
        ? note`${who(good)} is the good Twin. Exile cannot trigger the execution loss.`
        : note`If ${who(good)} (the good Twin) is executed, ${whatHappens(ctx.state, good, 'execution')}.`;
    return [
      {
        tone: 'warning',
        parts: note`${threat}${twin.alive && ctx.player.alive ? note` While ${who(ctx.player)} and ${who(twin)} both live, ${strong("good can't win")}.` : []}`,
      },
    ];
  },
};
