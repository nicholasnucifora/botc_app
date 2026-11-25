import { useState } from 'react';
import { isInstalled, promptInstall, useInstallPrompt } from '../../app/install';
import { thisPhone } from '../../app/keepAwake';
import { INSTALL } from '../../data/guide/install';

/**
 * How to put the app on this phone's home screen: an Install button where the browser offers one
 * (Chrome on Android), and the steps by hand for this phone (both kinds on a computer).
 */
export function InstallSteps() {
  const phone = thisPhone();
  const prompt = useInstallPrompt((s) => s.event);
  const [installed, setInstalled] = useState(false);
  if (isInstalled()) {
    return <p style={{ margin: 0 }}>You’re using it as an app already: nothing to do.</p>;
  }
  if (installed) {
    return (
      <p style={{ margin: 0 }}>
        <strong>Installed.</strong> Open it from the new icon on your home screen.
      </p>
    );
  }
  return (
    <div className="install-steps">
      <p className="muted" style={{ margin: 0 }}>
        {INSTALL.why}
      </p>
      {prompt && (
        <button
          className="primary"
          onClick={() => {
            void promptInstall().then((done) => {
              if (done) setInstalled(true);
            });
          }}
        >
          Install the app
        </button>
      )}
      {phone !== 'apple' && (
        <Steps title={prompt ? 'Or by hand, on Android' : 'On Android'} steps={INSTALL.android} />
      )}
      {phone !== 'android' && <Steps title="On an iPhone" steps={INSTALL.apple} />}
      {phone !== 'android' && (
        <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
          {INSTALL.appleNote}
        </p>
      )}
      <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
        {INSTALL.other}
      </p>
    </div>
  );
}

function Steps({ title, steps }: { title: string; steps: readonly string[] }) {
  return (
    <section>
      <h3 className="section-title">{title}</h3>
      <ol className="install-list">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </section>
  );
}
