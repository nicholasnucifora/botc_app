import { useState } from 'react';
import { formatDuration } from '../../app/gameLog';
import { scriptName } from '../../data/scripts';
import { ENDING_LABELS, type PlayedGame } from '../../engine/history/stats';
import { BagTokens } from './BagTokens';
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
  const ended = new Date(game.endedAt).toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <Sheet label="Delete this game" onClose={onClose}>
      <h2>{sure ? 'Are you sure?' : 'Delete this game?'}</h2>
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <strong>{scriptName(game.scriptId)}</strong>
        <span className="muted" style={{ fontSize: '0.9rem' }}>
          {ended}
          {game.duration !== null && ` · ${formatDuration(game.duration)}`}
        </span>
        <span>
          <span className={game.winner === 'good' ? 'good-text' : 'evil-text'}>
            {game.winner === 'good' ? 'Good' : 'Evil'} won
          </span>
          : {ENDING_LABELS[game.ending]}
        </span>
        <span className="muted" style={{ fontSize: '0.9rem' }}>
          {game.players.map((p) => p.name).join(', ')}
        </span>
        <BagTokens characterIds={game.players.flatMap((p) => p.characterId ?? [])} />
      </section>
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
