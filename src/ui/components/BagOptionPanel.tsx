import { useState, type ReactNode } from 'react';
import { shuffle } from '../../engine/setup/randomDeal';
import { Icon } from './LineIcon';
import { Abilities } from './GuideControls';
import { TokenChoice } from './SheetChoices';
import type { CharacterChoice } from './CharacterGrid';

// Each section has independent visibility. Picking goes through the live editor so a
// Traveller still needs a seat and alignment, and locked setup rules stay locked.
export function BagOptionPanel({
  title,
  choices,
  pick,
  close,
  filters,
  children,
}: {
  title: string;
  choices: readonly CharacterChoice[];
  pick: (id: string) => void;
  close: () => void;
  filters?: ReactNode;
  children?: ReactNode;
}) {
  const [abilities, show] = useState(false);
  const [help, explain] = useState(false);
  const available = choices.filter((c) => !c.selected && !c.disabled);
  return (
    <div className="bag-option-panel">
      <div className="bag-option">
        <button onClick={close} aria-label={'Close ' + title} aria-expanded>
          <strong>{title}</strong>
          <Icon name="down" size={16} />
        </button>
        <button onClick={() => explain(!help)} aria-expanded={help} aria-label={'About ' + title}>
          <Icon name="info" size={16} />
        </button>
        <Abilities show={abilities} change={show} scope={title} />
        <button
          disabled={!available.length}
          onClick={() => {
            const c = shuffle(available)[0];
            if (c) pick(c.character.id);
          }}
        >
          Add random
        </button>
      </div>
      {help && (
        <p className="muted">
          {filters
            ? 'Fabled help the table run smoothly, like giving newcomers time to speak. Loric change the rules, like having two Storytellers. Neither takes a player seat.'
            : 'Travellers join as extra players. Choose who each one is for, then set their team privately.'}
        </p>
      )}
      {filters}
      <div className="script-sheet selectable">
        <div className={abilities ? 'role-list' : 'tokens'}>
          {choices.map((c) => (
            <TokenChoice
              key={c.character.id}
              id={c.character.id}
              abilities={abilities}
              selected={!!c.selected}
              disabled={!!c.disabled}
              note={c.note}
              onClick={() => pick(c.character.id)}
            />
          ))}
          {!choices.length && <p className="muted">No matches. Try another purpose.</p>}
        </div>
      </div>
      {children}
      <button className="option-done" onClick={close}>
        Done
      </button>
    </div>
  );
}
