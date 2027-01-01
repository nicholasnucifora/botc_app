import { useState } from 'react';
import { InstallGuide } from '../ui/components/InstallGuide';
import type { Situations } from './sample';

// Keep both the phone's install choice and its browser prompt completely out of the studio.
export function InstallExample({ scene, site }: { scene: Situations['install']; site: string }) {
  const [opened, open] = useState(false);
  const [answer, choose] = useState<'done' | 'skipped' | null>(null);
  const apple = scene === 'current' || scene === 'messenger';
  const embedded = scene === 'messenger' || scene === 'androidMessenger';
  if (answer)
    return (
      <section className="install-guide">
        <h1>{answer === 'done' ? 'Setup complete' : 'Skipped'}</h1>
        <p className="install-intro">This preview hasn’t changed your phone.</p>
        <button
          className="install-cta"
          onClick={() => {
            open(false);
            choose(null);
          }}
        >
          Preview again
        </button>
      </section>
    );
  return (
    <InstallGuide
      key={String(opened)}
      phone={apple ? 'apple' : 'android'}
      site={site}
      embedded={embedded && !opened}
      install={scene === 'android' ? async () => true : undefined}
      onOpenExample={() => open(true)}
      onAnswer={choose}
    />
  );
}
