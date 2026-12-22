import { getCharacter } from '../../data/characters';
import type { Team } from '../../data/schema';
import { CharacterToken } from './CharacterToken';

const TEAM_ORDER: readonly Team[] = ['demon', 'minion', 'outsider', 'townsfolk'];

/**
 * More of a prepared bag, small, after a word saying what they are (its Fabled & Loric, its
 * bluffs, its red herring). Nothing if there are none.
 */
export function LabelledTokens({
  label,
  characterIds,
}: {
  label: string;
  characterIds: readonly string[];
}) {
  if (characterIds.length === 0) return null;
  const defs = characterIds.map(getCharacter);
  return (
    <span className="token-strip" aria-label={`${label}: ${defs.map((d) => d.name).join(', ')}`}>
      <span className="muted" style={{ fontSize: '0.85rem', marginRight: 4 }}>
        {label}
      </span>
      {defs.map((d, i) => (
        <CharacterToken key={`${d.id}-${i}`} character={d} size={24} tight />
      ))}
    </span>
  );
}

/** A prepared bag's Fabled & Loric, bluffs and red herring, under its characters. */
export function BagExtras({
  storytellerCharacters,
  bluffs,
  redHerring,
}: {
  storytellerCharacters: readonly string[];
  bluffs: readonly string[];
  redHerring: string | null;
}) {
  return (
    <>
      <LabelledTokens label="Fabled & Loric" characterIds={storytellerCharacters} />
      <LabelledTokens label="Bluffs" characterIds={bluffs} />
      <LabelledTokens label="Red herring" characterIds={redHerring ? [redHerring] : []} />
    </>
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
      {defs.map((d, i) => (
        <CharacterToken key={`${d.id}-${i}`} character={d} size={30} tight />
      ))}
    </span>
  );
}
