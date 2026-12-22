import { findCharacter } from '../../../data/characters';
import type { Script } from '../../../data/scripts';
import type { GameState, PlayerState } from '../../model/state';
import { alignmentOf, seatedPlayers } from '../../selectors/players';

/** Choose from the public sheet, never from the private deal. */
export function stormChoices(script: Script) {
  return script.characterIds.filter((id) => {
    const team = findCharacter(id)?.team;
    return team === 'townsfolk' || team === 'outsider';
  });
}

export function stormIssue(script: Script, extras: readonly string[], chosen?: string | null) {
  if (!extras.includes('stormcatcher')) return null;
  return chosen && stormChoices(script).includes(chosen)
    ? null
    : 'Storm Catcher needs a Townsfolk or Outsider. Name one under Fabled & Loric.';
}

export function stormCaught(state: GameState, p: PlayerState) {
  return (
    !!state.stormCatcher &&
    p.characterId === state.stormCatcher &&
    state.storytellerCharacters.includes('stormcatcher')
  );
}

/** Freeze at first dusk. A later change of team must not insert another first-night turn. */
export function stormRecipients(state: GameState) {
  return state.storytellerCharacters.includes('stormcatcher')
    ? seatedPlayers(state)
        .filter((p) => alignmentOf(p) === 'evil')
        .map((p) => p.id)
    : [];
}

/** Only these details may be shown on the phone during a Storm Catcher visit. */
export function stormCard(state: GameState) {
  if (!state.stormCatcher || !state.storytellerCharacters.includes('stormcatcher')) return null;
  return {
    characterId: state.stormCatcher,
    holderIds: seatedPlayers(state)
      .filter((p) => stormCaught(state, p))
      .map((p) => p.id),
  };
}
