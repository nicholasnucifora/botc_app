import { useEffect, useMemo, useState } from 'react';
import { finishedGame } from '../../../app/gameLog';
import { useGameStore } from '../../../app/gameStore';
import { viewingOnly } from '../../../app/hostSession';
import { useNavigation } from '../../../app/navigation';
import { deleteGame } from '../../../app/persistence/db';
import { getCharacter } from '../../../data/characters';
import { getScript } from '../../../data/scripts';
import { gameRecap, type RecapEntry } from '../../../engine/history/recap';
import type { PlayedGame } from '../../../engine/history/stats';
import type { Phase } from '../../../engine/model/state';
import { CharacterToken } from '../../components/CharacterToken';
import { DeleteGameSheet } from '../../components/DeleteGameSheet';
import { GrimoireView } from '../../components/GrimoireView';
import { RichText } from '../../components/RichText';

/**
 * A finished game, step by step: each night's wake-ups and what they chose or learned, the
 * deaths, the days. With the grimoire as it was at that moment, so the Storyteller can walk the
 * table through what really happened.
 */
export function RecapScreen({ gameId }: { gameId: string }) {
  const game = useGameStore((s) => (s.game?.id === gameId ? s.game : null));
  // Who ran it, on every step (older games didn't note it, so just "Storyteller").
  const storytellerName = useGameStore((s) =>
    s.state?.id === gameId ? (s.state.storyteller?.name ?? '') : '',
  );
  const open = useGameStore((s) => s.open);
  const back = useNavigation((s) => s.back);
  const [missing, setMissing] = useState(false);
  const [index, setIndex] = useState(0);
  const [list, setList] = useState(false);
  const [deleting, setDeleting] = useState<PlayedGame | null>(null);
  const close = useGameStore((s) => s.close);
  const forgetGame = useNavigation((s) => s.forgetGame);

  useEffect(() => {
    if (game) return;
    let cancelled = false;
    void open(gameId).then((found) => {
      if (!cancelled && !found) setMissing(true);
    });
    return () => {
      cancelled = true;
    };
  }, [game, gameId, open]);

  const recap = useMemo(
    () => (game ? gameRecap(game.events, getScript(game.scriptId)) : []),
    [game],
  );

  const header = (
    <header className="screen-header">
      <button className="back-button" onClick={back} aria-label="Back">
        ‹
      </button>
      <h1 className="grow">Game review</h1>
      {recap.length > 0 && (
        <button onClick={() => setList((v) => !v)}>{list ? 'Step' : 'List'}</button>
      )}
    </header>
  );

  if (missing || (game && recap.length === 0)) {
    return (
      <main className="screen">
        {header}
        <p className="card">
          {missing ? "This game isn't on this device any more." : 'Nothing to review yet.'}
        </p>
      </main>
    );
  }
  if (!game) {
    return (
      <main className="screen">
        {header}
        <p className="muted">Loading…</p>
      </main>
    );
  }

  if (list) {
    return (
      <main className="screen">
        {header}
        {recap.map((entry, i) => (
          <div key={i}>
            {(i === 0 || phaseLabel(recap[i - 1]!.phase) !== phaseLabel(entry.phase)) && (
              <h2 className="section-title">{phaseLabel(entry.phase)}</h2>
            )}
            <button
              className="list-button card"
              style={{ textAlign: 'left', alignItems: 'flex-start', fontWeight: 400 }}
              onClick={() => {
                setIndex(i);
                setList(false);
              }}
            >
              <span className="action-text">
                <strong>{entry.title}</strong>
                <span>{entry.lines.join(' ')}</span>
              </span>
            </button>
          </div>
        ))}
        {/* Just looking (no password): nothing can be deleted. */}
        {!viewingOnly() && (
          <button className="danger-text" onClick={() => setDeleting(finishedGame(game))}>
            Delete this game
          </button>
        )}
        {deleting && (
          <DeleteGameSheet
            game={deleting}
            onClose={() => setDeleting(null)}
            onDelete={() => {
              setDeleting(null);
              void deleteGame(gameId).then(() => {
                close();
                forgetGame(gameId);
              });
            }}
          />
        )}
      </main>
    );
  }

  const current = Math.min(index, recap.length - 1);
  const entry = recap[current]!;
  return (
    <main className="screen">
      {header}
      <div className="muted" style={{ fontSize: '0.9rem' }}>
        {phaseLabel(entry.phase)} · {current + 1} of {recap.length}
      </div>
      <div className="progress-bar" aria-hidden="true">
        <span style={{ width: `${((current + 1) / recap.length) * 100}%` }} />
      </div>
      <EntryCard entry={entry} />
      <GrimoireView
        state={entry.state}
        storytellerName={storytellerName}
        bluffs={entry.title === 'The grimoire' ? 'show' : 'none'}
        seat={(p) => (entry.playerIds.includes(p.id) ? { ring: 'actor' } : {})}
      />
      <div className="sticky-actions" style={{ flexDirection: 'row' }}>
        <button
          className="grow"
          onClick={() => setIndex(current - 1)}
          disabled={current === 0}
          style={{ opacity: current === 0 ? 0.4 : 1 }}
        >
          Back
        </button>
        <button
          className="grow primary"
          onClick={() => setIndex(current + 1)}
          disabled={current === recap.length - 1}
          style={{ opacity: current === recap.length - 1 ? 0.4 : 1 }}
        >
          Next
        </button>
      </div>
    </main>
  );
}

function EntryCard({ entry }: { entry: RecapEntry }) {
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="row">
        {entry.characterId && (
          <CharacterToken character={getCharacter(entry.characterId)} size={44} />
        )}
        <h2 className="grow" style={{ fontSize: '1.2rem' }}>
          {entry.title}
        </h2>
      </div>
      {entry.lines.map((line, i) => (
        <p key={i} style={{ margin: 0 }}>
          <RichText text={line} state={entry.state} terms />
        </p>
      ))}
      {entry.note && (
        <p className="notice warning">
          <RichText text={entry.note} state={entry.state} terms />
        </p>
      )}
    </section>
  );
}

function phaseLabel(phase: Phase): string {
  if (phase.kind === 'setup') return 'Setup';
  return phase.kind === 'night' ? `Night ${phase.night}` : `Day ${phase.day}`;
}
