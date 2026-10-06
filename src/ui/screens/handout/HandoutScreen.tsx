import { useEffect, useMemo, useState } from 'react';
import { useGameStore } from '../../../app/gameStore';
import { handoutFor, useHandout, type HandoutState } from '../../../app/handout';
import { useNavigation } from '../../../app/navigation';
import { useSettings } from '../../../app/settings';
import { getCharacter } from '../../../data/characters';
import { getScript } from '../../../data/scripts';
import { handOutDraw, handOutTraveller, travellerTokensLeft } from '../../../engine/setup/handout';
import { CharacterToken } from '../../components/CharacterToken';
import { PlayerMode } from '../night/PlayerMode';
import { RoleSpinner } from './RoleSpinner';

/**
 * Handing out characters on the phone: players come up clockwise from the Storyteller, each taps
 * to see a character drawn from those left, hides it and hands the phone back. Optional: the
 * physical bag works just as well.
 */
export function HandoutScreen({ gameId }: { gameId: string }) {
  const loadedId = useGameStore((s) => s.state?.id);
  const open = useGameStore((s) => s.open);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (loadedId === gameId) return;
    let cancelled = false;
    void open(gameId).then((found) => {
      if (!cancelled && !found) setMissing(true);
    });
    return () => {
      cancelled = true;
    };
  }, [gameId, loadedId, open]);

  if (missing) {
    return (
      <main className="screen">
        <p className="card">This game isn't on this device any more.</p>
      </main>
    );
  }
  if (loadedId !== gameId) {
    return (
      <main className="screen">
        <p className="muted">Loading…</p>
      </main>
    );
  }
  return <Handout gameId={gameId} />;
}

