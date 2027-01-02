import { grandchildren } from '../../engine/resolution/kill';
import { goalMarker } from '../../engine/characters/storyteller/zenomancer';
import { stormCaught } from '../../engine/characters/storyteller/stormCatcher';
import { findCharacter } from '../../data/characters';
import { revolutionaryPair } from '../../engine/characters/storyteller/revolutionary';
import type { GameState, PlayerState } from '../../engine/model/state';
import { bmrSeat, dayUseOn, startingPairsOn } from '../../engine/selectors/grimoire';
import { abilityStatus, impairment, remindersOn } from '../../engine/selectors/status';
import { alignmentOf, characterOf } from '../../engine/selectors/players';
import { CharacterToken } from './CharacterToken';
import type { SeatReminder, SeatView } from './SeatCircle';

/** Classic also needs a private detail view for both ends of this link. */
export function hasFamilyMark(state: GameState, id: string) {
  return grandchildren(state).some(
    ({ grandmother, grandchild }) => grandmother.id === id || grandchild === id,
  );
}

/** Reminder tokens, like in a physical grimoire: what's affecting this player right now. */
export function remindersFor(
  player: PlayerState,
  state: GameState,
  showGoals = false,
): SeatReminder[] {
  const goal = showGoals && goalMarker(state, player.id);
  const use = dayUseOn(state, player);
  const { poisonedBy: poison, drunkBy } = abilityStatus(state, player.id);
  const { teaLady, charged, day } = bmrSeat(state, player);
  const marks: SeatReminder[] = [
    ...remindersOn(state, player.id)
      .filter((r) => !(r.label === 'No Ability' && r.sourceCharacterId === use?.characterId))
      .map((r) => ({
        key: r.id,
        ...(poison?.id === r.id && { poison: true }),
        label:
          r.sourceCharacterId === 'fibbin'
            ? 'Fibbin used'
            : r.sourceCharacterId === 'courtier' &&
                r.label === 'Drunk' &&
                r.phase.kind === 'night' &&
                r.untilNight === r.phase.night + 3 &&
                day
              ? `Drunk ${day - r.phase.night + 1}/3`
              : r.label === 'Everyone Is Drunk'
                ? 'Song active'
                : r.label,
        characterId: r.sourceCharacterId,
      })),
    ...(drunkBy?.sourceCharacterId === 'minstrel'
      ? [{ key: 'song:' + drunkBy.id, characterId: 'minstrel', label: 'Drunk', iconOnly: true }]
      : []),
    ...(teaLady
      ? [
          {
            key: 'tea:' + teaLady.id,
            characterId: 'tealady',
            label: 'Protected by ' + teaLady.name,
            iconOnly: true,
          },
        ]
      : []),
    ...(charged ? [{ key: 'po-charge', characterId: 'po', label: '3 attacks' }] : []),
    ...(stormCaught(state, player)
      ? [{ key: 'stormcatcher', label: 'Stormcaught', characterId: 'stormcatcher' }]
      : []),
    ...(revolutionaryPair(state)?.includes(player.id)
      ? [{ key: 'revolutionary', label: 'Pair', characterId: 'revolutionary' }]
      : []),
    ...(state.redHerringId === player.id
      ? [
          {
            key: 'red-herring',
            label: 'Red herring',
            characterId: 'fortuneteller',
            iconOnly: state.phase.kind === 'day',
          },
        ]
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
    ...(use
      ? [
          {
            key: 'use:' + use.characterId,
            characterId: use.characterId,
            label: abilityUseLabel(use, state, player),
          },
        ]
      : []),
    ...grandchildren(state)
      .filter((link) => link.grandchild === player.id)
      .map(({ grandmother }) => ({
        key: 'grandchild:' + grandmother.id,
        characterId: 'grandmother',
        label: grandmother.name + '’s grandchild',
        iconOnly: true,
      })),
    ...startingPairsOn(state, player).map(({ key, characterId, holder }) => ({
      key,
      characterId,
      label: holder.name + '’s pair',
      iconOnly: true,
    })),
    ...(goal ? [{ key: 'zenomancer', label: goal, characterId: 'zenomancer' }] : []),
  ];
  return marks.sort((a, b) => priority(a, player) - priority(b, player));
}

function abilityUseLabel(
  use: NonNullable<ReturnType<typeof dayUseOn>>,
  state: GameState,
  player: PlayerState,
) {
  if (!use.remaining) return 'Spent';
  if (use.characterId === 'virgin') return 'Unused';
  if (use.remaining > 1) return '2 shots';
  return impairment(state, player.id) ? 'Shot left' : 'Shot ready';
}

// Keep the seat's own use visible. If that ability is poisoned, the colour
// and a separate source token carry the warning without a second ribbon.
function priority(mark: SeatReminder, player: PlayerState) {
  if (mark.key.startsWith('use:')) return 0;
  if (
    mark.label === 'No Ability' &&
    (mark.characterId === player.characterId || mark.characterId === player.gainedAbility)
  )
    return 1;
  if (mark.poison) return 2;
  if (mark.label.startsWith('Drunk') && !mark.iconOnly) return 3;
  if (mark.label === 'Safe') return 4;
  if (mark.key === 'red-herring') return 6;
  if (mark.iconOnly) return 7;
  return 5;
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
  } else if (player.alive && player.registersDead) {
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

  if (state) {
    const child = grandchildren(state).find(
      (link) => link.grandmother.id === player.id,
    )?.grandchild;
    if (child && state.players[child]) description += ' · Grandchild: ' + state.players[child].name;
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
