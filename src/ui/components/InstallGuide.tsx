import { useState } from 'react';
import { HoldButton } from './HoldButton';

type Props = {
  phone: 'apple' | 'android';
  site: string;
  embedded: boolean;
  install?: () => Promise<boolean>;
  browserLink?: string;
  copy?: () => Promise<void>;
  onOpenExample?: () => void;
  onAnswer: (choice: 'done' | 'skipped') => void;
};

function InstallIcon({
  kind,
}: {
  kind: 'menu' | 'refresh' | 'share' | 'add' | 'dots' | 'sliders' | 'arrow' | 'copy' | 'download';
}) {
  const paths = {
    menu: 'M3 6h18M3 12h14M3 18h10',
    refresh: 'M13 2l4 4-4 4M17 6h-6a7.5 7.5 0 1 0 7.5 7.5',
    share: 'M8 4.8 12 1l4 3.8M12 1v13M7.5 9H4v13h16V9h-3.5',
    add: 'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3ZM7 12h10M12 7v10',
    dots: 'M12 5v.1M12 12v.1M12 19v.1',
    sliders:
      'M4 7h2m5 0h9M4 17h9m5 0h2M6 7a2.5 2.5 0 1 1 5 0 2.5 2.5 0 0 1-5 0m7 10a2.5 2.5 0 1 1 5 0 2.5 2.5 0 0 1-5 0',
    arrow: 'M5 19 19 5M7 5h12v12',
    copy: 'M9 8h11v13H9zM5 16H4V3h11v1',
    download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  };
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={kind === 'dots' ? 3.4 : 1.9}
    >
      <path d={paths[kind]} />
    </svg>
  );
}

// A static diagram. The controls people need to tap are in their browser.
function AddressBar({ apple, site }: { apple: boolean; site: string }) {
  return (
    <div aria-hidden="true" className={'install-diagram ' + (apple ? 'safari' : 'chrome')}>
      <div className="install-glass">
        <span>
          <InstallIcon kind={apple ? 'menu' : 'sliders'} />
        </span>
        <bdi>{new URL(site).host}</bdi>
        <span>
          <InstallIcon kind={apple ? 'refresh' : 'dots'} />
        </span>
      </div>
    </div>
  );
}

function BrowserActions({ phone, site, browserLink, copy, onOpenExample }: Props) {
  const browser = phone === 'apple' ? 'Safari' : 'Chrome';
  const [status, setStatus] = useState<'ready' | 'copied' | 'manual'>('ready');
  async function copySite() {
    try {
      if (!copy) return setStatus('manual');
      await copy();
      setStatus('copied');
    } catch {
      setStatus('manual');
    }
  }
  const open = (
    <>
      Open in {browser} <InstallIcon kind="arrow" />
    </>
  );
  return (
    <div className="install-browser">
      {onOpenExample ? (
        <button className="install-cta" onClick={onOpenExample}>
          {open}
        </button>
      ) : (
        browserLink && (
          <a className="install-cta" href={browserLink}>
            {open}
          </a>
        )
      )}
      <p>
        {browserLink || onOpenExample ? 'Still here? ' : ''}Copy the link and paste it into{' '}
        {browser}.
      </p>
      <button className="install-copy" onClick={() => void copySite()}>
        <InstallIcon kind="copy" />
        <span aria-live="polite">{status === 'copied' ? 'Link copied' : 'Copy link'}</span>
      </button>
      {status === 'manual' && (
        <label>
          Press and hold to copy
          <input type="text" value={site} readOnly onFocus={(e) => e.currentTarget.select()} />
        </label>
      )}
    </div>
  );
}

