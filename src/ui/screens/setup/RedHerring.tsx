import { useState } from 'react';
import { getCharacter } from '../../../data/characters';
import { playerLabel, seatedPlayers } from '../../../engine/selectors/players';
import { effectiveBag } from '../../../engine/setup/bag';
import {
  fortuneTellerIn,
  redHerringChoices,
  pickRedHerring,
  redHerringPlayers,
} from '../../../engine/setup/preparedBags';
import { CharacterToken } from '../../components/CharacterToken';
import { GrimoireView } from '../../components/GrimoireView';
import { IssueList } from '../../components/IssueList';
import { RedHerringPicker } from '../../components/RedHerringPicker';
import { useSetup } from './useSetup';

/**
 * The Fortune Teller's red herring, chosen with the characters (a prepared bag brings its own):
 * a good character in the bag, and whoever gets it is the red herring.
 */
export function GameRedHerring({ onRandomPick }: { onRandomPick: (id: string | null) => void }) {
  const { state, dispatch } = useSetup();
  const bag = effectiveBag(state);
  if (!fortuneTellerIn(bag.characterIds, bag.drunkBelieves)) return null;
  // Chosen as a character, or (from the Night 1 step) as a player: theirs, then.
  const holder = state.redHerringId ? state.players[state.redHerringId] : undefined;
  const chosen = state.redHerringRole ?? holder?.characterId ?? null;
  return (
    <RedHerringPicker
      choices={redHerringChoices(bag.characterIds)}
      chosen={chosen}
      hint={
        bag.characterIds.includes('fortuneteller')
          ? 'A good character in the bag (even the Fortune Teller): whoever gets it is the red herring, for the whole game.'
          : "Optional: the Drunk only thinks they're the Fortune Teller. Whoever gets the one you choose is the red herring."
      }
      onChange={(characterId, random) => {
        onRandomPick(random ? characterId : null);
        dispatch({ type: 'RedHerringRoleSet', characterId });
      }}
    />
  );
}

/**
 * Getting ready for night 1: the red herring chosen with the characters, now on a player, to
 * look over (Change to pick someone else). If there isn't one yet, it's chosen here.
 */
export function PrepRedHerring() {
  const { state, issues, dispatch } = useSetup();
  const [changing, setChanging] = useState(false);
  const players = seatedPlayers(state);
  const eligible = redHerringPlayers(state);
  const realFortuneTeller = players.find((p) => p.characterId === 'fortuneteller');
  const drunkFortuneTeller = players.find(
    (p) => p.characterId === 'drunk' && p.believedCharacterId === 'fortuneteller',
  );
  const redHerring = state.redHerringId ? state.players[state.redHerringId] : undefined;
  const problems = issues.filter((i) => i.topic === 'fortuneteller');
  const heading = (
    <div className="row">
      <CharacterToken character={getCharacter('fortuneteller')} size={44} />
      <div className="grow">
        <h2 style={{ fontSize: '1.05rem' }}>Fortune Teller red herring</h2>
        <div className="muted" style={{ fontSize: '0.85rem' }}>
          {redHerring && !changing
            ? `${redHerring.name}${redHerring.characterId ? `, the ${getCharacter(redHerring.characterId).name}` : ''}`
            : realFortuneTeller
              ? `${playerLabel(state, realFortuneTeller.id)}. Any good player, even the Fortune Teller. Fixed for the whole game.`
              : `Optional: ${playerLabel(state, drunkFortuneTeller!.id)} is the Drunk, so there's no real Fortune Teller.`}
        </div>
      </div>
      {redHerring && !changing && (
        <button className="chip" onClick={() => setChanging(true)}>
          Change
        </button>
      )}
    </div>
  );

  if (redHerring && !changing) {
    return (
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {heading}
        <IssueList issues={problems} />
      </section>
    );
  }
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {heading}
      <button
        className="chip"
        disabled={!eligible.length}
        onClick={() => {
          dispatch({ type: 'RedHerringSet', playerId: pickRedHerring(eligible) });
          setChanging(false);
        }}
      >
        Random
      </button>
      <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
        {redHerring
          ? `Red herring: ${redHerring.name}. Tap them again to clear it.`
          : 'Tap a good player. Evil players are greyed out.'}
      </p>
      <GrimoireView
        state={state}
        bluffs="none"
        onPlayerTap={(id) =>
          dispatch({ type: 'RedHerringSet', playerId: state.redHerringId === id ? null : id })
        }
        seat={(p) => ({
          highlight: p.id === state.redHerringId,
          disabled: !eligible.includes(p.id),
          ...(p.believedCharacterId === 'fortuneteller' && { ring: 'actor' as const }),
        })}
        legend={[{ tone: 'actor', label: 'Fortune Teller' }]}
      />
      <IssueList issues={problems} />
    </section>
  );
}
