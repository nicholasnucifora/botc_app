import { create } from 'zustand';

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

/** Progress for this game, starting at seat 1 if there's none. */
export function handoutFor(progress: HandoutState | null, gameId: string): HandoutState {
  return progress?.gameId === gameId ? progress : { gameId, seat: 0, stage: 'menu', again: false };
}

function load(): HandoutState | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as HandoutState | null;
    if (!saved || typeof saved.gameId !== 'string') return null;
    // Reloaded while a character was on screen: never show it again to whoever has the phone.
    return saved.stage === 'shown' ? { ...saved, stage: 'handback' } : saved;
  } catch {
    return null;
  }
}
