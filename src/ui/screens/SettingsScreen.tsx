import { DesignSwitch } from '../components/DesignSwitch';
import { useState, type FormEvent } from 'react';
import { readTheme, saveTheme } from '../../app/appearance';
import { timeUpAlert, unlockAudio } from '../../app/alerts';
import {
  currentHost,
  leaveHost,
  logOut,
  rememberHost,
  updateHost,
  type KnownHost,
} from '../../app/hosts';
import { useNavigation } from '../../app/navigation';
import { useSettings } from '../../app/settings';
import { problemWith } from '../../app/sync';
import { discussionMs, formatClock, nominationsMs, type TimerSettings } from '../../app/timing';

export function AppearanceSettings({ welcome = false }: { welcome?: boolean }) {
  const [theme, select] = useState(readTheme);
  return (
    <section className="card settings-group">
      <h2>Appearance</h2>
      <div className="segmented" role="group" aria-label="Appearance">
        {(['dark', 'light'] as const).map((value) => (
          <button
            key={value}
            aria-pressed={theme === value}
            onClick={() => {
              saveTheme(value);
              select(value);
            }}
          >
            {value === 'dark' ? 'Dark' : 'Light'}
          </button>
        ))}
      </div>
      <p className="script-hint">
        {welcome
          ? 'For the welcome screen and guide on this device. Each location keeps its own appearance.'
          : 'For this location on this device. Private player screens stay dark.'}
      </p>
    </section>
  );
}

export function SettingsScreen() {
  const back = useNavigation((s) => s.back);
  const timer = useSettings((s) => s.timer);
  const setTimer = useSettings((s) => s.setTimer);
  const set = (patch: Partial<TimerSettings>) => setTimer({ ...timer, ...patch });

  const examples = [6, 9, 12].map(
    (alive) =>
      `${alive} alive: ${formatClock(discussionMs({ ...timer, discussion: { ...timer.discussion, mode: 'auto' } }, alive, 2))}`,
  );

  return (
    <main className="screen">
      <header className="screen-header">
        <button className="back-button" onClick={back} aria-label="Back">
          ‹
        </button>
        <h1>Settings</h1>
        <DesignSwitch />
      </header>

      <AppearanceSettings />
      <HostSettings />

      <section className="card settings-group">
        <h2 style={{ fontSize: '1.1rem' }}>Day timer</h2>
        <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
          Starts by itself when the night ends. You can always add time or move on early.
        </p>

        <div>
          <div className="section-title">Discussion</div>
          <div className="segmented" role="group" aria-label="Discussion length">
            <button
              aria-pressed={timer.discussion.mode === 'auto'}
              onClick={() => set({ discussion: { ...timer.discussion, mode: 'auto' } })}
            >
              Auto
            </button>
            <button
              aria-pressed={timer.discussion.mode === 'fixed'}
              onClick={() => set({ discussion: { ...timer.discussion, mode: 'fixed' } })}
            >
              Fixed
            </button>
          </div>
          {timer.discussion.mode === 'auto' ? (
            <p className="muted" style={{ fontSize: '0.85rem' }}>
              2 min + 30 s per living player, +2 min on day 1 (3–12 min). {examples.join(' · ')}.
            </p>
          ) : (
            <Minutes
              value={timer.discussion.minutes}
              onChange={(minutes) => set({ discussion: { ...timer.discussion, minutes } })}
            />
          )}
        </div>

        <div>
          <div className="section-title">Nominations</div>
          <div className="segmented three" role="group" aria-label="Nominations length">
            {(['auto', 'fixed', 'off'] as const).map((mode) => (
              <button
                key={mode}
                aria-pressed={timer.nominations.mode === mode}
                onClick={() => set({ nominations: { ...timer.nominations, mode } })}
              >
                {mode === 'auto' ? 'Auto' : mode === 'fixed' ? 'Fixed' : 'Off'}
              </button>
            ))}
          </div>
          {timer.nominations.mode === 'auto' && (
            <p className="muted" style={{ fontSize: '0.85rem' }}>
              1 min + 20 s per living player (2–6 min). 9 alive:{' '}
              {formatClock(nominationsMs(timer, 9) ?? 0)}.
            </p>
          )}
          {timer.nominations.mode === 'fixed' && (
            <Minutes
              value={timer.nominations.minutes}
              onChange={(minutes) => set({ nominations: { ...timer.nominations, minutes } })}
            />
          )}
        </div>

        <div>
          <div className="section-title">Timed nomination (each side)</div>
          <Minutes
            value={timer.speechMinutes}
            onChange={(speechMinutes) => set({ speechMinutes, speechMinutesChosen: true })}
          />
        </div>

        <Toggle
          label="Warn me 1 minute before"
          checked={timer.warnOneMinute}
          onChange={(warnOneMinute) => set({ warnOneMinute })}
        />
        <Toggle label="Sound" checked={timer.sound} onChange={(sound) => set({ sound })} />
        <Toggle label="Vibrate" checked={timer.vibrate} onChange={(vibrate) => set({ vibrate })} />
        <button
          onClick={() => {
            unlockAudio();
            timeUpAlert(timer);
          }}
        >
          Test the alert
        </button>
      </section>
    </main>
  );
}

