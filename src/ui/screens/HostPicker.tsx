import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type { HostInfo } from '../../../server/protocol';
import {
  createHost,
  enterHost,
  fetchHosts,
  knownHost,
  knownHosts,
  legacyData,
  legacyDataMoved,
  unlockHost,
  stayOnThisPhone,
  viewHost,
  type LegacyData,
} from '../../app/hosts';
import { ApiError } from '../../app/sync';

type View =
  | { name: 'list' }
  | { name: 'unlock'; host: HostInfo }
  | { name: 'create' }
  /** This phone has older games: bring them into the host being opened? */
  | { name: 'bring'; host: HostInfo; hostKey: string };

/**
 * "Who's hosting?": the first thing on a device that hasn't chosen yet. Each host (a person or a
 * place) has its own games, players and stats, behind its own password.
 */
export function HostPicker() {
  const [hosts, setHosts] = useState<HostInfo[] | null>(null);
  const [unreachable, setUnreachable] = useState(false);
  const [legacy, setLegacy] = useState<LegacyData | null>(null);
  const [view, setView] = useState<View>({ name: 'list' });

  const load = useCallback(() => {
    void fetchHosts().then(
      (list) => {
        setHosts(list);
        setUnreachable(false);
      },
      () => {
        // No connection: the hosts this device has already been let into still work.
        setHosts(knownHosts());
        setUnreachable(true);
      },
    );
  }, []);

  useEffect(() => {
    load();
    void legacyData().then(setLegacy);
  }, [load]);

  const open = (host: HostInfo, key: string) => {
    if (legacy) setView({ name: 'bring', host, hostKey: key });
    else void enterHost(host, key);
  };
  const choose = (host: HostInfo) => {
    const known = knownHost(host.id);
    if (known?.key) open(host, known.key);
    // Only looked before: straight back in to look (the password can be given from there).
    else if (known?.viewOnly) viewHost(host);
    else setView({ name: 'unlock', host });
  };
  const toList = () => setView({ name: 'list' });

  if (view.name === 'unlock') {
    return (
      <UnlockView host={view.host} onBack={toList} onUnlocked={(key) => open(view.host, key)} />
    );
  }
  if (view.name === 'create') {
    return <CreateView legacy={legacy} onBack={toList} />;
  }
  if (view.name === 'bring') {
    return <BringView host={view.host} hostKey={view.hostKey} legacy={legacy!} onBack={toList} />;
  }

  return (
    <main className="screen">
      <header className="screen-header">
        <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" width={48} height={48} />
        <div>
          <h1>Storyteller</h1>
          <p className="muted" style={{ margin: 0 }}>
            Blood on the Clocktower companion
          </p>
        </div>
      </header>

      <section>
        <h2 className="section-title">Who's hosting?</h2>
        {hosts === null ? (
          <p className="muted">Loading…</p>
        ) : hosts.length === 0 && !unreachable ? (
          <p className="muted" style={{ margin: 0 }}>
            Nobody yet. Add the first host.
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
      </section>

      {unreachable ? (
        <section
          className="notice warning"
          style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
        >
          <span>
            Can't reach the internet, so this only shows hosts already used on this device.
          </span>
          <button onClick={load}>Try again</button>
          {!legacyDataMoved() && (
            <button onClick={stayOnThisPhone}>
              {legacy
                ? `Carry on with this phone's ${describeLegacy(legacy)} for now`
                : 'Use this phone for now'}
            </button>
          )}
        </section>
      ) : (
        <button
          className={hosts?.length === 0 ? 'primary' : undefined}
          onClick={() => setView({ name: 'create' })}
        >
          Add a new host
        </button>
      )}

      {legacy && !unreachable && (
        <p className="notice info">
          This phone has {describeLegacy(legacy)} saved. Add a new host or pick one, and you can
          bring them along so they're backed up.
        </p>
      )}
    </main>
  );
}

function Page({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack: () => void;
  children: ReactNode;
}) {
  return (
    <main className="screen">
      <header className="screen-header">
        <button className="back-button" onClick={onBack} aria-label="Back">
          ‹
        </button>
        <h1 className="grow">{title}</h1>
      </header>
      {children}
    </main>
  );
}

/** What went wrong, in words: the server's own message, or the connection. */
function problemWith(err: unknown): string {
  return err instanceof ApiError
    ? err.message
    : "Can't reach the internet. Try again once you're online.";
}

/**
 * Opening a host: with the password, as its Storyteller. Or without, just to look at its past
 * games and stats.
 */
function UnlockView({
  host,
  onBack,
  onUnlocked,
}: {
  host: HostInfo;
  onBack: () => void;
  onUnlocked: (key: string) => void;
}) {
  return (
    <Page title={host.name} onBack={onBack}>
      <PasswordForm host={host} onUnlocked={onUnlocked} />
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <strong>Not storytelling?</strong>
        <span className="muted" style={{ fontSize: '0.9rem' }}>
          Look at {host.name}'s past games and stats without the password. You can't change
          anything, start a game or see prepared bags.
        </span>
        <button onClick={() => viewHost(host)}>Just look</button>
      </section>
    </Page>
  );
}

/** The host's password, with its reminder. */
export function PasswordForm({
  host,
  onUnlocked,
}: {
  host: HostInfo;
  onUnlocked: (key: string) => void;
}) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    unlockHost(host.id, password).then(onUnlocked, (err: unknown) => {
      setBusy(false);
      setProblem(problemWith(err));
    });
  };

  return (
    <form className="form-stack" onSubmit={submit}>
      <label className="field">
        <span>Password</span>
        <input
          className="text-input"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus
          autoCapitalize="off"
          autoComplete="off"
          enterKeyHint="go"
        />
      </label>
      <p className="notice info">
        <strong>Reminder:</strong> {host.hint}
      </p>
      {problem && <p className="notice warning">{problem}</p>}
      <button className="primary" disabled={busy || !password.trim()}>
        Open
      </button>
    </form>
  );
}

