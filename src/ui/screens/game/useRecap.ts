import { useEffect, useMemo, useState } from 'react';
import { useBackgroundSync } from '../../../app/backgroundSync';
import { useGameStore } from '../../../app/gameStore';
import { getGame } from '../../../app/persistence/db';
import type { SavedGame } from '../../../app/persistence/saveFormat';
import { getScript } from '../../../data/scripts';
import { gameRecap, type RecapEntry } from '../../../engine/history/recap';

export interface Recap {
  /** Null while it's loading, or if it's gone. */
  game: SavedGame | null;
  /** It isn't on this device any more. */
  missing: boolean;
  /** Everything that happened, starting with the grimoire as the game began. Empty: nothing yet. */
  entries: RecapEntry[];
  /** Who ran it (older games didn't note it, so just "Storyteller"). */
  storytellerName: string;
}

/**
 * A saved game, to look back over. It's only read, never opened as the game being run: that stays
 * whichever it was.
 */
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
  return {
    game,
    missing: !open && saved === null,
    entries,
    storytellerName: entries.at(-1)?.state.storyteller?.name ?? '',
  };
}
