import { getCharacter } from '../../data/characters';
import type { Team } from '../../data/schema';
import { CharacterToken } from './CharacterToken';

const TEAM_ORDER: readonly Team[] = ['demon', 'minion', 'outsider', 'townsfolk'];

/** A prepared bag's Demon bluffs, small, after the word "Bluffs" (nothing if there are none). */
export function BagBluffs({ characterIds }: { characterIds: readonly string[] }) {
  if (characterIds.length === 0) return null;
  const defs = characterIds.map(getCharacter);
  return (
    <span className="token-strip" aria-label={`Bluffs: ${defs.map((d) => d.name).join(', ')}`}>
      <span className="muted" style={{ fontSize: '0.85rem', marginRight: 4 }}>
        Bluffs
      </span>
      {defs.map((d) => (
        <CharacterToken key={d.id} character={d} size={24} tight />
      ))}
    </span>
  );
}

/** A bag's characters as a row of small tokens, evil first. */
export function BagTokens({ characterIds }: { characterIds: readonly string[] }) {
  const defs = characterIds
    .map(getCharacter)
    .filter((d) => TEAM_ORDER.includes(d.team))
    .sort((a, b) => TEAM_ORDER.indexOf(a.team) - TEAM_ORDER.indexOf(b.team));
  return (
    <span className="token-strip" aria-label={defs.map((d) => d.name).join(', ')}>
      {defs.map((d) => (
        <CharacterToken key={d.id} character={d} size={30} tight />
      ))}
    </span>
  );
}
