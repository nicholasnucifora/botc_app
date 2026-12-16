import { getCharacter, TRAVELLERS } from '../../../data/characters';
import { getScript } from '../../../data/scripts';
import { note, strong, who } from '../../day/note';
import type { GameEvent } from '../../model/events';
import { infoKey, type GameState, type PlayerState } from '../../model/state';
import type { NightContext } from '../../night/behaviour';
import { allAnswered, type Answers, type Decision } from '../../resolution/decisions';
import { alignmentOf, isTraveller, seatedPlayers } from '../../selectors/players';
import { hasAbility } from '../../selectors/status';
import type { CharacterModule } from '../types';

/** Keep the daytime choice even if the Cacklejack's ability stops working before night. */
export function notMe(state: GameState, actorId: string) {
  return state.reminders.find(
    (r) =>
      r.sourceCharacterId === 'cacklejack' && r.sourcePlayerId === actorId && r.label === 'Not Me',
  );
}

export function notMeEvent(actorId: string, playerId: string, reminderId: string): GameEvent {
  return {
    type: 'ReminderAdded',
    reminderId,
    playerId,
    label: 'Not Me',
    sourcePlayerId: actorId,
    sourceCharacterId: 'cacklejack',
    expires: 'dawn',
  };
}

function questions(ctx: NightContext, answers: Answers): Decision[] {
  if (!ctx.sober) return [];
  const { state, actor } = ctx;
  const players = seatedPlayers(state);
  const decisions: Decision[] = [];
  const pick = (id: string, question: string, eligible: PlayerState[]): Decision => ({
    id,
    question,
    pick: 'player',
    options: eligible.map((p) => ({ value: p.id, label: ctx.label(p.id) })),
  });
  const mark = notMe(state, actor.id);
  if (!mark) {
    const missing = pick('notMe', 'Who did the Cacklejack choose during the day?', players);
    missing.options.push({ value: 'none', label: 'No one was chosen' });
    decisions.push(missing);
    if (!answers.notMe) return decisions;
  }
  const safe = mark?.playerId ?? answers.notMe;
  const eligible = players.filter(
    (p) => p.id !== safe && !state.deaths.some((d) => d.playerId === p.id && d.cause === 'left'),
  );
  const recovered = mark
    ? ''
    : safe && safe !== 'none'
      ? `${ctx.label(safe)} is marked “Not Me”. `
      : 'No one is marked. ';
  decisions.push(
    pick(
      'target',
      `${recovered}Who changes character tonight? You choose, alive or dead.`,
      eligible,
    ),
  );
  const target = eligible.find((p) => p.id === answers.target);
  if (!target) return decisions;
  const options = isTraveller(target)
    ? TRAVELLERS.map((t) => t.id)
    : getScript(state.scriptId).characterIds;
  const tokens = (id: string, question: string, ids: readonly string[]): Decision => ({
    id,
    question,
    pick: 'character',
    options: ids.map((value) => ({ value, label: getCharacter(value).name })),
  });
  const roles = options.filter((id) => id !== target.characterId);
  decisions.push(
    tokens(
      'role',
      `What does ${ctx.label(target.id)} become? In-play characters are allowed.`,
      roles,
    ),
  );
  const role = answers.role;
  if (!role || !roles.includes(role)) return decisions;
  if (role === 'drunk' || role === 'lunatic') {
    const team = role === 'drunk' ? 'townsfolk' : 'demon';
    decisions.push(
      tokens(
        'believes',
        `Which ${team === 'townsfolk' ? 'Townsfolk' : 'Demon'} token will you show instead?`,
        options.filter((id) => getCharacter(id).team === team),
      ),
    );
  }
  if (role === 'fortuneteller' && !state.redHerringId) {
    decisions.push(
      pick(
        'herring',
        'Who is their red herring?',
        players.filter((p) => alignmentOf(p) === 'good'),
      ),
    );
  }
  if (role === 'eviltwin' && !state.goodTwinId) {
    decisions.push(
      pick(
        'twin',
        'Who is their opposing twin?',
        players.filter((p) => alignmentOf(p) !== alignmentOf(target)),
      ),
    );
  }
  return decisions;
}

