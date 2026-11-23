import type { ReactNode } from 'react';
import type { CharacterDef } from '../../data/schema';
import type { Alignment } from '../../engine/model/types';
import { CharacterToken } from './CharacterToken';
import { TermText } from './Terms';

interface Props {
  character: CharacterDef;
  alignment?: Alignment | null;
  /** Extra line under the name, e.g. "Mia has this". */
  note?: ReactNode;
  /** Advice on the character, under its ability (the script's character list). */
  tip?: string;
  selected?: boolean;
  onClick?: () => void;
}

/** A character with its token, name and ability. A button when `onClick` is given. */
export function CharacterRow({ character, alignment, note, tip, selected, onClick }: Props) {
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
          <TermText text={character.ability} scope="ability" />
        </span>
        {tip && (
          <span className="character-tip">
            <TermText text={tip} scope="app" />
          </span>
        )}
      </span>
    </>
  );
  const className = `character-row${selected ? ' selected' : ''}`;
  return onClick ? (
    <button type="button" className={className} onClick={onClick}>
      {content}
    </button>
  ) : (
    <div className={`${className} card`}>{content}</div>
  );
}
