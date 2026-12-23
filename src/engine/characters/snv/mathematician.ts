import { findCharacter } from '../../../data/characters';
import type { GameState } from '../../model/state';
import type { PlayerId } from '../../model/types';
import type { NightContext } from '../../night/behaviour';
import { playerLabel, stepActor, stepCharacterId } from '../../selectors/players';
import { fibbinUse } from '../../selectors/storyteller';
import { impairment } from '../../selectors/status';
import type { CharacterModule } from '../types';

/** A player whose ability may have worked abnormally since dawn, and why. */
interface Abnormal {
  playerId: PlayerId;
  why: string;
}

/**
 * Likely cases for the Mathematician (★: you decide): players who used their ability since
 * dawn (today, then tonight so far) while drunk or poisoned, Townsfolk info made false by the
 * Vortox, and players kept alive by protection. It's a starting point: only count an ability
 * that actually went wrong, and never the Mathematician's own.
 */
export function abnormalSinceDawn(state: GameState, night: number, mathId: PlayerId): Abnormal[] {
  const found: Abnormal[] = [];
  const add = (playerId: PlayerId, why: string) => {
    if (playerId !== mathId && !found.some((a) => a.playerId === playerId)) {
      found.push({ playerId, why });
    }
  };
  const used = fibbinUse(state);
  if (
    used &&
    ((used.phase.kind === 'night' && used.phase.night === night) ||
      (used.phase.kind === 'day' && used.phase.day === night - 1))
  ) {
    add(used.playerId, 'The Fibbin changed their information');
  }
  for (const visit of state.savantVisits) {
    if (visit.day !== night - 1) continue;
    const [a, b] = visit.statements;
    if (a && b && a.truth !== null && a.truth === b.truth)
      add(visit.savantId, `Savant: both statements were ${a.truth ? 'true' : 'false'}`);
  }
  for (const [index, step] of state.completedSteps.entries()) {
    if (step.night !== night || step.result.kind === 'done' || step.result.kind === 'declined') {
      continue;
    }
    const characterId = step.lunaticTurn ? 'lunatic' : stepCharacterId(step.stepId);
    const actor = step.lunaticTurn
      ? state.players[step.lunaticTurn.playerId]
      : stepActor(state, step.stepId);
    const def = findCharacter(characterId);
    if (step.interference) {
      const { playerId, cause } = step.interference;
      const reason = {
        vortox: 'the Vortox required a false clue',
        snakecharmer: 'chose a Demon while impaired and did not swap',
        soldier: 'the Soldier survived the attack',
      };
      add(playerId, `${def?.name ?? 'Ability'}: ${reason[cause]}`);
      continue;
    }
    if (!actor || !def || characterId === 'snakecharmer') continue;
    // Their character changed tonight: they may not be who woke for this step.
    const changed = state.characterChanges.some(
      (c) => c.playerId === actor.id && c.afterStep >= index,
    );
    if (changed && !step.lunaticTurn) continue;
    const why = impairment(state, actor.id);
    if (characterId === 'lunatic' && step.result.kind === 'choice') {
      // Compare choices, even if a protection or redirection changed the outcome.
      const targets = state.completedSteps.flatMap((s) =>
        s.night === night &&
        findCharacter(stepCharacterId(s.stepId))?.team === 'demon' &&
        s.result.kind === 'choice'
          ? s.result.playerIds
          : [],
      );
      if (step.result.playerIds.some((id) => !targets.includes(id))) {
        add(actor.id, 'The Lunatic attacked someone the real Demon didn’t choose');
      }
    } else if (actor.characterId === 'drunk' && why) {
      add(
        actor.id,
        `Drunk as ${def.name}. Count only if the answer was false or the ability failed`,
      );
    } else if (why) {
      add(actor.id, `${def.name}: ${why}, so their ability didn't work tonight (if it went wrong)`);
    }
  }
  return found;
}

/**
 * "Each night, you learn how many players' abilities worked abnormally (since dawn) due to
 * another character's ability." The count is the Storyteller's judgement: the app lists likely
 * cases.
 */
export const mathematician: CharacterModule = {
  id: 'mathematician',
  night: {
    kind: 'number',
    prompt: 'Players whose abilities worked abnormally since dawn',
    max: (ctx) => ctx.state.seating.length,
    notices(ctx: NightContext) {
      const cases = abnormalSinceDawn(ctx.state, ctx.night, ctx.actor.id);
      return [
        {
          tone: 'info',
          text: 'Count players (not the Mathematician) whose ability worked abnormally since dawn because of another character: drunk or poisoned players whose ability actually went wrong, false info from the Vortox, attacks stopped by protection… Your call.',
        },
        ...cases.map((c) => ({
          tone: 'info' as const,
          text: `${playerLabel(ctx.state, c.playerId)}: ${c.why}.`,
        })),
        ...(cases.length === 0
          ? [{ tone: 'info' as const, text: 'Nothing obvious tonight. Think about today too.' }]
          : []),
      ];
    },
    highlights: (ctx) =>
      abnormalSinceDawn(ctx.state, ctx.night, ctx.actor.id).map((c) => ({
        playerId: c.playerId,
        tone: 'info' as const,
        label: 'Maybe abnormal',
      })),
    answer(ctx) {
      const count = abnormalSinceDawn(ctx.state, ctx.night, ctx.actor.id).length;
      const why =
        ctx.fibbin || ctx.knavesLie
          ? 'Decide the correct count first, then give a different number.'
          : ctx.falseInfo
            ? 'The Vortox is in play: the number you give must be false.'
            : ctx.sober
              ? `Your call. The cases listed suggest ${count}.`
              : "They're drunk or poisoned: any number is your call.";
      return {
        truth: null,
        options: [],
        ...(ctx.sober && !ctx.falseInfo && !ctx.fibbin && !ctx.knavesLie
          ? {
              suggestions: [
                { value: count, reason: `${count} case${count === 1 ? '' : 's'} listed` },
              ],
            }
          : {}),
        note: why,
      };
    },
  },
};
