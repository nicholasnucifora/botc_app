import { useState } from 'react';
import type { PlayedGame } from '../../engine/history/stats';
import { GameSummary } from './GameSummary';
import { HoldButton } from './HoldButton';
import { Sheet } from './Sheet';

/** How long to hold the button down, in milliseconds. */
const HOLD_MS = 2000;

/**
 * Deleting a finished game can't be undone and changes the stats, so it takes three deliberate
 * steps: the Delete button that opened this, "Yes, delete it", then holding a button down. The
 * game stays in view throughout, so it's clear which one is going.
 */
export function DeleteGameSheet({
  game,
  onDelete,
  onClose,
}: {
  game: PlayedGame;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [sure, setSure] = useState(false);
  return (
    <Sheet label="Delete this game" onClose={onClose}>
      <h2>{sure ? 'Are you sure?' : 'Delete this game?'}</h2>
      <GameSummary game={game} />
      <p style={{ margin: 0 }}>
        {sure
          ? "Last check: this can't be undone. Hold the button down until it fills up."
          : "It'll be gone from your previous games, its review goes too, and it won't count in the stats any more. You can't get it back."}
      </p>
      <button className="primary" onClick={onClose}>
        Keep this game
      </button>
      {sure ? (
        <HoldButton
          className="danger"
          label="Hold to delete for good"
          duration={HOLD_MS}
          onComplete={onDelete}
        />
      ) : (
        <button className="danger-text" onClick={() => setSure(true)}>
          Yes, delete it
        </button>
      )}
    </Sheet>
  );
}
