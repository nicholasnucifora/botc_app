import { timeUpAlert, unlockAudio } from '../../app/alerts';
import { useNavigation } from '../../app/navigation';
import { useSettings } from '../../app/settings';
import { discussionMs, formatClock, nominationsMs, type TimerSettings } from '../../app/timing';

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
      </header>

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
            onChange={(speechMinutes) => set({ speechMinutes })}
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
