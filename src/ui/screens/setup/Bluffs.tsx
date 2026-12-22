import { useState } from 'react';
import { getCharacter } from '../../../data/characters';
import type { GameState } from '../../../engine/model/state';
import { hasStorytellerCharacter, startingEvilInfo } from '../../../engine/selectors/storyteller';
import { effectiveBag } from '../../../engine/setup/bag';
import { EVIL_INFO_MIN_PLAYERS } from '../../../engine/setup/counts';
import { popeBluff } from '../../../engine/setup/pope';
import { BluffPicker } from '../../components/BluffPicker';
import { CharacterToken } from '../../components/CharacterToken';
import { IssueList } from '../../components/IssueList';
import { useSetup } from './useSetup';

/** Why this game has no Demon bluffs. */
function noBluffs(state: GameState): string {
  return hasStorytellerCharacter(state, 'tor')
    ? "No Demon bluffs: with Tor there's no Minion or Demon info."
    : `No Demon bluffs: Minion and Demon info only happens with ${EVIL_INFO_MIN_PLAYERS}+ players (Travellers not counted), or with the Toymaker (under Fabled & Loric).`;
}

/**
 * The Demon's bluffs, chosen with the characters (a prepared bag brings its own): good
 * characters on the script, including eligible Pope duplicates. Only if the Demon will learn them.
 */
export function GameBluffs() {
  const { state, script, dispatch } = useSetup();
  if (!startingEvilInfo(state)) {
    return (
      <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
        {noBluffs(state)}
      </p>
    );
  }
  const bag = effectiveBag(state);
  return (
    <BluffPicker
      script={script}
      ids={bag.characterIds}
      extras={state.storytellerCharacters}
      bluffs={state.bluffs}
      drunkBelieves={bag.drunkBelieves}
      onChange={(bluffs) => dispatch({ type: 'BluffsSet', characterIds: bluffs })}
    />
  );
}

/**
 * Getting ready for night 1: the bluffs chosen with the characters, to look over (and change if
 * need be). If they aren't all chosen, or one is in play now, they're chosen here instead.
 */
export function PrepBluffs() {
  const { state, issues } = useSetup();
  const [changing, setChanging] = useState(false);
  if (!startingEvilInfo(state)) return <section className="card muted">{noBluffs(state)}</section>;
  const problems = issues.filter((i) => i.topic === 'bluffs');
  const ready = state.bluffs.length === 3 && !problems.some((i) => i.severity === 'error');
  if (!ready || changing) {
    return (
      <>
        <GameBluffs />
        <IssueList issues={problems} />
      </>
    );
  }
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="row">
        <strong className="grow">Demon bluffs</strong>
        <button className="chip" onClick={() => setChanging(true)}>
          Change
        </button>
      </div>
      <div className="row" style={{ justifyContent: 'space-around', alignItems: 'flex-start' }}>
        {state.bluffs.map((id) => {
          const def = getCharacter(id);
          return (
            <div key={id} className="bluff-chosen">
              <CharacterToken character={def} size={48} />
              {def.name}
              {popeBluff(effectiveBag(state).characterIds, id, state.storytellerCharacters) && (
                <small>Duplicate</small>
              )}
            </div>
          );
        })}
      </div>
      <IssueList issues={problems} />
    </section>
  );
}
