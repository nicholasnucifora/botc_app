import type { ReactNode } from 'react';
import { useRedesign } from '../redesign';
import { BagGuidance } from './BagFeedback';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { Script } from '../../data/scripts';
import { getCharacter } from '../../data/characters';
import { bagAdvice, type BagReview } from '../../engine/setup/bagAdvice';
import { CharacterToken } from './CharacterToken';
import { Sheet } from './Sheet';

export function BagAdvice({
  script,
  bag,
  children,
}: {
  script: Script;
  bag: BagReview;
  children?: ReactNode;
}) {
  const modern = useRedesign();
  const [open, show] = useState(false);
  const tips = bagAdvice(script, bag);
  if (modern) return <BagGuidance tips={tips}>{children}</BagGuidance>;
  if (!tips.length) return null;
  return (
    <>
      <button className="bag-tip" onClick={() => show(true)} aria-haspopup="dialog">
        <strong>{tips.length === 1 ? 'Bag tip' : tips.length + ' bag tips'}</strong>
        <span>{tips[0]!.title}</span>
        <span aria-hidden="true" className="count-arrow">
          ›
        </span>
      </button>
      {open &&
        createPortal(
          <Sheet label="Bag tips" onClose={() => show(false)}>
            <div className="row">
              <h2 className="grow">Bag tips</h2>
              <button className="primary" onClick={() => show(false)}>
                Done
              </button>
            </div>
            <p className="muted">Optional advice for this bag. You can keep your picks.</p>
            {tips.map((tip) => (
              <section className="bag-tip-detail" key={tip.title}>
                <div className="row">
                  <CharacterToken character={getCharacter(tip.roles[0]!)} size={36} />
                  <strong>{tip.title}</strong>
                </div>
                <p>{tip.why}</p>
              </section>
            ))}
          </Sheet>,
          document.body,
        )}
    </>
  );
}
