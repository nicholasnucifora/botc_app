import { findCharacter, getCharacter } from '../../../data/characters';
import type { GameState } from '../../model/state';
import type { PlayerId } from '../../model/types';
import { chooseCount, choosePrompt } from '../../night/behaviour';
import { YES_NO, allAnswered, type Decision } from '../../resolution/decisions';
import { killPlayer } from '../../resolution/kill';
import { deathsDuring } from '../../selectors/life';
import {
  alignmentOf,
  characterOf,
  characterSummary,
  seatedPlayers,
  firstNightWith,
  lunaticDemon,
  stepIdOf,
  stepActor,
  TWICE,
} from '../../selectors/players';
import { abilityWorks, failedGain } from '../../selectors/status';
import { possibleAlignments } from '../../selectors/registration';
import { startingEvilInfo } from '../../selectors/storyteller';
import type { SetupIssue } from '../../setup/issues';
import { characterModule } from '../registry';
import { ivoryBlocks } from '../storyteller/spiritOfIvory';
import type { CharacterModule } from '../types';
import { note, role, who } from '../../day/note';

/** "You might die at any time." ★ You decide; protection applies. */
export const tinker: CharacterModule = {
  id: 'tinker',
  night: {
    kind: 'decide',
    notices: () => [
      {
        tone: 'info',
        text: 'The Tinker stays asleep. You can also use the night grimoire before or after this step.',
      },
    ],
    decisions(ctx, answers) {
      const ask: Decision = {
        id: 'dies',
        question: 'Use the Tinker ability now?',
        options: YES_NO,
      };
      if (!ctx.sober || !allAnswered([ask], answers) || answers.dies !== 'yes') return [ask];
      return [ask, ...killPlayer(ctx.state, ctx.actor.id, 'other', answers, ctx.newId).decisions];
    },
    resolve(ctx, answers) {
      if (answers.dies !== 'yes') return { summary: 'The Tinker lives for now.', events: [] };
      if (!ctx.sober)
        return {
          summary: "The Tinker is drunk or poisoned: they can't die from their ability.",
          events: [],
        };
      const kill = killPlayer(ctx.state, ctx.actor.id, 'other', answers, ctx.newId);
      return { summary: kill.lines.map((l) => l.text).join(' '), events: kill.events };
    },
  },
  dayNotices: (ctx) =>
    ctx.sober
      ? [
          {
            tone: 'info',
            parts: note`${who(ctx.player)} may die at any time (your call).`,
            act: { label: 'They die', kind: 'death' as const, playerId: ctx.player.id },
          },
        ]
      : [],
};

/** What the Moonchild chose today (they learned they died), if anything. */
export function moonchildChoice(state: GameState, moonchildId: PlayerId, day: number) {
  return state.moonchildChoices.find((c) => c.moonchildId === moonchildId && c.day === day);
}

/**
 * "When you learn that you died, publicly choose 1 alive player. Tonight, if it was a good
 * player, they die." The choice is recorded on the Day screen; this is tonight's death.
 */
