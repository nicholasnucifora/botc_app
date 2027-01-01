import { DesignSwitch } from '../../components/DesignSwitch';
import { useEffect, useMemo, useState } from 'react';
import { useFriends } from '../../../app/friends';
import { formatTimeOfDay, gameStart } from '../../../app/gameLog';
import { knownHost, rememberHost, type KnownHost } from '../../../app/hosts';
import type { Move } from '../../../app/moveGame';
import { useNavigation } from '../../../app/navigation';
import { moveGameTo, playersOf } from '../../../app/otherHost';
import type { Friend } from '../../../app/persistence/db';
import type { SavedGame } from '../../../app/persistence/saveFormat';
import { passwordChanged, problemWith } from '../../../app/sync';
import { replay } from '../../../engine/reducer';
import { Sheet } from '../../components/Sheet';
import { useRecap } from '../game/useRecap';
import { PasswordForm } from '../HostPicker';
import { Matching } from './Matching';

/**
 * Moving a game to the host it was meant for. The other host has its own list of players, so first
 * everyone in the game is found on it: two lists can each have a Michael who isn't the same one.
 */
export function MoveScreen({ gameId, hostId }: { gameId: string; hostId: string }) {
  const back = useNavigation((s) => s.back);
  const { game, missing, entries } = useRecap(gameId);
  const ours = useFriends((s) => s.friends);
  const loadOurs = useFriends((s) => s.load);
  const [to, setTo] = useState(() => knownHost(hostId));
  const [theirs, setTheirs] = useState<Friend[] | null>(null);
  const [problem, setProblem] = useState<unknown>(null);
  const [moving, setMoving] = useState(false);
  const end = useMemo(() => game && replay(game.events.map((e) => e.event)), [game]);

  useEffect(() => {
    if (ours === null) void loadOurs();
  }, [ours, loadOurs]);
  // Again after a new password, which makes it a different `to`.
  useEffect(() => {
    if (to) playersOf(to).then(setTheirs, setProblem);
  }, [to]);

  const move = async (host: KnownHost, who: Omit<Move, 'game'>) => {
    setMoving(true);
    setProblem(null);
    try {
      await moveGameTo(host, { game: game!, ...who });
      // Back to the previous games, where it says so (see MovedSheet).
      if (useNavigation.getState().stack.at(-1)?.name === 'move') back();
    } catch (err) {
      setProblem(err);
      setMoving(false);
    }
  };

  const start = entries[0]?.state;
  const locked = passwordChanged(problem);
  return (
    <main className="screen move-screen">
      <header className="screen-header">
        <button className="back-button" onClick={back} aria-label="Back">
          ‹
        </button>
        <div className="grow">
          <h1>Who was who?</h1>
          {to && (
            <p className="move-under">
              <span>
                Moving to <strong>{to.name}</strong>
              </span>
              {game && <span>{whenPlayed(game)}</span>}
            </p>
          )}
        </div>
        <DesignSwitch />
      </header>
      {missing && !moving ? (
        <p className="card">This game isn't here any more. It's been moved or deleted.</p>
      ) : !to ? (
        <p className="card">This phone doesn't have that host's password any more.</p>
      ) : game && start && end && ours && theirs ? (
        <Matching
          start={start}
          end={end}
          ours={ours}
          theirs={theirs}
          to={to.name}
          moving={moving}
          problem={problem === null || locked ? null : problemWith(problem)}
          onMove={(who) => void move(to, who)}
        />
      ) : problem === null || locked ? (
        <p className="muted">{moving ? 'Moving…' : `Getting the players at ${to.name}…`}</p>
      ) : (
        <>
          <p className="notice warning">{problemWith(problem)}</p>
          <button
            onClick={() => {
              setProblem(null);
              setTo({ ...to });
            }}
          >
            Try again
          </button>
        </>
      )}
      {to && locked && (
        <Sheet label={to.name} onClose={back}>
          <h2>{to.name}</h2>
          <p style={{ margin: 0 }}>Its password has changed since this phone was last there.</p>
          <PasswordForm
            host={to}
            action="Next"
            onUnlocked={(key) => {
              const protectedHost = { ...to, open: false };
              rememberHost(protectedHost, key);
              setProblem(null);
              setTo({ ...protectedHost, key });
            }}
          />
        </Sheet>
      )}
    </main>
  );
}

/** "Sat 12 Dec, 7:42 pm". */
function whenPlayed(game: SavedGame): string {
  const at = gameStart(game) ?? Date.parse(game.createdAt);
  const day = new Date(at).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  return `${day}, ${formatTimeOfDay(at)}`;
}
