import type { ReactNode } from 'react';
import type { CharacterDef } from '../../data/schema';
import type { Alignment } from '../../engine/model/types';
import { CharacterToken } from './CharacterToken';

interface Props {
  character: CharacterDef;
  alignment?: Alignment | null;
  /** Extra line under the name, e.g. "Mia has this". */
  note?: ReactNode;
  /** Advice on the character, under its ability (the script's character list). */
  tip?: string;
  selected?: boolean;
  /** Not allowed here: greyed out and can't be picked. */
  disabled?: boolean;
  onClick?: () => void;
}

/** A character with its token, name and ability. A button when `onClick` is given. */
export function CharacterRow({
  character,
  alignment,
  note,
  tip,
  selected,
  disabled,
  onClick,
}: Props) {
  const content = (
    <>
      <CharacterToken character={character} alignment={alignment} size={52} />
      <span className="grow">
        <span style={{ display: 'block', fontWeight: 600 }}>{character.name}</span>
        {note && (
          <span style={{ display: 'block', fontSize: '0.85rem', color: 'var(--warn)' }}>
            {note}
          </span>
        )}
        <span className="ability" style={{ display: 'block' }}>
          {character.ability}
        </span>
        {tip && <span className="character-tip">{tip}</span>}
      </span>
    </>
  );
  const className = `character-row${selected ? ' selected' : ''}`;
  return onClick ? (
    <button type="button" className={className} disabled={disabled} onClick={onClick}>
      {content}
    </button>
  ) : (
    <div className={`${className} card`}>{content}</div>
  );
}
