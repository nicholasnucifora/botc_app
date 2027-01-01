import { useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { RosterOverride } from '../app/friends';
import type { Friend } from '../app/persistence/db';
import { DesignOverride } from '../ui/redesign';
import { Face } from './People';
import { heights } from './sample';
import type { PlayerPick } from '../ui/screens/night/PlayerStage';
import type { StepEnv } from '../ui/screens/night/stepEnv';
import { playerExample, cast, type PlayerScene } from './playerExamples';
import { PlayerExample } from './PlayerExample';
import styles from './playerFrame.css?inline';

const names = [...cast, 'Robin', 'Ivy'];
type TrialProps = {
  scene: PlayerScene;
  look: 'new' | 'old' | 'both';
  next: () => void;
};

// Only the private side of a wake. Holding to continue takes you to the next
// sample, never to a real Storyteller screen or game.
function Trial({ scene, look, next, targets }: TrialProps & { targets: (HTMLElement | null)[] }) {
  const [sample] = useState(() => playerExample(scene));
  const [runner, update] = useState(sample.runner);
  const [pick, setPick] = useState<PlayerPick>({ selected: runner.choices, stage: 'players' });
  const env: StepEnv = {
    ...sample,
    runner,
    complete: next,
    set(patch) {
      if (patch.stage && patch.stage !== 'player' && patch.stage !== 'handback') return next();
      if (patch.stage === 'player')
        setPick({ selected: patch.choices ?? runner.choices, stage: 'players' });
      update((current) => ({ ...current, ...patch }));
    },
  };
  return targets.map(
    (target, i) =>
      target &&
      createPortal(
        <DesignOverride.Provider value={look === 'new' || i === 1}>
          <PlayerExample env={env} pick={[pick, setPick]} />
        </DesignOverride.Provider>,
        target,
        String(i),
      ),
  );
}

// Real viewports keep fixed handoffs, scrolling and media queries independent
// of the studio. Keep them mounted while stepping through examples.
const documentSource =
  '<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>' +
  styles +
  '</style></head><body></body></html>';
export default function PlayerGallery({
  scene,
  look,
  phone,
  next,
  revision,
}: TrialProps & { phone: number; revision: number }) {
  const [first, setFirst] = useState<HTMLElement | null>(null);
  const [second, setSecond] = useState<HTMLElement | null>(null);
  const [friends, setFriends] = useState<Friend[]>([]);
  const portraits = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const xml = new XMLSerializer();
    setFriends(
      names.map((name, i) => ({
        id: name,
        name,
        addedAt: '2025-01-01T00:00:00Z',
        active: true,
        photo: 'data:image/svg+xml,' + encodeURIComponent(xml.serializeToString(node.children[i]!)),
      })),
    );
  }, []);
  const both = look === 'both';
  return (
    <main
      className={'player-gallery' + (both ? ' side-by-side' : '') + (phone ? ' simulator' : '')}
      data-scene={scene}
    >
      <div hidden ref={portraits}>
        {names.map((name) => (
          <Face key={name} name={name} />
        ))}
      </div>
      <RosterOverride.Provider value={friends}>
        {(both ? [false, true] : [look === 'new']).map((modern, i) => (
          <figure key={i} style={phone ? { width: phone } : undefined}>
            {both && <figcaption>{modern ? 'New' : 'Old'}</figcaption>}
            <div style={phone ? { height: heights[phone] } : undefined}>
              <iframe
                title={(modern ? 'New' : 'Old') + ' player screen'}
                srcDoc={documentSource}
                onLoad={(e) =>
                  (i === 0 ? setFirst : setSecond)(e.currentTarget.contentDocument?.body ?? null)
                }
              />
            </div>
          </figure>
        ))}
        <Trial
          key={scene + revision}
          scene={scene}
          look={look}
          next={next}
          targets={both ? [first, second] : [first]}
        />
      </RosterOverride.Provider>
    </main>
  );
}
