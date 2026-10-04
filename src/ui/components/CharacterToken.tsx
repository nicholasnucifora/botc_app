import { useState } from 'react';
import type { CharacterDef } from '../../data/schema';
import { startingAlignment, type Alignment } from '../../engine/model/types';

interface Props {
  character: CharacterDef;
  /** Which artwork to show. Defaults to the character's starting alignment. */
  alignment?: Alignment;
  size?: number;
}

/** The character's official token art, falling back to a coloured initial if there's no icon. */
export function CharacterToken({ character, alignment, size = 48 }: Props) {
  const [failed, setFailed] = useState(false);
  const side = alignment ?? startingAlignment(character.team);
  const suffix = side === 'good' ? '_g' : side === 'evil' ? '_e' : '';
  const src = `${import.meta.env.BASE_URL}characters/${character.id}${suffix}.webp`;

  if (failed) {
    const isEvil = side === 'evil';
    return (
      <span
        aria-label={character.name}
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          fontWeight: 600,
          background: isEvil ? 'var(--evil-bg)' : 'var(--good-bg)',
          color: isEvil ? 'var(--evil)' : 'var(--good)',
        }}
      >
        {character.name.charAt(0)}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={character.name}
      width={size}
      height={size}
      style={{ flexShrink: 0 }}
      onError={() => setFailed(true)}
    />
  );
}
