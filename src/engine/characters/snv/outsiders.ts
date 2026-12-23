import { changeInstructions } from '../../selectors/storyteller';
import { getCharacter } from '../../../data/characters';
import { deathsDuring } from '../../selectors/life';
import type { PlayerState } from '../../model/state';
import { chooseTwin } from './twins';
import type { GameEvent } from '../../model/events';
import { isDemon } from '../../resolution/death';
import type { NightBehaviour, NightContext } from '../../night/behaviour';
import {
  actsAs,
  alignmentOf,
  characterSummary,
  isTraveller,
  seatedPlayers,
  stepIdOf,
} from '../../selectors/players';
import type { CharacterModule } from '../types';
import { note, who } from '../../day/note';

/**
 * "When you die, 1 player is drunk from now on." Asked straight away when the Sweetheart dies
 * (see resolution/death.ts), so their night slot needs nothing.
 */
export const sweetheart: CharacterModule = {
  id: 'sweetheart',
  wakes: () => false,
};

/** "If you are “mad” about being an Outsider, you might be executed." */
export const mutant: CharacterModule = {
  id: 'mutant',
  dayNotices: (ctx) =>
    ctx.sober
      ? [
          {
            tone: 'info',
            parts: note`If ${who(ctx.player)} says or hints they're an Outsider, you may execute them (any time; it counts as today's execution).`,
            ...(!ctx.executionToday && {
              act: { label: 'Execute', kind: 'execute' as const, playerId: ctx.player.id },
            }),
          },
        ]
      : [],
};

/**
 * "When you learn that you died, publicly choose 1 alive player: if they are evil, your team
 * loses." Recorded with the Day screen's "Klutz chooses" (see day/actions.ts).
 */
export const klutz: CharacterModule = {
  id: 'klutz',
};

/**
 * "If you died today or tonight, the Demon may choose 2 players (not another Demon) to swap
 * characters." The Demon wakes at the Barber's slot (see night/plan.ts). Alignments stay; both
 * are told their new character.
 */
export const chooseBarberDemon: NightBehaviour = {
  kind: 'decide',
  decisions: (ctx) => [
    {
      id: 'demon',
      pick: 'player',
      question: 'The Barber died. Which living Demon may offer a swap?',
      options: seatedPlayers(ctx.state)
        .filter((p) => p.alive && isDemon(p))
        .map((p) => ({ value: p.id, label: ctx.label(p.id) })),
    },
  ],
  resolve: (ctx, a) => ({
    events: [],
    summary: a.demon ? `Wake only ${ctx.label(a.demon)} for this swap.` : '',
  }),
};

/** Barber precedes the Sage. Warn only the Storyteller if this swap would
 * remove a pending visit. Don't assume the attacker when an old game didn't record one. */
function sageSwapNote(ctx: NightContext, victim: PlayerState, other: PlayerState) {
  const { state, night } = ctx;
  if (victim.alive || actsAs(victim) !== 'sage' || other.characterId === 'sage') return '';
  const death = deathsDuring(state, { kind: 'night', night }).findLast(
    (d) => d.playerId === victim.id,
  );
  if (!death?.sage) return '';
  const step = stepIdOf(victim, 'sage');
  if (state.completedSteps.some((s) => s.night === night && s.stepId === step)) return '';
  const attacker = death.killerId ? ctx.label(death.killerId) : 'the Demon';
  return ` ${ctx.label(victim.id)} had the Sage ability when ${attacker} killed them. After this swap there’s no automatic Sage visit. If you allow the clue, give it privately now, before changing roles.`;
}

// A Cacklejack can put a second copy in play. Keep the usual single
// decision key for either order of an ordinary swap.
function swappedTwins(a: PlayerState, b: PlayerState) {
  const owners: PlayerState[] = [];
  if (a.characterId === 'eviltwin') owners.push(b);
  if (b.characterId === 'eviltwin') owners.push(a);
  return owners.map((owner, i) => ({ owner, key: i === 0 ? 'twin' : 'twin2' }));
}

export const barber: CharacterModule = {
  id: 'barber',
  wakes: () => false,
  night: {
    kind: 'choose',
    prompt: 'The Barber died: you may choose 2 players (not another Demon) to swap characters.',
    count: 2,
    allowSelf: true,
    optional: true,
    canChoose: (ctx, id) => id === ctx.actor.id || !isDemon(ctx.state.players[id]!),
    crossesTravellerBoundary: (ctx, [a, b]) =>
      !!a && !!b && isTraveller(ctx.state.players[a]!) !== isTraveller(ctx.state.players[b]!),
    checkPrivately:
      'Another Demon was chosen. Ask for a different pair without saying which player ruled it out.',
    decisions(ctx, choices) {
      const [a, b] = choices.map((id) => ctx.state.players[id]);
      if (!a || !b) return [];
      return swappedTwins(a, b).flatMap(({ owner, key }) =>
        chooseTwin(ctx.state, owner).map((d) => ({ ...d, id: key })),
      );
    },
    resolve(ctx, choices, answers) {
      const [a, b] = choices.map((id) => ctx.state.players[id]!);
      if (!a || !b || !a.characterId || !b.characterId) {
        return { summary: 'Nothing happens.', events: [] };
      }
      const swap = (player: typeof a, to: typeof b): GameEvent[] => [
        {
          type: 'CharacterChanged',
          playerId: player.id,
          characterId: to.characterId!,
          cause: 'barber',
        },
        // Carry the Drunk's Townsfolk or the Lunatic's Demon across the swap.
        ...((to.characterId === 'drunk' || to.characterId === 'lunatic') &&
        to.believedCharacterId &&
        to.believedCharacterId !== to.characterId
          ? [
              {
                type: 'DrunkCharacterChosen' as const,
                playerId: player.id,
                believedCharacterId: to.believedCharacterId,
              },
            ]
          : []),
      ];
      const events: GameEvent[] = [
        ...swap(a, b),
        ...swap(b, a),
        ...swappedTwins(a, b).map(({ owner, key }): GameEvent => ({
          type: 'TwinChosen',
          ownerId: owner.id,
          playerId: answers[key] ?? null,
        })),
      ];
      // The team stays with the person. Only the character moves, never
      // their predecessor's gained ability or team override.
      const describe = (player: PlayerState, token: PlayerState) => {
        const role =
          token.characterId === 'drunk' || token.characterId === 'lunatic'
            ? characterSummary(token)
            : getCharacter(token.characterId!).name;
        return `${ctx.label(player.id)} becomes the ${role} (${alignmentOf(player) ?? 'team unknown'})`;
      };
      return {
        summary: `${describe(a, b)} and ${describe(b, a)}. ${changeInstructions(ctx.state, 'Both are told next.')}${sageSwapNote(ctx, a, b)}${sageSwapNote(ctx, b, a)}`,
        events,
      };
    },
  },
};
