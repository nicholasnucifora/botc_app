import { useCallback, useEffect, useState } from 'react';
import type { HostInfo } from '../../../../server/protocol';
import { currentHost, fetchHosts, knownHost, rememberHost } from '../../../app/hosts';
import { useNavigation } from '../../../app/navigation';
import { problemWith } from '../../../app/sync';
import type { PlayedGame } from '../../../engine/history/stats';
import { GameSummary } from '../../components/GameSummary';
import { Sheet } from '../../components/Sheet';
import { PasswordForm } from '../HostPicker';

/**
 * For a game that was started with the wrong host: which one it was meant for, and that host's
 * password if this device doesn't have it. Then it's who was who there (see MoveScreen).
 */
export function MoveGameSheet({ game, onClose }: { game: PlayedGame; onClose: () => void }) {
  const navigate = useNavigation((s) => s.navigate);
  const [from] = useState(currentHost);
  const [hosts, setHosts] = useState<HostInfo[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState<HostInfo | null>(null);

  const load = useCallback(() => {
    fetchHosts().then(
      (list) => setHosts(list.filter((h) => h.id !== from?.id)),
      (err: unknown) => setProblem(problemWith(err)),
    );
  }, [from]);
  useEffect(load, [load]);

  const choose = (host: HostInfo, key = knownHost(host.id)?.key) => {
    if (!key) {
      setUnlocking(host);
      return;
    }
    rememberHost(host, key);
    onClose();
    navigate({ name: 'move', gameId: game.id, hostId: host.id });
  };

  if (unlocking) {
    return (
      <Sheet label={unlocking.name} onClose={onClose}>
        <h2>{unlocking.name}</h2>
        <p style={{ margin: 0 }}>To move a game there, this phone needs the password.</p>
        <PasswordForm host={unlocking} action="Next" onUnlocked={(key) => choose(unlocking, key)} />
        <button onClick={() => setUnlocking(null)}>Back</button>
      </Sheet>
    );
  }

  return (
    <Sheet label="Move this game" onClose={onClose}>
      <h2>Move this game</h2>
      <p style={{ margin: 0 }}>
        For a game that was started with the wrong host by mistake. It goes to the right one's
        previous games and stats, and leaves {from?.name ?? 'this phone'}.
      </p>
      <GameSummary game={game} />
      <h3 className="section-title" style={{ margin: '6px 0 0' }}>
        Which host was it meant for?
      </h3>
      {problem ? (
        <>
          <p className="notice warning">{problem}</p>
          <button
            onClick={() => {
              setProblem(null);
              load();
            }}
          >
            Try again
          </button>
        </>
      ) : hosts === null ? (
        <p className="muted">Loading…</p>
      ) : hosts.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>
          There isn't another one yet. To add one, tap {from ? 'Switch' : 'Set up a host'} at the
          top of the home screen.
        </p>
      ) : (
        <ul className="list">
          {hosts.map((host) => (
            <li key={host.id}>
              <button className="list-button" onClick={() => choose(host)}>
                <span>{host.name}</span>
                <span aria-hidden="true">›</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
