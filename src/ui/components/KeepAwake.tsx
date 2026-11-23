import { CAFFEINE_URL, STAYON_URL, type PhoneKind } from '../../app/keepAwake';
import { Sheet } from './Sheet';

/**
 * How to stop the phone's screen turning off during a game, for Android, iPhone, or both. The
 * app keeps it on itself at night and while the day's timer runs, but battery saving can stop
 * that, and with the screen off the timer can't sound its alarm.
 */
export function KeepAwakeTips({ phone }: { phone: PhoneKind }) {
  return (
    <>
      {phone !== 'apple' && (
        <div className="keep-awake">
          <strong>Android</strong>
          <span>
            Install{' '}
            <a href={CAFFEINE_URL} target="_blank" rel="noreferrer">
              Caffeine – Keep Screen On
            </a>{' '}
            from the Play Store, and switch it on before you start.
          </span>
        </div>
      )}
      {phone !== 'android' && (
        <div className="keep-awake">
          <strong>iPhone</strong>
          <span>
            Install{' '}
            <a href={STAYON_URL} target="_blank" rel="noreferrer">
              StayOn: Keep Screen Awake
            </a>{' '}
            (free) from the App Store, and switch it on from Control Center before you start. It
            needs iOS 18.6 or later, and Picture in Picture turned on (Settings → General → Picture
            in Picture).
          </span>
          <span className="muted">
            Or without an app: Settings → Display &amp; Brightness → Auto-Lock → Never, and change
            it back after the game. Low Power Mode sets Auto-Lock to 30 seconds, so keep that off.
          </span>
        </div>
      )}
    </>
  );
}

/**
 * Before a Storyteller's first game: keep the phone awake. "I've done that" means they don't
 * see it again; "Not now" carries on and asks next time.
 */
export function KeepAwakeSheet({
  name,
  phone,
  onDone,
  onMore,
  onCancel,
}: {
  name: string;
  phone: PhoneKind;
  onDone: (didIt: boolean) => void;
  /** To the About page, for the other kind of phone and more. */
  onMore: () => void;
  /** Closed without starting. */
  onCancel: () => void;
}) {
  return (
    <Sheet label="Keep your phone awake" onClose={onCancel}>
      <h2>Keep your phone awake</h2>
      <p className="muted" style={{ margin: 0 }}>
        {name}, before your first game: if the screen turns off, the timer can't sound its alarm and
        the grimoire hides itself.
      </p>
      <KeepAwakeTips phone={phone} />
      <button className="link-button" style={{ alignSelf: 'flex-start' }} onClick={onMore}>
        More in About
      </button>
      <button className="primary" onClick={() => onDone(true)}>
        Yes, I've done that
      </button>
      <button onClick={() => onDone(false)}>Not now</button>
    </Sheet>
  );
}
