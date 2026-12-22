import { getCharacter } from '../../data/characters';
import type { GameState } from '../model/state';
import type { CharacterId } from '../model/types';
import { startingAlignment } from '../model/types';
import { seatedPlayers } from '../selectors/players';
import type { Answer, NightContext } from './behaviour';
import { characterChoices } from './characterInfo';

type InfoContext = Pick<NightContext, 'sober' | 'trueInfo' | 'falseInfo' | 'fibbin' | 'knavesLie'>;

/**
 * Turns the true answer (what a sober, healthy player would get) into what this player may be
 * told. See docs/RULES_SECTS_AND_VIOLETS.md §1.4.
 * - Sober and healthy (or made so by the Barista): the truth.
 * - The Vortox: anything but the truth. A few false answers are suggested.
 * - Drunk or poisoned: anything. The truth is given for reference, and a few false answers are
 *   suggested.
 * Nothing is ever picked: the Storyteller always chooses.
 *
 * `suggest` lists plausible answers, most plausible first (the truth is left out of them).
 */
export function inform<T>(
  ctx: InfoContext,
  answer: Answer<T>,
  suggest: (truth: T) => readonly T[],
): Answer<T> {
  if (answer.truth === null) return answer;
  if (ctx.trueInfo) return { truth: answer.truth, options: [] };
  const truth = answer.truth;
  const others = (avoid: readonly T[]) =>
    suggest(truth)
      .filter((v) => v !== truth && !avoid.includes(v))
      .slice(0, 3);
  if (ctx.falseInfo || ctx.fibbin || ctx.knavesLie) {
    // With Spy/Recluse registration in play, some registration makes any answer false.
    const avoid = answer.options.length === 0 ? [truth] : [];
    return {
      truth: null,
      options: [],
      reference: truth,
      avoid,
      suggestions: others(avoid).map((value) => ({ value, reason: 'False' })),
      ...(ctx.fibbin || ctx.knavesLie
        ? avoid.length
          ? {}
          : { note: 'Choose how the players register so the answer is incorrect.' }
        : {
            note:
              avoid.length > 0
                ? 'The Vortox is in play: their info must be false.'
                : 'The Vortox is in play: their info must be false (pick how players register so that it is).',
          }),
    };
  }
  if (!ctx.sober) {
    return {
      truth: null,
      options: [],
      reference: truth,
      suggestions: others([]).map((value) => ({ value, reason: 'Plausible false answer' })),
      note: "They're drunk or poisoned: any answer is your call.",
    };
  }
  return answer;
}

/** A number answer: the closest wrong numbers are the most believable. */
export function numberSuggestions(max: number, min = 0): (truth: number) => number[] {
  return (truth) =>
    Array.from({ length: max - min + 1 }, (_, i) => i + min)
      .filter((v) => v !== truth)
      .sort((a, b) => Math.abs(a - truth) - Math.abs(b - truth) || a - b)
      .slice(0, 2);
}

export const yesNoSuggestions = (truth: boolean): boolean[] => [!truth];

/**
 * Believable wrong character tokens: characters on the script that nobody has (so they don't
 * contradict a real claim), mostly from the other side to the truth.
 */
export function characterSuggestions(state: GameState): (truth: CharacterId) => CharacterId[] {
  return (truth) => {
    const inPlay = new Set(seatedPlayers(state).map((p) => p.characterId));
    const side = (id: CharacterId) => startingAlignment(getCharacter(id).team);
    const free = characterChoices(state).filter(
      (id) => id !== truth && !inPlay.has(id) && side(id) !== null,
    );
    const opposite = free.filter((id) => side(id) !== side(truth));
    const same = free.filter((id) => side(id) === side(truth));
    return [...opposite.slice(0, 2), ...same.slice(0, 1)];
  };
}
