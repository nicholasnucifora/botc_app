import { formatDuration, formatTimeOfDay } from '../../app/gameLog';
import { scriptName } from '../../data/scripts';
import { ENDING_LABELS, type PlayedGame } from '../../engine/history/stats';
import { BagTokens } from './BagTokens';

/** A finished game at a glance, so it's clear which one something's about to happen to. */
export function GameSummary({ game }: { game: PlayedGame }) {
  const day = new Date(game.endedAt).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <strong>{game.customName ?? scriptName(game.scriptId)}</strong>
      <span className="muted" style={{ fontSize: '0.9rem' }}>
        {day}
        {game.duration !== null &&
          ` · ${formatDuration(game.duration)} · started ${formatTimeOfDay(game.endedAt - game.duration)}`}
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
  );
}