export const moonchild: CharacterModule = {
  id: 'moonchild',
  wakes: ({ state, player, night }) => moonchildChoice(state, player.id, night - 1) !== undefined,
  night: {
    kind: 'decide',
    notices(ctx) {
      const choice = moonchildChoice(ctx.state, ctx.actor.id, ctx.night - 1);
      return choice
        ? [
            {
              tone: 'info',
              text: `The Moonchild chose ${ctx.label(choice.chosenId)} today. The Moonchild doesn't wake: if that player counted as good when chosen, they die now.`,
            },
          ]
        : [];
    },
    decisions(ctx, answers) {
      const choice = moonchildChoice(ctx.state, ctx.actor.id, ctx.night - 1);
      if (!choice || !ctx.sober) return [];
      const chosen = ctx.state.players[choice.chosenId]!;
      const could =
        choice.good === undefined
          ? possibleAlignments(ctx.state, chosen)
          : [choice.good ? 'good' : 'evil'];
      const asked: Decision[] =
        could.length > 1
          ? [
              {
                id: 'register',
                question: `Does ${chosen.name} (${characterSummary(chosen)}) register as good?`,
                options: YES_NO,
              },
            ]
          : [];
      if (!allAnswered(asked, answers)) return asked;
      const good = could.length > 1 ? answers.register === 'yes' : could[0] === 'good';
      return good
        ? [...asked, ...killPlayer(ctx.state, chosen.id, 'other', answers, ctx.newId).decisions]
        : asked;
    },
    resolve(ctx, answers) {
      const choice = moonchildChoice(ctx.state, ctx.actor.id, ctx.night - 1);
      if (!choice) return { summary: '', events: [] };
      if (!ctx.sober) {
        return { summary: 'The Moonchild is drunk or poisoned tonight: nobody dies.', events: [] };
      }
      const chosen = ctx.state.players[choice.chosenId]!;
      const could =
        choice.good === undefined
          ? possibleAlignments(ctx.state, chosen)
          : [choice.good ? 'good' : 'evil'];
      const good = could.length > 1 ? answers.register === 'yes' : could[0] === 'good';
      if (!good)
        return {
          summary: `${ctx.label(chosen.id)} counted as evil when chosen. Nobody dies.`,
          events: [],
        };
      const kill = killPlayer(ctx.state, chosen.id, 'other', answers, ctx.newId);
      return {
        summary: `${ctx.label(chosen.id)} counted as good when chosen. ${kill.lines.map((l) => l.text).join(' ')}`,
        events: kill.events,
      };
    },
  },
};

/** "Each night, the 1st player to choose you with their ability is drunk until dusk. You become their alignment." (See night/choice.ts.) */
export const goon: CharacterModule = {
  id: 'goon',
  dayNotices: (ctx) => [
    {
      tone: 'info',
      parts: ivoryBlocks(ctx.state, ctx.player)
        ? note`${who(ctx.player)} stays good while the Spirit of Ivory limit is reached. The first player to choose them each night still gets drunk until dusk.`
        : note`${who(ctx.player)} is ${alignmentOf(ctx.player) ?? 'on no side yet'} now: the first player each night to choose them is drunk until dusk, and they join that player's side.`,
    },
  ],
};

/** Nobody died today (a dead player's execution isn't a death; the Zombuul's first "death" is). */
export function nobodyDiedToday(state: GameState, day: number): boolean {
  return deathsDuring(state, { kind: 'day', day }).every((d) => d.alreadyRegisteredDead);
}

/**
 * The Po: charged if its last choice (on a night it woke) was no-one. `stepId` is "po", or
 * "lunatic" for a Lunatic who thinks they're the Po.
 */
export function poCharged(state: GameState, stepId: string, night: number): boolean {
  const holder = stepActor(state, stepId);
  const since = holder
    ? (state.characterChanges.findLast((c) => c.playerId === holder.id)?.afterStep ?? 0)
    : 0;
  // The second Barista visit uses the first choice immediately. A replacement
  // Po starts fresh even when both players have the same night-sheet slot.
  const last = state.completedSteps.findLast((s, index) => {
    if (index < since || s.night > night || (s.stepId !== stepId && s.stepId !== stepId + TWICE))
      return false;
    const actor = s.wokePlayerId ?? s.action?.actor.id;
    if (holder && ((actor && actor !== holder.id) || s.night < firstNightWith(holder)))
      return false;
    return s.result.kind === 'choice' || s.result.kind === 'declined';
  });
  return last?.result.kind === 'declined';
}

/**
 * "You think you are a Demon, but you are not. The Demon knows who you are & who you choose at
 * night." Night 1: fake Demon info. Other nights: they "attack" like their Demon; nothing
 * happens, and the real Demon is told.
 */
