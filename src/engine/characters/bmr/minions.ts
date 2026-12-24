import { getCharacter } from '../../../data/characters';
import { characterChoices } from '../../night/characterInfo';
import type { NightContext, ShowCard } from '../../night/behaviour';
import { registersAsTeam } from '../../selectors/registration';
import type { GameEvent } from '../../model/events';
import type { GameState } from '../../model/state';
import { noEffect, reminderFromActor } from '../../night/effects';
import { killPlayer } from '../../resolution/kill';
import { alivePlayers, deathsDuring } from '../../selectors/life';
import {
  appearsAlive,
  characterOf,
  firstNightWith,
  seatedPlayers,
  chosenLastNight,
} from '../../selectors/players';
import { abilityUsed, hasAbility, remindersOn } from '../../selectors/status';
import type { CharacterModule } from '../types';
import { duskWin } from '../../resolution/wins';
import { ends, note, strong, who, wins } from '../../day/note';

/** An Outsider died by day (any cause; night deaths don't count). */
export function outsiderDiedToday(state: GameState, day: number): boolean {
  return deathsDuring(state, { kind: 'day', day }).some((d) => d.outsider);
}

/** Every real token is shown once. A working Spy can add one extra
 * character and a Recluse can disappear unless another copy must count. */
function outsiderCard(ctx: NightContext, picked?: string[]): ShowCard {
  const players = seatedPlayers(ctx.state);
  const outsiders = players.filter((p) => characterOf(p)?.team === 'outsider');
  const truth = [...new Set(outsiders.map((p) => p.characterId!))];
  const card = (characters: string[]): ShowCard => ({
    title: 'The Outsiders in play',
    people: [],
    characters,
    ...(characters.length === 0 && { message: 'There are no Outsiders in play.' }),
  });
  if (ctx.trueInfo) return card(truth);
  const optional = outsiders.filter((p) => registersAsTeam(p, 'minion', ctx.state) === 'maybe');
  const spies = players.filter((p) => registersAsTeam(p, 'outsider', ctx.state) === 'maybe');
  const fixed = ctx.sober
    ? outsiders.filter((p) => !optional.includes(p)).map((p) => p.characterId!)
    : [];
  const tokens = [
    ...new Set([
      ...truth,
      ...characterChoices(ctx.state).filter((id) => getCharacter(id).team === 'outsider'),
    ]),
  ];
  const extras = tokens.filter((id) => !truth.includes(id));
  const limit = ctx.sober ? spies.length : extras.length;
  if (ctx.sober && truth.every((id) => fixed.includes(id)) && (!extras.length || !limit))
    return card(truth);
  const selected = picked ?? (ctx.sober ? truth : []);
  const added = selected.filter((id) => extras.includes(id)).length;
  const ready =
    !!picked &&
    new Set(selected).size === selected.length &&
    fixed.every((id) => selected.includes(id)) &&
    selected.every((id) => tokens.includes(id)) &&
    added <= limit;
  const hints = [];
  for (const p of optional)
    if (!fixed.includes(p.characterId!))
      hints.push(ctx.label(p.id) + ' may register as a Minion or Demon.');
  for (const p of spies) hints.push(ctx.label(p.id) + ' may register as one Outsider.');
  return {
    ...card(ready ? selected : truth),
    selection: {
      truth,
      ready,
      allowNone: fixed.length === 0,
      hint: ctx.sober ? hints.join(' ') : 'Choose the tokens to show, or explicitly choose none.',
      choices: tokens.map((id) => ({
        id,
        disabled:
          fixed.includes(id) || (extras.includes(id) && !selected.includes(id) && added >= limit),
      })),
    },
  };
}

/**
 * "You start knowing which Outsiders are in play. If 1 died today, choose a player tonight:
 * they die. [-1 or +1 Outsider]" ★ You add or remove one Outsider at setup.
 */
export const godfather: CharacterModule = {
  id: 'godfather',
  setupChoices: (counts) =>
    [
      { ...counts, outsider: counts.outsider + 1, townsfolk: counts.townsfolk - 1 },
      { ...counts, outsider: counts.outsider - 1, townsfolk: counts.townsfolk + 1 },
    ].filter((c) => c.outsider >= 0 && c.townsfolk >= 0),
  // Their first night with the ability (night 1, or an Apprentice's): they learn the Outsiders.
  wakes: ({ state, player, night }) =>
    hasAbility(state, player.id) &&
    (night === firstNightWith(player) || outsiderDiedToday(state, night - 1)),
  firstNight: {
    kind: 'show',
    card: outsiderCard,
  },
  night: {
    kind: 'choose',
    prompt: 'An Outsider died today: choose a player. They die.',
    count: 1,
    allowSelf: true,
    notices: (ctx) => [
      { tone: 'info', text: 'An Outsider died today, so the Godfather wakes to kill.' },
      ...(ctx.sober
        ? []
        : [{ tone: 'warning' as const, text: 'They are drunk or poisoned: nobody dies.' }]),
    ],
    decisions: (ctx, [target], answers) =>
      ctx.sober ? killPlayer(ctx.state, target!, 'other', answers, ctx.newId).decisions : [],
    resolve(ctx, [target], answers) {
      if (!ctx.sober) return { summary: noEffect(ctx), events: [] };
      const kill = killPlayer(ctx.state, target!, 'other', answers, ctx.newId);
      return { summary: kill.lines.map((l) => l.text).join(' '), events: kill.events };
    },
  },
};