function MenuSteps(props: Props) {
  const apple = props.phone === 'apple';
  return (
    <>
      <ol className="install-path">
        <li>
          <p>
            {apple ? (
              <>
                In <strong>Safari</strong>, tap the menu on the left of the address bar.
              </>
            ) : (
              <>
                In <strong>Chrome</strong>, tap the three dots to the right of the address.
              </>
            )}
          </p>
          <AddressBar apple={apple} site={props.site} />
        </li>
        {apple ? (
          <>
            <li>
              <p>
                Scroll down and tap{' '}
                <strong>
                  <InstallIcon kind="share" /> Share
                </strong>
                .
              </p>
            </li>
            <li>
              <p>
                Scroll and tap{' '}
                <strong>
                  <InstallIcon kind="add" /> Add to Home Screen
                </strong>
                .
              </p>
              <p>
                Turn on <strong>Open as Web App</strong> if shown, then tap <strong>Add</strong>.
              </p>
            </li>
          </>
        ) : (
          <>
            <li>
              <p>
                Tap <strong>Install and create shortcut</strong> or{' '}
                <strong>Add to Home screen</strong>.
              </p>
            </li>
            <li>
              <p>
                Tap <strong>Install</strong> or <strong>Add</strong> to confirm.
              </p>
            </li>
          </>
        )}
      </ol>
      <details className="install-help">
        <summary>{apple ? 'Can’t find Share?' : 'Can’t find Install?'}</summary>
        {apple ? (
          <p>
            If{' '}
            <strong>
              <InstallIcon kind="share" /> Share
            </strong>{' '}
            is already in the toolbar, tap it directly. Otherwise check <strong>•••</strong>. If Add
            to Home Screen is missing, scroll to <strong>Edit Actions</strong>.
          </p>
        ) : (
          <p>
            Some versions of Chrome show <strong>Install app</strong> directly in the menu.
          </p>
        )}
        <p>Opened this link in Messenger or another app?</p>
        <BrowserActions {...props} />
      </details>
    </>
  );
}

export function InstallGuide(props: Props) {
  const { phone, embedded, install, onAnswer } = props;
  const [stage, setStage] = useState<'start' | 'waiting' | 'installed' | 'manual'>('start');
  const manual = stage === 'manual' || (stage === 'start' && !embedded && !install);
  const browser = phone === 'apple' ? 'Safari' : 'Chrome';
  async function ask() {
    if (!install) return;
    setStage('waiting');
    setStage((await install()) ? 'installed' : 'manual');
  }
  return (
    <section className="install-guide">
      <header>
        <div className="install-emblem">
          <img src={import.meta.env.BASE_URL + 'ruby.svg'} alt="" width={68} height={68} />
        </div>
        <h1>The Grim Hour</h1>
        <p>{stage === 'installed' ? 'Added to your Home Screen' : 'Add to your Home Screen'}</p>
      </header>
      {manual ? (
        <>
          <MenuSteps {...props} />
          {install && (
            <button className="install-text" onClick={() => setStage('start')}>
              Back to Install
            </button>
          )}
        </>
      ) : stage === 'installed' ? (
        <p className="install-intro" role="status">
          Tap the clock on your Home Screen to open The Grim Hour.
        </p>
      ) : embedded ? (
        <>
          <p className="install-intro">
            Open this page in <strong>{browser}</strong> to add The Grim Hour to your Home Screen.
          </p>
          <BrowserActions {...props} />
          <button className="install-text" onClick={() => setStage('manual')}>
            Show {browser} steps
          </button>
        </>
      ) : (
        <>
          <p className="install-intro">Tap Install, then confirm on your phone.</p>
          <button className="install-cta" disabled={stage === 'waiting'} onClick={() => void ask()}>
            <InstallIcon kind="download" /> Install The Grim Hour
          </button>
          <button className="install-text" onClick={() => setStage('manual')}>
            Show Chrome steps
          </button>
        </>
      )}
      {(manual || stage === 'installed') && (
        <button className="install-cta" onClick={() => onAnswer('done')}>
          {manual ? 'I’ve done that' : 'Continue'}
        </button>
      )}
      {stage !== 'installed' && (
        <HoldButton label="Hold to skip" onComplete={() => onAnswer('skipped')} />
      )}
    </section>
  );
}
