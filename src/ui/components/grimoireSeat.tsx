import { goalMarker } from '../../engine/characters/storyteller/zenomancer';
import { stormCaught } from '../../engine/characters/storyteller/stormCatcher';
import { findCharacter } from '../../data/characters';
import { revolutionaryPair } from '../../engine/characters/storyteller/revolutionary';
import type { GameState, PlayerState } from '../../engine/model/state';
import { remindersOn } from '../../engine/selectors/status';
import { alignmentOf, characterOf } from '../../engine/selectors/players';
import { CharacterToken } from './CharacterToken';
import type { SeatReminder, SeatView } from './SeatCircle';

/** Reminder tokens, like in a physical grimoire: what's affecting this player right now. */
export function remindersFor(
  player: PlayerState,
  state: GameState,
  showGoals = false,
): SeatReminder[] {
  const goal = showGoals && goalMarker(state, player.id);
  return [
    ...remindersOn(state, player.id).map((r) => ({
      key: r.id,
      label: r.sourceCharacterId === 'fibbin' ? 'Fibbin used' : r.label,
      characterId: r.sourceCharacterId,
    })),
    ...(stormCaught(state, player)
      ? [{ key: 'stormcatcher', label: 'Stormcaught', characterId: 'stormcatcher' }]
      : []),
    ...(revolutionaryPair(state)?.includes(player.id)
      ? [{ key: 'revolutionary', label: 'Pair', characterId: 'revolutionary' }]
      : []),
    ...(state.redHerringId === player.id
      ? [{ key: 'red-herring', label: 'Red herring', characterId: 'fortuneteller' }]
      : []),
    ...(state.twinPairs.some((t) => t.partnerId === player.id)
      ? [{ key: 'twin', label: 'Twin', characterId: 'eviltwin' }]
      : []),
    ...(player.gainedAbility
      ? [
          {
            key: 'gained',
            label: `Is the ${findCharacter(player.gainedAbility)?.name ?? '?'}`,
            // Whose ability gave it: the Philosopher's or the Apprentice's.
            characterId: player.gainedBy ?? player.characterId ?? 'philosopher',
          },
        ]
      : []),
    ...(goal ? [{ key: 'zenomancer', label: goal, characterId: 'zenomancer' }] : []),
  ];
}

/**
 * How a player looks in the Storyteller's grimoire. The Drunk shows the Townsfolk they believe
 * they are, with a DRUNK badge. Travellers show their alignment.
 */
export function grimoireSeat(
  player: PlayerState,
  index: number,
  state?: GameState,
  showGoals = false,
): SeatView {
  const def = characterOf(player);
  // The Drunk and the Lunatic are shown as who they think they are, with a badge.
  const isDrunk = player.characterId === 'drunk' || player.characterId === 'lunatic';
  const believed =
    isDrunk && player.believedCharacterId ? findCharacter(player.believedCharacterId) : undefined;
  const shown = isDrunk ? (believed ?? def) : def;
  const alignment = alignmentOf(player);

  let badge;
  let description = def?.name;
  if (isDrunk) {
    badge = (
      <span className="seat-badge drunk">
        {player.characterId === 'drunk' ? 'DRUNK' : 'LUNATIC'}
      </span>
    );
    description = `${def?.name}${believed ? `, thinks they're the ${believed.name}` : ''}`;
  } else if (def?.team === 'traveller') {
    badge = alignment ? (
      <span className={`seat-badge ${alignment}`}>{alignment === 'good' ? 'GOOD' : 'EVIL'}</span>
    ) : undefined;
    description = `${def.name}, ${alignment ?? 'alignment not set'} Traveller`;
  } else if (player.registersDead) {
    // The Zombuul after its first death: shown dead, but alive.
    badge = <span className="seat-badge good">ALIVE</span>;
    description = `${def?.name}, registers as dead but is alive`;
  } else if (player.alignmentOverride && alignment) {
    // Turned by an ability (Snake Charmer, Fang Gu): not the token's usual side.
    badge = (
      <span className={`seat-badge ${alignment}`}>{alignment === 'good' ? 'GOOD' : 'EVIL'}</span>
    );
    description = `${def?.name}, now ${alignment}`;
  }

  const reminders = state ? remindersFor(player, state, showGoals) : [];

  return {
    key: player.id,
    name: player.name,
    dead: !player.alive || player.registersDead,
    ...(reminders.length > 0 && { reminders }),
    seatNumber: index + 1,
    token: shown ? (
      <CharacterToken character={shown} alignment={alignment} size="100%" />
    ) : undefined,
    badge,
    ...(description !== undefined && { description }),
    ...(shown && { role: { name: shown.name, alignment } }),
  };
}
