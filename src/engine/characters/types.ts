import type { CharacterDef } from '../../data/schema';
import type { DayContext, DayNotice, DayStage } from '../day/notices';
import type { NightBehaviour, WakeContext } from '../night/behaviour';
import type { GameState } from '../model/state';
import type { Alignment, CharacterId, PlayerId } from '../model/types';
import type { TeamCounts } from '../setup/counts';
import type { SetupContext, SetupIssue } from '../setup/issues';

/**
 * Character-specific rules. Every hook is optional: a character with no module (or no hook)
 * falls back to generic behaviour driven by the official data, so any official character can
 * appear on a script before it has dedicated support.
 *
 * Hooks are added here as each phase needs them; see docs/PLAN.md §3.5 for the target shape.
 */
export interface CharacterModule {
  readonly id: CharacterId;
  /** Setup abilities that change the character-type counts, e.g. Baron: +2 Outsiders. */
  setupModifier?(counts: TeamCounts): TeamCounts;
  /**
   * Other counts that are also legal, besides the standard one (Sentinel: 1 more or 1 fewer
   * Outsider). For Storyteller characters (Fabled, Loric).
   */
  setupVariants?(counts: TeamCounts): TeamCounts[];
  /**
   * A setup ability where the Storyteller picks one of these instead of the standard counts
   * (the Godfather: 1 more or 1 fewer Outsider).
   */
  setupChoices?(counts: TeamCounts): TeamCounts[];
  /**
   * Whether this character *might* register as another character (Storyteller's choice each
   * time), e.g. the Spy as a Townsfolk or Outsider, the Recluse as a Minion or Demon.
   */
  mightRegisterAs?(target: CharacterDef): boolean;
  /** An alignment this character might register as instead of their own (Spy: good). */
  mightRegisterAlignment?: Alignment;
  /**
   * Setup checks for this character. Called once if anyone has this character, or believes
   * they do (the Drunk).
   */
  validateSetup?(ctx: SetupContext): SetupIssue[];
  /** What happens when this character wakes at night. */
  night?: NightBehaviour;
  /** A private decision before this turn, even if the player won't wake. */
  beforeTurn?: { available(ctx: WakeContext): boolean; behaviour: NightBehaviour };
  /** What happens on the first night, if it's different (the Lunatic, the Godfather). */
  firstNight?: NightBehaviour;
  /**
   * Whether they wake tonight (if the night sheet has a slot for them). Default: only while
   * alive. E.g. the Ravenkeeper wakes the night they die; the Undertaker only after an
   * execution death.
   */
  wakes?(ctx: WakeContext): boolean;
  /**
   * Their first night is whichever night they arrive (the Apprentice): one who joins later, on a
   * night with no slot for them on the sheet, wakes straight after dusk.
   */
  wakesOnArrival?: boolean;
  /** Who is woken for this character's step (default: the player). The Evil Twin's twin too. */
  actors?(ctx: WakeContext): PlayerId[];
  /** Things to watch during the day (nominations, votes, executions). */
  dayNotices?(ctx: DayContext): Array<Omit<DayNotice, 'characterId'>>;
  /** The part of the day those notes matter in. Left out: the whole day. */
  dayNoticesWhen?: DayStage;
  /** Day notes from a Storyteller character (Fabled, Loric), which no player holds. */
  tableNotices?(state: GameState): Array<Omit<DayNotice, 'characterId'>>;
}