function Handout({ gameId }: { gameId: string }) {
  const state = useGameStore((s) => s.state)!;
  const dispatch = useGameStore((s) => s.dispatch);
  const stored = useHandout((s) => s.progress);
  const save = useHandout((s) => s.set);
  const { replace, setLocked } = useNavigation();
  const storytellerName = useSettings((s) => s.storytellerName).trim() || 'the Storyteller';
  const revealStyle = useSettings((s) => s.revealStyle);
  const setRevealStyle = useSettings((s) => s.setRevealStyle);
  const [spun, setSpun] = useState(false);
  const progress = handoutFor(stored, gameId);
  const { seat, stage } = progress;
  const seats = state.seats;
  const player = state.players[seats[seat] ?? ''];
  const set = (patch: Partial<HandoutState>) => save({ ...progress, ...patch });

  // Every character on the script except the Drunk (whom nobody is ever shown), in or out of
  // play, so the spinner gives nothing away.
  const spinChoices = useMemo(
    () =>
      getScript(state.scriptId)
        .characterIds.filter((id) => id !== 'drunk')
        .map(getCharacter),
    [state.scriptId],
  );

  const locked = stage === 'reveal' || stage === 'shown' || stage === 'handback';
  useEffect(() => {
    setLocked(locked);
  }, [locked, setLocked]);
  useEffect(() => () => setLocked(false), [setLocked]);

  const toGrimoire = () => replace({ name: 'setup', gameId, step: 'grimoire' });
  /** After someone's had their turn: the next seat, or done. */
  const next = () => {
    setSpun(false);
    set(
      seat + 1 < seats.length
        ? { seat: seat + 1, stage: 'reveal', again: false }
        : { stage: 'done', again: false },
    );
  };

  if (state.phase.kind !== 'setup') {
    return (
      <main className="screen">
        <p className="card">This game has started, so characters can't be handed out any more.</p>
        <button onClick={toGrimoire}>Back</button>
      </main>
    );
  }

  if (stage === 'reveal') {
    return (
      <PlayerMode
        title={`Seat ${seat + 1}`}
        message={progress.again ? 'Tap to see your character again' : 'Tap to see your character'}
        onStorytellerUnlock={() => set({ stage: 'menu' })}
        holdLabel="Storyteller: hold for options"
      >
        <button
          className="primary reveal-button"
          onClick={() => {
            if (!progress.again) {
              const events = handOutDraw(state, seat);
              if (events.length > 0) dispatch(...events);
            }
            setSpun(false);
            set({ stage: 'shown' });
          }}
        >
          Show me
        </button>
        <div className="muted" style={{ fontSize: '0.95rem' }}>
          Keep it secret: don't let anyone else see the screen.
        </div>
      </PlayerMode>
    );
  }

  if (stage === 'shown' && player?.believedCharacterId) {
    // The Drunk sees the Townsfolk they think they are.
    const character = getCharacter(player.believedCharacterId);
    const instant = revealStyle === 'instant' || progress.again;
    const ready = instant || spun;
    return (
      <PlayerMode
        title="You are"
        footer={
          ready && (
            <button
              className="primary"
              style={{ minHeight: 56 }}
              onClick={() => set({ stage: 'handback' })}
            >
              Hide it
            </button>
          )
        }
      >
        {instant ? (
          <div className="role-spinner landed">
            <CharacterToken character={character} size={170} />
            <div className="player-name-big">{character.name}</div>
          </div>
        ) : (
          <RoleSpinner choices={spinChoices} target={character} onDone={() => setSpun(true)} />
        )}
        {ready && (
          <div className="player-message" style={{ fontSize: '1.05rem', maxWidth: 420 }}>
            {character.ability}
          </div>
        )}
      </PlayerMode>
    );
  }

  if (stage === 'shown' || stage === 'handback') {
    return (
      <PlayerMode onStorytellerUnlock={next} holdLabel="Storyteller: hold for the next player">
        <div className="player-message">Thank you.</div>
        <div className="player-message" style={{ color: 'var(--text-muted)' }}>
          Hand the phone back to the Storyteller.
        </div>
      </PlayerMode>
    );
  }

  if (stage === 'done') {
    return (
      <main className="screen">
        <header className="screen-header">
          <h1 className="grow">Characters handed out</h1>
        </header>
        <p className="card" style={{ margin: 0 }}>
          Everyone has a character, and each one is already at the right seat (seat 1 is the first
          clockwise from {storytellerName}).
        </p>
        <p className="notice info">
          Next, on the Grimoire, use <strong>Move people</strong> to put each name where that person
          really sits. The characters stay put.
        </p>
        <button
          className="primary"
          onClick={() => {
            save(null);
            toGrimoire();
          }}
        >
          Go to the Grimoire
        </button>
      </main>
    );
  }

  // The Storyteller's options for the next seat.
  const travellersLeft = travellerTokensLeft(state, seat);
  return (
    <main className="screen">
      <header className="screen-header">
        <button className="back-button" onClick={toGrimoire} aria-label="Back">
          ‹
        </button>
        <h1 className="grow">Hand out characters</h1>
      </header>
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div className="muted">
          Seat {seat + 1} of {seats.length}
        </div>
        <strong style={{ fontSize: '1.3rem' }}>Next: the player in seat {seat + 1}</strong>
        <span className="muted" style={{ fontSize: '0.9rem' }}>
          Players come up clockwise from {storytellerName}. Each taps to see a character drawn from
          the ones left, then hides it.
          {player ? ` (${player.name} is in seat ${seat + 1} in the app for now.)` : ''}
        </span>
      </section>
      <div className="segmented" role="group" aria-label="How the character appears">
        <button aria-pressed={revealStyle === 'spin'} onClick={() => setRevealStyle('spin')}>
          Spin
        </button>
        <button aria-pressed={revealStyle === 'instant'} onClick={() => setRevealStyle('instant')}>
          Instant
        </button>
      </div>
      <button
        className="primary"
        onClick={() => set({ stage: 'reveal', again: false })}
        style={{ minHeight: 56 }}
      >
        Hand the phone to seat {seat + 1}
      </button>
      {travellersLeft > 0 && (
        <button
          onClick={() => {
            const events = handOutTraveller(state, seat);
            if (events.length > 0) dispatch(...events);
            set(
              seat + 1 < seats.length
                ? { seat: seat + 1, stage: 'menu', again: false }
                : { stage: 'done', again: false },
            );
          }}
        >
          A Traveller sits here: skip (they choose a Traveller)
        </button>
      )}
      {seat > 0 && (
        <button onClick={() => set({ seat: seat - 1, stage: 'reveal', again: true })}>
          Show seat {seat} their character again
        </button>
      )}
      <button onClick={toGrimoire}>Stop for now</button>
    </main>
  );
}