/**
 * "Each night, choose a living player (different to last night): if executed tomorrow, they
 * don't die."
 */
export const devilsadvocate: CharacterModule = {
  id: 'devilsadvocate',
  night: {
    kind: 'choose',
    prompt:
      "Choose a living player (not last night's): if they're executed tomorrow, they don't die.",
    count: 1,
    allowSelf: true,
    canChoose: (ctx, id) =>
      appearsAlive(ctx.state.players[id]!) &&
      !chosenLastNight(ctx.state, ctx.actor, 'devilsadvocate', ctx.night).includes(id),
    chooseHint: 'Only living players, and not the same one as last night.',
    resolve(ctx, [target]) {
      if (!ctx.sober) return { summary: noEffect(ctx), events: [] };
      return {
        summary: `If ${ctx.label(target!)} is executed tomorrow, they don't die.`,
        events: [reminderFromActor(ctx, target!, 'Survives Execution', 'dusk')],
      };
    },
  },
  dayNoticesWhen: 'nominations',
  dayNotices(ctx) {
    if (!ctx.executionPossible) return [];
    const chosen = alivePlayers(ctx.state).filter((p) =>
      remindersOn(ctx.state, p.id).some(
        (r) => r.label === 'Survives Execution' && r.sourcePlayerId === ctx.player.id,
      ),
    );
    return chosen.map((p) => ({
      tone: 'info' as const,
      parts: note`If ${who(p)} is executed today, ${strong("they don't die")} (${who(ctx.player)}).`,
    }));
  },
};

/**
 * "Once per game, at night*, choose a player: they die, even if for some reason they could
 * not." Used up even if drunk or poisoned (app choice).
 */
export const assassin: CharacterModule = {
  id: 'assassin',
  wakes: ({ state, player, night }) =>
    night > 1 && hasAbility(state, player.id) && !abilityUsed(state, player.id, 'assassin'),
  night: {
    kind: 'choose',
    prompt: 'You may choose a player: they die, even if something would stop it.',
    count: 1,
    allowSelf: true,
    optional: true,
    decisions: (ctx, [target], answers) =>
      ctx.sober ? killPlayer(ctx.state, target!, 'assassin', answers, ctx.newId).decisions : [],
    resolve(ctx, [target], answers) {
      const used: GameEvent = {
        type: 'ReminderAdded',
        reminderId: ctx.newId(),
        playerId: ctx.actor.id,
        label: 'No Ability',
        sourceCharacterId: 'assassin',
        sourcePlayerId: null,
        expires: 'never',
      };
      if (!ctx.sober) return { summary: `${noEffect(ctx)} It's used up.`, events: [used] };
      const kill = killPlayer(ctx.state, target!, 'assassin', answers, ctx.newId);
      return { summary: kill.lines.map((l) => l.text).join(' '), events: [used, ...kill.events] };
    },
  },
};

/**
 * "If the Demon dies by execution (ending the game), play for 1 more day. If a player is then
 * executed, their team loses." (See resolution/kill.ts and wins.ts.)
 */
export const mastermind: CharacterModule = {
  id: 'mastermind',
  dayNoticesWhen: 'nominations',
  dayNotices(ctx) {
    const { state } = ctx;
    if (state.mastermind && state.phase.kind === 'day') {
      if (
        state.phase.day === state.mastermind.day + 1 &&
        state.mastermind.holders.includes(ctx.player.id)
      ) {
        const dusk = duskWin(state, state.phase.day);
        return [
          {
            tone: 'warning',
            parts: note`${who(ctx.player)}'s extra day: if someone is executed today, ${ends('the game ends and their team loses')}. If nobody is, ${dusk ? note`at dusk ${ends(wins(dusk.winner))}` : 'play continues'}.`,
          },
        ];
      }
    }
    // Before that, the Demon's note says what executing them does (1 more day, if it works).
    return [];
  },
};
