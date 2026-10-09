import { findCharacter } from '../../data/characters';
import type { GameState, PlayerState } from '../../engine/model/state';
import { remindersOn } from '../../engine/selectors/status';
import { alignmentOf, characterOf } from '../../engine/selectors/players';
import { CharacterToken } from './CharacterToken';
import type { SeatView } from './SeatCircle';

/**
 * How a player looks in the Storyteller's grimoire. The Drunk shows the Townsfolk they believe
 * they are, with a DRUNK badge. Travellers show their alignment.
 */
export function grimoireSeat(player: PlayerState, index: number, state?: GameState): SeatView {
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
  } else if (player.alignmentOverride && alignment) {
    // Turned by an ability (Snake Charmer, Fang Gu): not the token's usual side.
    badge = (
      <span className={`seat-badge ${alignment}`}>{alignment === 'good' ? 'GOOD' : 'EVIL'}</span>
    );
    description = `${def?.name}, now ${alignment}`;
  }

  // Reminder tokens, like in a physical grimoire: what's affecting this player right now.
  const reminders = state
    ? [
        ...remindersOn(state, player.id).map((r) => ({
          key: r.id,
          label: r.label,
          characterId: r.sourceCharacterId,
        })),
        ...(state.redHerringId === player.id
          ? [{ key: 'red-herring', label: 'Red herring', characterId: 'fortuneteller' }]
          : []),
        ...(state.goodTwinId === player.id
          ? [{ key: 'twin', label: 'Twin', characterId: 'eviltwin' }]
          : []),
        ...(player.gainedAbility
          ? [
              {
                key: 'gained',
                label: `Is the ${findCharacter(player.gainedAbility)?.name ?? '?'}`,
                characterId: 'philosopher',
              },
            ]
          : []),
      ]
    : [];

  return {
    key: player.id,
    name: player.name,
    dead: !player.alive,
    ...(reminders.length > 0 && { reminders }),
    seatNumber: index + 1,
    token: shown ? (
      <CharacterToken character={shown} alignment={alignment} size="100%" />
    ) : undefined,
    badge,
    ...(description !== undefined && { description }),
  };
}
