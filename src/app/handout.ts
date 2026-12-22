import { create } from 'zustand';
import type { CharacterId, PlayerId } from '../engine/model/types';
import type { Shown } from '../engine/setup/handout';

/**
 * Progress through handing out characters on the phone (see engine/setup/handout.ts). Saved so a
 * reload carries on from the same seat; it never re-shows a character that was on screen.
 *
 * - menu: the Storyteller's options for the next seat.
 * - reveal: the Storyteller handed the phone to the player in `seat`; they tap to see.
 * - pass: the phone is being passed round to the player in `seat`; they press and hold to see.
 * - shown: their character is on screen.
 * - handback: they've hidden it; locked until the Storyteller holds to continue.
 * - returning: passed round to everyone; going back to the Storyteller.
 * - done: everyone has a character.
 */
export type HandoutStage = 'menu' | 'reveal' | 'pass' | 'shown' | 'handback' | 'returning' | 'done';

export interface HandoutState {
  gameId: string;
  /** The seat (index) being handed out, or just shown. */
  seat: number;
  stage: HandoutStage;
  /** Showing someone their character again (no new draw). */
  again: boolean;
  /** Only the Gardener placement screen starts a fixed clockwise handoff. */
  assigned?: true;
  /** This deal only. A handoff already in progress on an older build used a manual pick. */
  partnerDraw?: 'random' | 'manual';
  /**
   * The characters each player has put back by re-rolling (a house rule), this time round. Kept
   * here so a reload can't give the re-rolls back; starting the hand-out again does.
   */
  putBack?: Record<PlayerId, CharacterId[]>;
  /**
   * What each player has been shown, this time round: to notice if the characters are changed
   * after someone's seen theirs, and to know which side a Traveller was told they're on. Missing
   * if this was started before it was kept.
   */
  shown?: Record<PlayerId, Shown>;
}

const KEY = 'botc.handout';

interface HandoutStore {
  progress: HandoutState | null;
  set: (progress: HandoutState | null) => void;
}

export const useHandout = create<HandoutStore>(() => ({
  progress: load(),
  set: (progress) => {
    useHandout.setState({ progress });
    try {
      localStorage.setItem(KEY, JSON.stringify(progress));
    } catch {
      // Storage unavailable: progress just won't survive a reload.
    }
  },
}));

/** Handing out from the start: nobody's seen anything. */
export const newHandout = (gameId: string): HandoutState => ({
  gameId,
  seat: 0,
  stage: 'menu',
  again: false,
  shown: {},
});

/** Progress for this game, starting at seat 1 if there's none. */
export function handoutFor(progress: HandoutState | null, gameId: string): HandoutState {
  return progress?.gameId === gameId ? progress : newHandout(gameId);
}

function load(): HandoutState | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as HandoutState | null;
    if (!saved || typeof saved.gameId !== 'string') return null;
    const { shown, partnerDraw, assigned, ...rest } = saved;
    const checked: HandoutState = {
      ...rest,
      ...(assigned === true && { assigned }),
      ...((partnerDraw === 'random' || partnerDraw === 'manual') && { partnerDraw }),
      putBack: validPutBack(saved.putBack) ?? {},
      ...(validShown(shown) && { shown }),
    };
    // Reloaded while a character was on screen: never show it again to whoever has the phone.
    return checked.stage === 'shown' ? { ...checked, stage: 'handback' } : checked;
  } catch {
    return null;
  }
}

function validShown(value: unknown): value is Record<PlayerId, Shown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.values(value).every(
    (s: Partial<Shown> | null) =>
      typeof s?.characterId === 'string' &&
      (s.alignment === 'good' || s.alignment === 'evil' || s.alignment === null),
  );
}

/** Re-rolls used so far, if what was saved has the right shape. */
function validPutBack(value: unknown): Record<PlayerId, CharacterId[]> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const entries = Object.entries(value as Record<string, unknown>);
  const valid = entries.every(
    ([, list]) => Array.isArray(list) && list.every((id) => typeof id === 'string'),
  );
  return valid ? (value as Record<PlayerId, CharacterId[]>) : null;
}
