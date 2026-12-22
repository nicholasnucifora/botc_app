import { gameStorytellerNames } from '../../../app/storyteller';
import { useEffect, useMemo, useState } from 'react';
import { useBackgroundSync } from '../../../app/backgroundSync';
import { viewingOnly } from '../../../app/hostSession';
import { saveReviewedMvp, saveReviewedStoryteller, useGameStore } from '../../../app/gameStore';
import { useFriends } from '../../../app/friends';
import { getGame, type Friend } from '../../../app/persistence/db';
import type { SavedGame } from '../../../app/persistence/saveFormat';
import { getScript } from '../../../data/scripts';
import { gameRecap, type RecapEntry } from '../../../engine/history/recap';
import type { MvpChoice } from '../../../engine/model/events';

export interface Recap {
  /** Null while it's loading, or if it's gone. */
  game: SavedGame | null;
  /** It isn't on this device any more. */
  missing: boolean;
  /** Everything that happened, starting with the grimoire as the game began. Empty: nothing yet. */
  entries: RecapEntry[];
  /** Who ran it (older games didn't note it, so just "Storyteller"). */
  storytellerName: string;
  /** A guest can read a decision but can't make one. */
  chooseMvp: ((choice: MvpChoice) => Promise<void>) | null;
  recordStoryteller: ((choice: Friend | string) => Promise<void>) | null;
}

/** Look back at a game without replacing the one currently being run. */
export function useRecap(gameId: string): Recap {
  // One that's just finished is still the open one, and might not be saved quite yet.
  const open = useGameStore((s) => (s.game?.id === gameId ? s.game : null));
  const revision = useBackgroundSync((s) => s.revision);
  const [saved, setSaved] = useState<SavedGame | null | undefined>(undefined);

  useEffect(() => {
    if (open) return;
    let cancelled = false;
    const show = (game: SavedGame | undefined) => {
      if (!cancelled) setSaved(game ?? null);
    };
    getGame(gameId).then(show, () => show(undefined));
    return () => {
      cancelled = true;
    };
  }, [open, gameId, revision]);

  const game = open ?? saved ?? null;
  const entries = useMemo(
    () => (game ? gameRecap(game.events, getScript(game.scriptId)) : []),
    [game],
  );
  const ending = entries.at(-1)?.state;
  const refresh = (updated: SavedGame) => {
    if (!open) setSaved(updated);
    // Stats and Previous games stay mounted underneath both kinds of review.
    useBackgroundSync.setState((s) => ({ revision: s.revision + 1 }));
  };
  return {
    game,
    chooseMvp:
      game && !viewingOnly()
        ? async (choice) => refresh(await saveReviewedMvp(game, choice))
        : null,
    recordStoryteller:
      game && ending?.result && !ending.storyteller && !viewingOnly()
        ? async (choice) => {
            refresh(await saveReviewedStoryteller(game, choice));
            if (typeof choice === 'string') await useFriends.getState().load();
          }
        : null,
    missing: !open && saved === null,
    entries,
    storytellerName: gameStorytellerNames(ending),
  };
}
