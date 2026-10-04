import { findCharacter } from '../../data/characters';
import type { PlayerState } from '../../engine/model/state';
import { alignmentOf, characterOf } from '../../engine/selectors/players';
import { CharacterToken } from './CharacterToken';
import type { SeatView } from './SeatCircle';

/**
 * How a player looks in the Storyteller's grimoire. The Drunk shows the Townsfolk they believe
 * they are, with a DRUNK badge. Travellers show their alignment.
 */
export function grimoireSeat(player: PlayerState, index: number): SeatView {
  const def = characterOf(player);
  const isDrunk = player.characterId === 'drunk';
  const believed =
    isDrunk && player.believedCharacterId ? findCharacter(player.believedCharacterId) : undefined;
  const shown = isDrunk ? (believed ?? def) : def;
  const alignment = alignmentOf(player);

  let badge;
  let description = def?.name;
  if (isDrunk) {
    badge = <span className="seat-badge drunk">DRUNK</span>;
    description = `Drunk${believed ? `, thinks they're the ${believed.name}` : ''}`;
  } else if (def?.team === 'traveller') {
    badge = alignment ? (
      <span className={`seat-badge ${alignment}`}>{alignment === 'good' ? 'GOOD' : 'EVIL'}</span>
    ) : undefined;
    description = `${def.name}, ${alignment ?? 'alignment not set'} Traveller`;
  }

  return {
    key: player.id,
    name: player.name,
    seatNumber: index + 1,
    token: shown ? (
      <CharacterToken character={shown} alignment={alignment} size="100%" />
    ) : undefined,
    badge,
    ...(description !== undefined && { description }),
  };
}

/** One-line description for lists, e.g. "Drunk (thinks they're the Monk)". */
export function characterSummary(player: PlayerState): string {
  const def = characterOf(player);
  if (!def) return 'No character';
  if (player.characterId === 'drunk') {
    const believed = player.believedCharacterId && findCharacter(player.believedCharacterId);
    return believed
      ? `Drunk (thinks they're the ${believed.name})`
      : 'Drunk (believed character not set)';
  }
  if (def.team === 'traveller') {
    return `${def.name} (${player.travellerAlignment ?? 'alignment not set'} Traveller)`;
  }
  return def.name;
}