export const cacklejack: CharacterModule = {
  id: 'cacklejack',
  dayNotices({ state, player, impaired }) {
    const mark = notMe(state, player.id);
    const reminder = mark
      ? note`${who(player)} (Cacklejack) marked ${who(mark.playerId)} ${strong('“Not Me”')}. Tonight you change someone else’s character.`
      : note`Before dusk, ${who(player)} (Cacklejack) must tell you who to mark ${strong('“Not Me”')}, privately or publicly. Tonight you change someone else’s character.`;
    return [
      {
        tone: mark && !impaired ? 'info' : 'warning',
        parts: impaired
          ? note`${impaired}. ${mark ? note`${who(mark.playerId)} is marked “Not Me”.` : 'Record the Cacklejack’s choice.'} Only change a character if the ability works tonight.`
          : reminder,
        act: {
          kind: 'cacklejack',
          actorId: player.id,
          label: mark ? 'Change “Not Me”' : 'Mark “Not Me”',
        },
      },
    ];
  },
  wakes: ({ state, player, night }) =>
    night > 1 && player.newRole?.night !== night && hasAbility(state, player.id),
  night: {
    kind: 'decide',
    sequential: true,
    notices(ctx) {
      if (!ctx.sober) return [{ tone: 'warning', text: 'The Cacklejack has no effect tonight.' }];
      const mark = notMe(ctx.state, ctx.actor.id);
      return mark
        ? [
            {
              tone: 'info',
              text: `${ctx.label(mark.playerId)} is marked “Not Me”.`,
            },
          ]
        : [
            {
              tone: 'warning',
              text: 'No “Not Me” mark recorded. Check the daytime choice.',
            },
          ];
    },
    decisions: questions,
    resolve(ctx, answers) {
      const { state, actor } = ctx;
      const { target, role, believes, herring, twin } = answers;
      if (!ctx.sober || !target || !role || !allAnswered(questions(ctx, answers), answers))
        return { summary: '', events: [] };
      const player = state.players[target]!;
      const events: GameEvent[] = [];
      if (!notMe(state, actor.id) && answers.notMe && answers.notMe !== 'none') {
        events.push(notMeEvent(actor.id, answers.notMe, ctx.newId()));
      }
      // Old once-per-game markers must not spend a fresh ability.
      for (const r of state.reminders) {
        if (r.playerId === target && r.label === 'No Ability')
          events.push({ type: 'ReminderRemoved', reminderId: r.id });
      }
      if (player.characterId === 'eviltwin' && state.goodTwinId)
        events.push({ type: 'TwinChosen', playerId: null });
      events.push({
        type: 'CharacterChanged',
        playerId: target,
        characterId: role,
        cause: 'cacklejack',
      });
      const shown = (role === 'drunk' || role === 'lunatic') && believes ? believes : role;
      if (state.startingInfo[infoKey(shown, target)])
        events.push({ type: 'StartingInfoCleared', playerId: target, characterId: shown });
      if (shown !== role)
        events.push({ type: 'DrunkCharacterChosen', playerId: target, believedCharacterId: shown });
      if (role === 'fortuneteller' && !state.redHerringId && herring)
        events.push({ type: 'RedHerringSet', playerId: herring });
      if (role === 'eviltwin' && !state.goodTwinId && twin)
        events.push({ type: 'TwinChosen', playerId: twin });
      const side = alignmentOf(player);
      return {
        summary: `${ctx.label(target)} becomes the ${getCharacter(role).name}${side ? ` and stays ${side}` : ''}.${shown === role ? '' : ` They think they’re the ${getCharacter(shown).name}.`}`,
        events,
      };
    },
  },
};
