import { useState, type ReactNode } from 'react';
import { bluffIdeas } from '../../../engine/day/savantBluff';
import { HoldButton } from '../../components/HoldButton';
import { Icon } from '../../components/LineIcon';

export function SavantClues({
  person,
  lines,
  next,
  flip,
  finish,
  children,
}: {
  person: string;
  lines: { text: string; truth: boolean | null }[];
  next: (index: 0 | 1) => void;
  flip?: ((index: 0 | 1) => void) | undefined;
  finish?: (() => void) | undefined;
  children: ReactNode;
}) {
  return (
    <>
      <strong>Speak privately with {person}</strong>
      {children}
      {([0, 1] as const).map((i) => {
        const { truth, text } = lines[i]!;
        return (
          <div key={i} className="clue-slot">
            <div>
              <strong>{truth === null ? 'Idea ' + (i + 1) : truth ? 'True' : 'False'}</strong>
              {flip && (
                <button onClick={() => flip(i)}>Switch to {truth ? 'false' : 'true'}</button>
              )}
              <button aria-label={'Next idea for statement ' + (i + 1)} onClick={() => next(i)}>
                <Icon name="refresh" size={14} />
                Next idea
              </button>
            </div>
            <button className="clue-text" onClick={() => next(i)}>
              {text || 'No suggestions available'}
            </button>
          </div>
        );
      })}
      {finish && <HoldButton label={'Told ' + person + ' in person'} onComplete={finish} />}
    </>
  );
}

// Keep this separate from the real suggestions. The only input is public names.
export function BluffVisit({
  person,
  names,
  close,
  show,
}: {
  person: string;
  names: string[];
  close: () => void;
  show?: (lines: string[]) => void;
}) {
  const [ideas, setIdeas] = useState<string[]>([]);
  if (!ideas.length)
    return (
      <>
        <strong>{person} · Bluff visit</strong>
        <p>Only offer ideas if they ask. Keep their visit private.</p>
        <button className="secondary" onClick={() => setIdeas(bluffIdeas(names).slice(0, 2))}>
          They asked for bluff ideas
        </button>
        <button className="secondary" onClick={close}>
          Finish visit
        </button>
      </>
    );
  return (
    <>
      <SavantClues
        person={person}
        lines={ideas.map((text) => ({ truth: null, text }))}
        next={(index) => {
          const replacement = bluffIdeas(names).find((text) => !ideas.includes(text));
          if (replacement) setIdeas(ideas.map((text, i) => (i === index ? replacement : text)));
        }}
        finish={close}
      >
        <p>Bluff only · Invented ideas, never checked against this game.</p>
      </SavantClues>
      {show && <button onClick={() => show(ideas)}>Show {person}</button>}
    </>
  );
}
