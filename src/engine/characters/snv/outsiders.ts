import { chooseTwin } from './twins';
import type { GameEvent } from '../../model/events';
import { isDemon } from '../../resolution/death';
import type { NightBehaviour } from '../../night/behaviour';
import { characterSummary, isTraveller, seatedPlayers } from '../../selectors/players';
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
      if (a.characterId === 'eviltwin') return chooseTwin(ctx.state, b);
      if (b.characterId === 'eviltwin') return chooseTwin(ctx.state, a);
      return [];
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
        // The new Drunk still thinks they're the old Drunk's Townsfolk.
        ...(to.characterId === 'drunk' && to.believedCharacterId
          ? [
              {
                type: 'DrunkCharacterChosen' as const,
                playerId: player.id,
                believedCharacterId: to.believedCharacterId,
              },
            ]
          : []),
      ];
      return {
        summary: `${ctx.label(a.id)} becomes the ${characterSummary(b)} and ${ctx.label(b.id)} becomes the ${characterSummary(a)}. Alignments stay the same. Both are told next.`,
        events: [
          ...swap(a, b),
          ...swap(b, a),
          ...(a.characterId === 'eviltwin' || b.characterId === 'eviltwin'
            ? [{ type: 'TwinChosen' as const, playerId: answers.twin ?? null }]
            : []),
        ],
      };
    },
  },
};
