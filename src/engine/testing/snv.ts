import { SECTS_AND_VIOLETS as script } from '../../data/scripts';
import { dayNotices } from '../day/notices';
import { noteText } from '../day/note';
import type { GameEvent, StepResult } from '../model/events';
import type { GameState } from '../model/state';
import { nightContext } from '../night/brief';
import { buildNightPlan, stepBehaviour } from '../night/plan';
import { resolveChoice } from '../night/choice';
import { apply, buildGame, until, type SeatSpec } from './builders';
import { characterModule } from '../characters/registry';

let serial = 0;
export const newId = () => `visit-${++serial}`;
const seats: SeatSpec[] = [
  ['Ann', 'clockmaker'],
  ['Ben', 'dreamer'],
  ['Cat', 'snakecharmer'],
  ['Dan', 'witch'],
  ['Eve', 'vigormortis'],
  ['Fin', 'sweetheart'],
  ['Gus', 'seamstress'],
  ['Hal', 'cerenovus'],
  ['Ivy', 'oracle'],
  ['Jo', 'philosopher'],
];
export const extra = (characterId: string): GameEvent => ({
  type: 'StorytellerCharacterAdded',
  characterId,
});
export const game = (
  changes: Record<string, string> = {},
  extras: GameEvent[] = [],
  travellers: SeatSpec[] = [],
  night = 2,
) =>
  buildGame(
    [...seats.map(([name, role]): SeatSpec => [name, changes[name] ?? role]), ...travellers],
    [...extras, ...until({ kind: 'night', night })],
    script.id,
  );
export const nightOf = (s: GameState) => {
  if (s.phase.kind !== 'night') throw Error('Expected night');
  return s.phase.night;
};
export const ctx = (s: GameState, id: string) => nightContext(s, nightOf(s), s.players[id]!, newId);
export const plan = (s: GameState) => buildNightPlan(s, script, nightOf(s));
export const ids = (s: GameState) => plan(s).map((st) => st.id);
export const dawn = (s: GameState) => apply(s, { type: 'DawnReached', night: nightOf(s) });
export const next = (s: GameState) =>
  apply(dawn(s), { type: 'NightStarted', night: nightOf(s) + 1 });
export const done = (s: GameState, stepId: string, result: StepResult) =>
  apply(s, { type: 'NightStepCompleted', night: nightOf(s), stepId, result });
export const die = (playerId: string): GameEvent => ({
  type: 'PlayerDied',
  playerId,
  cause: 'other',
});
export const change = (playerId: string, characterId: string): GameEvent => ({
  type: 'CharacterChanged',
  playerId,
  characterId,
  cause: 'pithag',
});
export const mark = (
  playerId: string,
  label: string,
  sourceCharacterId = 'barista',
  sourcePlayerId: string | null = null,
): GameEvent => ({
  type: 'ReminderAdded',
  playerId,
  sourceCharacterId,
  sourcePlayerId,
  label,
  expires: 'dusk',
  reminderId: newId(),
});
export function choose(
  s: GameState,
  stepId: string,
  players: string[],
  picked: string | null = null,
  answers: Record<string, string> = {},
) {
  const step = plan(s).find((t) => t.id === stepId);
  if (!step) throw Error('Missing ' + stepId);
  const b = stepBehaviour(step, nightOf(s));
  if (b?.kind !== 'choose') throw Error('Not a choice');
  const outcome = resolveChoice(ctx(s, step.actorIds[0]!), b, players, answers, picked);
  return done(
    apply(s, ...outcome.events),
    stepId,
    picked
      ? { kind: 'picked', characterId: picked, playerIds: players }
      : { kind: 'choice', playerIds: players },
  );
}
export const notes = (s: GameState, id: string) =>
  dayNotices(s)
    .filter((n) => n.characterId === id)
    .map((n) => noteText(n.parts, s));
export const number = (s: GameState, role: string, who: string) => {
  const b = characterModule(role).night;
  if (b?.kind !== 'number') throw Error('Expected number');
  const c = ctx(s, who);
  return { ...b.answer(c), max: b.max(c) };
};
