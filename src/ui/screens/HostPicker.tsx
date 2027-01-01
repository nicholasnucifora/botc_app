import { HomeResources } from '../components/HomeResources';
import { usePageLayout } from '../hooks/usePageLayout';
import { PageHeading } from '../components/PageLayouts';
import { SessionScene } from '../components/SessionScene';
import { AppearanceSettings } from './SettingsScreen';
import { useNavigation } from '../../app/navigation';
import { useRedesign } from '../redesign';
import { HomeTools } from '../components/UpdateBanner';
import { DesignSwitch } from '../components/DesignSwitch';
import { Icon } from '../components/LineIcon';
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type { HostInfo } from '../../../server/protocol';
import {
  createHost,
  enterHost,
  fetchHosts,
  knownHost,
  knownHosts,
  hasDeviceData,
  deviceDataAlreadyCopied,
  unlockHost,
  stayOnThisPhone,
  viewHost,
} from '../../app/hosts';
import { problemWith } from '../../app/sync';

type View = { name: 'list' } | { name: 'unlock'; host: HostInfo } | { name: 'create' };

/**
 * A location has its own players and games. Only a Storyteller needs the password.
 */
export function HostPicker() {
  const { modern, layout, picker } = usePageLayout('locations');
  const [hosts, setHosts] = useState<HostInfo[] | null>(null);
  const [unreachable, setUnreachable] = useState(false);
  const [localData, setLocalData] = useState(false);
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
    void hasDeviceData().then(setLocalData);
  }, [load]);

  const choose = (host: HostInfo) => {
    // A guest who comes back to the picker can choose to sign in this time.
    const known = knownHost(host.id);
    if (known?.key) enterHost(host, known.key);
    else setView({ name: 'unlock', host });
  };
  const toList = () => setView({ name: 'list' });

  if (view.name === 'unlock') {
    return (
      <UnlockView
        host={view.host}
        onBack={toList}
        onUnlocked={(key) => enterHost(view.host, key)}
      />
    );
  }
  if (view.name === 'create') {
    return <CreateView onBack={toList} />;
  }

  return (
    <main
      className={modern ? 'screen redesigned design-home gateway' : 'screen'}
      data-layout={layout}
    >
      {modern ? (
        <>
          <PageHeading title="The Grim Hour" />
          {picker}
        </>
      ) : (
        <>
          <header className="screen-header">
            <img src={`${import.meta.env.BASE_URL}ruby.svg`} alt="" width={48} height={48} />
            <div className="grow home-title">
              <h1>The Grim Hour</h1>
              <p className="muted" style={{ margin: 0 }}>
                Blood on the Clocktower companion
              </p>
            </div>
            <DesignSwitch />
          </header>
          <HomeTools />
        </>
      )}

      <section className="location-list">
        {modern ? (
          <Arrival layout={layout} title="Choose a location" />
        ) : (
          <h2 className="section-title">Choose a location</h2>
        )}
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
                  {modern && <Icon name={layout === 'Rose' ? 'home' : 'pin'} size={21} />}
                  <span>{host.name}</span>
                  {modern ? <Icon name="next" size={18} /> : <span aria-hidden="true">›</span>}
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
          {!deviceDataAlreadyCopied() && (
            <button onClick={stayOnThisPhone}>Use this device only</button>
          )}
        </section>
      ) : (
        <button
          className={hosts?.length === 0 ? 'primary' : modern ? 'new-location' : undefined}
          onClick={() => setView({ name: 'create' })}
        >
          {modern && <Icon name="plus" size={17} />}Add a new host
        </button>
      )}

      {localData && !unreachable && (
        <button className="quiet-link" onClick={stayOnThisPhone}>
          Open data saved only on this device
        </button>
      )}
      {modern && <HomeResources />}
    </main>
  );
}

function Arrival({ layout, title }: { layout: string | undefined; title: string }) {
  return (
    <div className="arrival">
      {layout === 'Vigil' && <SessionScene next={false} />}
      <h2>{title}</h2>
    </div>
  );
}

export function WelcomeSettings() {
  const back = useNavigation((s) => s.back);
  return (
    <Page title="Settings" onBack={back}>
      <AppearanceSettings welcome />
    </Page>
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
  const modern = useRedesign();
  return (
    <main className={modern ? 'screen redesigned design-home gateway' : 'screen'}>
      {modern ? (
        <PageHeading title={title} back={onBack} />
      ) : (
        <header className="screen-header">
          <button className="back-button" onClick={onBack} aria-label="Back">
            ‹
          </button>
          <h1 className="grow">{title}</h1>
          <DesignSwitch />
        </header>
      )}
      {children}
    </main>
  );
}

/** Make the choice before showing a password field or opening either Home. */
export function UnlockView({
  host,
  onBack,
  onUnlocked,
}: {
  host: HostInfo;
  onBack: () => void;
  onUnlocked: (key: string) => void;
}) {
  const { modern, layout, picker } = usePageLayout('join');
  const [signingIn, setSigningIn] = useState(false);
  return (
    <Page title={host.name} onBack={signingIn ? () => setSigningIn(false) : onBack}>
      {signingIn ? (
        <PasswordForm host={host} action="Sign in as Storyteller" onUnlocked={onUnlocked} />
      ) : (
        <>
          {picker}
          <section className="join-location" data-layout={layout}>
            {modern ? (
              <Arrival title="How are you joining?" layout={layout} />
            ) : (
              <h2>How are you joining?</h2>
            )}
            <p className="muted" id="player-access">
              See who’s coming, update your RSVP and browse stats and past games. No password
              needed.
            </p>
            <button
              className="primary"
              aria-describedby="player-access"
              onClick={() => viewHost(host)}
            >
              <Icon name="people" /> Join as a player <Icon name="arrow" size={17} />
            </button>
            <button className="quiet-link" onClick={() => setSigningIn(true)}>
              <Icon name="book" size={17} /> Sign in as Storyteller
            </button>
          </section>
          {modern && <HomeResources />}
        </>
      )}
    </Page>
  );
}

/** The host's password, with its reminder. */
export function PasswordForm({
  host,
  onUnlocked,
  action = 'Open',
}: {
  host: HostInfo;
  onUnlocked: (key: string) => void;
  /** What the button says. */
  action?: string;
}) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setProblem(null);
    unlockHost(host.id, password).then(
      (key) => {
        // Back may have returned the player to the role choice before the reply arrived.
        if (form.isConnected) onUnlocked(key);
      },
      (err: unknown) => {
        setBusy(false);
        setProblem(problemWith(err));
      },
    );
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
        {action}
      </button>
    </form>
  );
}

function CreateView({ onBack }: { onBack: () => void }) {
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
      .then(({ host, key }) => enterHost(host, key))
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
        {problem && <p className="notice warning">{problem}</p>}
        <button className="primary" disabled={busy || !ready}>
          Create
        </button>
      </form>
    </Page>
  );
}
