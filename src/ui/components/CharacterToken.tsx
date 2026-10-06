import { useState } from 'react';
import type { CharacterDef } from '../../data/schema';
import { startingAlignment, type Alignment } from '../../engine/model/types';

interface Props {
  character: CharacterDef;
  /** Which artwork to show. Defaults to the character's starting alignment. */
  alignment?: Alignment | null;
  /** Pixels, or any CSS length (e.g. "100%" to fill a seat). */
  size?: number | string;
  /** Zooms the art to fill more of the circle (the icons have padding): for small tokens. */
  tight?: boolean;
}

/** A round token with the character's official art, or a coloured initial if there's no icon. */
export function CharacterToken({ character, alignment, size = 48, tight = false }: Props) {
  const [failed, setFailed] = useState(false);
  const side = alignment ?? startingAlignment(character.team);
  const suffix = side === 'good' ? '_g' : side === 'evil' ? '_e' : '';
  const src = `${import.meta.env.BASE_URL}characters/${character.id}${suffix}.webp`;
  const style = { width: size, height: size };

  if (failed) {
    const isEvil = side === 'evil';
    return (
      <span
        className="token fallback"
        role="img"
        aria-label={character.name}
        style={{
          ...style,
          background: isEvil ? 'var(--evil-bg)' : 'var(--good-bg)',
          color: isEvil ? 'var(--evil)' : 'var(--good)',
        }}
      >
        {character.name.charAt(0)}
      </span>
    );
  }

  return (
    <span className={`token${tight ? ' tight' : ''}`} style={style}>
      <img src={src} alt={character.name} draggable={false} onError={() => setFailed(true)} />
    </span>
  );
}