function CreateView({ legacy, onBack }: { legacy: LegacyData | null; onBack: () => void }) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [hint, setHint] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const ready = name.trim() && password.trim() && hint.trim();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    createHost({ name, password, hint })
      .then(({ host, key }) => enterHost(host, key, { moveLegacyData: legacy !== null }))
      .catch((err: unknown) => {
        setBusy(false);
        setProblem(problemWith(err));
      });
  };

  return (
    <Page title="Add a new host" onBack={onBack}>
      <form className="form-stack" onSubmit={submit}>
        <label className="field">
          <span>Who or where is this?</span>
          <input
            className="text-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nick's house"
            maxLength={60}
            autoFocus
            autoCapitalize="words"
            autoComplete="off"
          />
        </label>
        <label className="field">
          <span>Password</span>
          <input
            className="text-input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            maxLength={200}
            autoCapitalize="off"
            autoComplete="new-password"
          />
          <span className="field-note">
            Anyone with this password can see, run and delete this host's games. Capitals don't
            matter. It's only lightly protected, so don't use one you use for anything else.
          </span>
        </label>
        <label className="field">
          <span>Reminder question</span>
          <input
            className="text-input"
            value={hint}
            onChange={(e) => setHint(e.target.value)}
            placeholder="What's the dog called?"
            maxLength={200}
            autoComplete="off"
          />
          <span className="field-note">
            In case someone forgets the password. Anyone using this site can read it.
          </span>
        </label>
        {legacy && (
          <p className="notice info">
            This phone's {describeLegacy(legacy)} will go into this host and be backed up.
          </p>
        )}
        {problem && <p className="notice warning">{problem}</p>}
        <button className="primary" disabled={busy || !ready}>
          Create
        </button>
      </form>
    </Page>
  );
}

function BringView({
  host,
  hostKey,
  legacy,
  onBack,
}: {
  host: HostInfo;
  hostKey: string;
  legacy: LegacyData;
  onBack: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const enter = (moveLegacyData: boolean) => {
    setBusy(true);
    void enterHost(host, hostKey, { moveLegacyData });
  };
  return (
    <Page title={host.name} onBack={onBack}>
      <p style={{ margin: 0 }}>
        This phone has {describeLegacy(legacy)} that aren't in a host yet. Add them to {host.name}?
      </p>
      <p className="muted" style={{ margin: 0 }}>
        They'd be backed up, and everyone using this host would see them.
      </p>
      <button className="primary" disabled={busy} onClick={() => enter(true)}>
        Yes, add them
      </button>
      <button disabled={busy} onClick={() => enter(false)}>
        No, leave them out
      </button>
    </Page>
  );
}

/** "12 games and 8 players". */
function describeLegacy({ games, friends, bags }: LegacyData): string {
  const counted = (n: number, one: string) => (n > 0 ? [`${n} ${one}${n === 1 ? '' : 's'}`] : []);
  const parts = [
    ...counted(games, 'game'),
    ...counted(friends, 'player'),
    ...counted(bags, 'prepared bag'),
  ];
  return parts.length > 1
    ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
    : (parts[0] ?? '');
}
