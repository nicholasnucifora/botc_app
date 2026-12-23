import { useState } from 'react';
import { newId } from '../../../app/ids';
import { useGameStore } from '../../../app/gameStore';
import { movedPoison, movePoison } from '../../../engine/characters/snv/poison';
import { GrimoireView } from '../../components/GrimoireView';
import { useGame } from '../../useGame';
import { PlayerMode } from '../night/PlayerMode';
import { Person } from './ConsequenceForm';

export function VigormortisPoison() {
  const { state, dispatch } = useGame();
  const undo = useGameStore((s) => s.undo);
  const [open, show] = useState(false);
  const [choice, choose] = useState('');
  const move = movedPoison(state);
  if (!move) return null;
  if (!open)
    return (
      <PlayerMode message="Hand back to the Storyteller" onStorytellerUnlock={() => show(true)} />
    );
  return (
    <main className="screen" style={{ gap: 12 }}>
      <div className="row">
        <h1 className="grow">Vigormortis</h1>
        <button onClick={undo}>Undo</button>
      </div>
      <p>
        <Person id={move.r.playerId} /> is no longer a Townsfolk neighbour of{' '}
        <Person id={move.minionId} />. Choose who becomes poisoned instead. Dead Townsfolk count
        too.
      </p>
      <GrimoireView
        state={state}
        bluffs="none"
        seat={(p) => ({ disabled: !move.options.includes(p.id), highlight: p.id === choice })}
        onPlayerTap={(id) => {
          if (move.options.includes(id)) choose(id);
        }}
      />
      <button
        className="primary"
        disabled={!move.options.includes(choice)}
        onClick={() => dispatch(...movePoison(state, choice, newId))}
      >
        {choice ? (
          <>
            Poison <Person id={choice} />
          </>
        ) : (
          'Choose a Townsfolk neighbour'
        )}
      </button>
    </main>
  );
}