/** The host's name, reminder and password. */
function HostSettings() {
  const [host, setHost] = useState(currentHost);
  const [editing, setEditing] = useState(false);

  if (!host) {
    return (
      <section className="card settings-group">
        <h2 style={{ fontSize: '1.1rem' }}>Host</h2>
        <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
          Games here stay on this device. To move a finished game, open Previous games and choose
          Move.
        </p>
        <button onClick={leaveHost}>Switch host</button>
      </section>
    );
  }
  return (
    <section className="card settings-group">
      <h2 style={{ fontSize: '1.1rem' }}>Host</h2>
      {editing ? (
        <EditHost
          host={host}
          onDone={(updated) => {
            if (updated) setHost(updated);
            setEditing(false);
          }}
        />
      ) : (
        <>
          <div>
            <strong>{host.name}</strong>
            <div className="muted" style={{ fontSize: '0.9rem' }}>
              Reminder: {host.hint}
            </div>
          </div>
          <button onClick={() => setEditing(true)}>Change name, password or reminder</button>
          {host.key && (
            <>
              <button onClick={logOut}>Log out</button>
              <p className="script-hint">
                This device will ask for the password next time you host here. Saved games stay on
                this device. Any pending backups will resume when you sign back in.
              </p>
            </>
          )}
        </>
      )}
    </section>
  );
}

function EditHost({
  host,
  onDone,
}: {
  host: KnownHost;
  onDone: (updated: KnownHost | null) => void;
}) {
  const [name, setName] = useState(host.name);
  const [hint, setHint] = useState(host.hint);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    updateHost(host.id, host.key, {
      name,
      hint,
      ...(password.trim() && { password }),
    }).then(
      (updated) => {
        rememberHost(updated.host, updated.key);
        onDone({ ...updated.host, key: updated.key });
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
        <span>Name</span>
        <input
          className="text-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          autoCapitalize="words"
          autoComplete="off"
        />
      </label>
      <label className="field">
        <span>New password</span>
        <input
          className="text-input"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Leave empty to keep it"
          maxLength={200}
          autoCapitalize="off"
          autoComplete="new-password"
        />
        <span className="field-note">
          Every other device will have to enter the new one. Don't use a password you use for
          anything else.
        </span>
      </label>
      <label className="field">
        <span>Reminder question</span>
        <input
          className="text-input"
          value={hint}
          onChange={(e) => setHint(e.target.value)}
          maxLength={200}
          autoComplete="off"
        />
      </label>
      {problem && <p className="notice warning">{problem}</p>}
      <div className="row">
        <button type="button" className="grow" onClick={() => onDone(null)}>
          Cancel
        </button>
        <button className="grow primary" disabled={busy || !name.trim() || !hint.trim()}>
          Save
        </button>
      </div>
    </form>
  );
}

function Minutes({ value, onChange }: { value: number; onChange: (minutes: number) => void }) {
  return (
    <div className="row" style={{ marginTop: 8 }}>
      <button
        className="icon-button"
        onClick={() => onChange(Math.max(1, value - 1))}
        aria-label="One minute less"
      >
        −
      </button>
      <strong className="grow" style={{ textAlign: 'center' }}>
        {value} min
      </strong>
      <button
        className="icon-button"
        onClick={() => onChange(Math.min(30, value + 1))}
        aria-label="One minute more"
      >
        +
      </button>
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="row">
      <span className="grow">{label}</span>
      <button
        className="switch"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
      />
    </div>
  );
}
