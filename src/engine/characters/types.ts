import type { CharacterId } from '../model/types';
import type { TeamCounts } from '../setup/counts';

/**
 * Character-specific rules. Every hook is optional: a character with no module (or no hook)
 * falls back to generic behaviour driven by the official data, so any official character can
 * appear on a script before it has dedicated support.
 *
 * Hooks are added here as each phase needs them (night steps, notices, true-info suggestions,
 * resolution); see docs/PLAN.md §3.5 for the target shape.
 */
export interface CharacterModule {
  readonly id: CharacterId;
  /** Setup abilities that change the character-type counts, e.g. Baron: +2 Outsiders. */
  setupModifier?(counts: TeamCounts): TeamCounts;
}
