import { useEffect, useState } from 'react';
import { useGameStore } from '../../../app/gameStore';
import { useNavigation } from '../../../app/navigation';
import { getCharacter } from '../../../data/characters';
import {
  hinduChoices,
  hinduHeirs,
  hinduIntroduction,
  needsHinduHeir,
  type HinduDeath,
} from '../../../engine/characters/storyteller/hindu';
import { detectWin } from '../../../engine/resolution/wins';
import { changeInstructions, hiddenIdentities } from '../../../engine/selectors/storyteller';
import { CharacterGrid } from '../../components/CharacterGrid';
import { CharacterToken } from '../../components/CharacterToken';
import { GrimoireView } from '../../components/GrimoireView';
import { useWakeLock } from '../../hooks/useWakeLock';
import { useGame } from '../../useGame';
import { PlayerMode } from '../night/PlayerMode';
import { Person } from './ConsequenceForm';
import { WinCard } from './WinCard';

/** The private card is driven by the log. Even a reload cannot show the next victim or the grimoire. */
export function HinduReturn({ death }: { death: HinduDeath }) {
  const { state, dispatch } = useGame();
  const undo = useGameStore((s) => s.undo);
  const setLocked = useNavigation((s) => s.setLocked);
  const [selected, pick] = useState('');
  const [heir, chooseHeir] = useState('');
  const [view, setView] = useState<'locked' | 'show' | 'returned'>('locked');
  const [privateView, showPrivate] = useState(false);
  useWakeLock(true);
  useEffect(() => {
    setLocked(true);
    return () => setLocked(false);
  }, [setLocked]);
  const { playerId, hindu } = death;
  const { choices, fallback } = hinduChoices(state);
  const tor = hiddenIdentities(state);
  const night = state.phase.kind === 'night';
  const role = hindu.travellerId ? getCharacter(hindu.travellerId) : undefined;
  const intro = hinduIntroduction(state, death);
  const finish = () => dispatch({ type: 'HinduIntroduced', playerId });
  const win = detectWin(state);
  if (win)
    return (
      <main className="screen">
        <WinCard win={win} />
        <button onClick={undo}>Undo</button>
      </main>
    );
  if (role && view === 'locked')
    return (
      <PlayerMode
        message="Hand back to the Storyteller"
        onStorytellerUnlock={() => setView('returned')}
      />
    );
  if (role && !tor && view === 'show')
    return (
      <PlayerMode
        title="You are now the"
        onStorytellerUnlock={() => setView('returned')}
        holdLabel="Storyteller: hold to take back"
      >
        <CharacterToken character={role} size={96} tight />
        <div className="player-name-big">{role.name}</div>
        <strong>You are still {intro.side}.</strong>
        <div className="player-message">{role.ability}</div>
        {intro.demon && (
          <div className="player-message">
            The Demon is <Person id={intro.demon.id} />
          </div>
        )}
      </PlayerMode>
    );
  if (!role && state.hinduSuccession && !privateView && !night)
    return (
      <PlayerMode
        title="Hindu"
        message="Hand back to the Storyteller"
        onStorytellerUnlock={() => showPrivate(true)}
      />
    );
  const needsHeir = needsHinduHeir(death);
  const heirs = hinduHeirs(state);
  const token = choices.find((c) => c.id === selected);
  return (
    <main className="screen" style={{ gap: 12 }}>
      <div className="row">
        <CharacterToken character={getCharacter('hindu')} size={44} tight />
        <div className="grow">
          <strong>Hindu</strong>
          <div className="muted">Return {hindu.number} of 4</div>
        </div>
        <button onClick={undo}>{role ? 'Change Traveller' : 'Undo'}</button>
      </div>
      {role ? (
        <>
          <section className="card angel-stack">
            <h2 className="section-title">{night ? 'Announce at dawn' : 'Tell everyone now'}</h2>
            {tor ? (
              <div>
                <Person id={playerId} /> is back as a Traveller.
              </div>
            ) : (
              <>
                <div className="row">
                  <CharacterToken character={role} size={52} tight />
                  <strong>
                    <Person id={playerId} /> is back as the {role.name}.
                  </strong>
                </div>
                <div>{role.ability}</div>
              </>
            )}
            <div>
              Swap their life token for a living Traveller token. They don’t get a dead vote now.
              {tor ? 'Tor · Keep their new character and team secret.' : 'Keep their team secret.'}
            </div>
            {night && <small>The announcement will appear again when everyone wakes.</small>}
          </section>
          <button className="primary" onClick={finish}>
            {night ? 'Continue the night' : 'I’ve told everyone'}
          </button>
          {!tor && <button onClick={() => setView('show')}>Show privately again</button>}
        </>
      ) : needsHeir && !heir ? (
        <>
          <h1>Hindu · Minion takeover</h1>

          <p>
            Choose the living Minion who becomes the new Demon.{' '}
            {changeInstructions(state, 'They’ll be told privately at night.')}
          </p>
          <GrimoireView
            state={state}
            bluffs="none"
            seat={(p) => ({ disabled: !heirs.some((h) => h.id === p.id) })}
            onPlayerTap={(id) => {
              if (heirs.some((p) => p.id === id)) chooseHeir(id);
            }}
          />
        </>
      ) : (
        <>
          <h1>Choose a Traveller</h1>
          <div className="card angel-stack">
            <strong>
              <Person id={playerId} /> died and returns immediately.
            </strong>
            <div>
              {tor
                ? 'Tor · Assign the new character privately.'
                : night
                  ? 'Wake them privately now. Announce their new character at dawn.'
                  : 'Tell them privately, then announce their new character.'}
            </div>
          </div>
          {fallback && (
            <div className="notice warning">
              All five recommended Travellers are taken. Choose another available Traveller.
            </div>
          )}
          <CharacterGrid
            choices={choices.map((character) => ({
              character,
              selected: character.id === selected,
            }))}
            onPick={(c) => pick(c.id)}
          />
          {token && (
            <div className="card angel-stack" style={{ position: 'sticky', bottom: 8 }}>
              <div>{token.ability}</div>
              {!tor && (
                <small className="muted">
                  Keep the next screen private. Only <Person id={playerId} /> should see it.
                </small>
              )}
              <button
                className="primary"
                onClick={() => {
                  setView(tor ? 'returned' : 'show');
                  dispatch({
                    type: 'HinduReincarnated',
                    playerId,
                    characterId: token.id,
                    ...(heir && { heirId: heir }),
                  });
                }}
              >
                {tor ? 'Assign privately' : 'Show privately'}
              </button>
            </div>
          )}
          {heir && <button onClick={() => chooseHeir('')}>Change the new Demon</button>}
        </>
      )}
    </main>
  );
}