export const lunatic: CharacterModule = {
  id: 'lunatic',
  validateSetup(ctx) {
    const issues: SetupIssue[] = [];
    for (const player of ctx.withCharacter('lunatic')) {
      const believed = player.believedCharacterId
        ? findCharacter(player.believedCharacterId)
        : undefined;
      if (!believed || believed.team !== 'demon') {
        issues.push({
          severity: 'error',
          section: 'grimoire',
          message: `${ctx.label(player.id)} is the Lunatic: they must think they're a Demon. Put a Demon in play first.`,
          playerIds: [player.id],
        });
      }
    }
    return issues;
  },
  dayNotices: (ctx) => [
    {
      tone: 'info',
      parts: note`${who(ctx.player)} thinks they're the ${lunaticDemon(ctx.player) ? role(lunaticDemon(ctx.player)!) : 'Demon'}. Their picks never kill anyone. Show the Demon only choices made while sober and healthy.`,
    },
  ],
  wakes: ({ state, player, night }) => {
    if (!player.alive) return false;
    if (
      player.gainedAbility === 'lunatic' &&
      (!lunaticDemon(player) || (failedGain(state, player.id) && abilityWorks(state, player.id)))
    )
      return false;
    if (night === firstNightWith(player)) return startingEvilInfo(state);
    // A Lunatic who thinks they're the Zombuul only "attacks" when nobody died today.
    return lunaticDemon(player) === 'zombuul' ? nobodyDiedToday(state, night - 1) : true;
  },
  firstNight: {
    kind: 'fakeDemonInfo',
    minions: (ctx) =>
      seatedPlayers(ctx.state).filter((p) => characterOf(p)?.team === 'minion').length,
    notices: (ctx) => [
      {
        tone: 'info',
        text: `${ctx.actor.name} is the Lunatic: they think they're the ${lunaticDemon(ctx.actor) ? getCharacter(lunaticDemon(ctx.actor)!).name : 'Demon'}. Show them "These are your Minions" (any players, your call) and 3 good characters as bluffs.`,
      },
    ],
  },
  night: {
    kind: 'choose',
    // The same numbered picks as the Demon, without running actual attacks.
    attackOrder: 'pretend',
    // Whatever their Demon would be asked.
    prompt: (ctx) => {
      const believed = lunaticDemon(ctx.actor);
      const demon = believed ? characterModule(believed).night : undefined;
      return demon?.kind === 'choose' ? choosePrompt(demon, ctx) : 'Choose a player to kill.';
    },
    count: (ctx) => {
      const believed = lunaticDemon(ctx.actor);
      if (believed === 'po')
        return poCharged(ctx.state, stepIdOf(ctx.actor, 'lunatic'), ctx.night) ? 3 : 1;
      const demon = believed ? characterModule(believed).night : undefined;
      return demon?.kind === 'choose' ? chooseCount(demon, ctx) : 1;
    },
    optional: (ctx) =>
      lunaticDemon(ctx.actor) === 'po' &&
      !poCharged(ctx.state, stepIdOf(ctx.actor, 'lunatic'), ctx.night),
    allowSelf: true,
    notices: (ctx) => [
      {
        tone: 'info',
        text: `${ctx.actor.name} is the Lunatic (thinks they're the ${lunaticDemon(ctx.actor) ? getCharacter(lunaticDemon(ctx.actor)!).name : 'Demon'}). Let them choose as that Demon. ${ctx.sober ? 'The real Demon learns their choice before acting.' : 'They are drunk or poisoned. Keep the choice from the real Demon.'}`,
      },
    ],
    resolve: (ctx, choices) => ({
      summary: `The Lunatic chose ${choices.length > 0 ? choices.map(ctx.label).join(' then ') : 'no-one'}. ${ctx.sober ? 'The real Demon will see this choice.' : 'The real Demon learns nothing.'}`,
      events: [],
    }),
  },
};
