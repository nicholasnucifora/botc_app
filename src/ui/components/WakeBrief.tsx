import type { ReactNode } from 'react';
import type { CharacterDef } from '../../data/schema';
import { getCharacter } from '../../data/characters';
import { alignmentOf } from '../../engine/selectors/players';
import type { PlayerState } from '../../engine/model/state';
import { Art } from './GuideControls';

export function WakeBrief({
  title,
  role,
  roleLabel = role.name,
  showAbility,
  portrait,
  neighbours,
  face,
}: {
  title: string;
  role: CharacterDef;
  roleLabel?: string;
  showAbility: boolean;
  portrait: ReactNode;
  neighbours: readonly PlayerState[];
  face: (player: PlayerState) => ReactNode;
}) {
  return (
    <div className="wake-brief">
      <div className="wake-title">
        {portrait}
        <h2 className="who">{title}</h2>
        <Art id={role.id} />
        <span className="wake-character">{roleLabel}</span>
      </div>
      {showAbility && <p>{role.ability}</p>}
      {neighbours.length > 0 && (
        <div className="neighbours" role="group" aria-label="Alive neighbours">
          {neighbours.map((n) => (
            <div key={n.id}>
              {face(n)}
              <span>
                {n.name}
                {n.characterId && (
                  <small className={alignmentOf(n) ?? undefined}>
                    <Art id={n.characterId} />
                    {getCharacter(n.characterId).name}
                  </small>
                )}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
