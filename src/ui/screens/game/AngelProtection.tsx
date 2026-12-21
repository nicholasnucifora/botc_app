import { useState } from 'react';
import { getCharacter } from '../../../data/characters';
import { listOf } from '../../../engine/day/note';
import { canProtect } from '../../../engine/selectors/angel';
import { hasStorytellerCharacter } from '../../../engine/selectors/storyteller';
import { CharacterToken } from '../../components/CharacterToken';
import { GrimoireView } from '../../components/GrimoireView';
import { NoteParts } from '../../components/NoteParts';
import { Sheet } from '../../components/Sheet';
import { useGame } from '../../useGame';

/** A protection belongs to a person, even after seats or characters change. */
export function AngelProtection({
  setup = false,
  announce = false,
}: {
  setup?: boolean;
  announce?: boolean;
}) {
  const { state, dispatch } = useGame();
  const [editing, setEditing] = useState(false);
  if (!hasStorytellerCharacter(state, 'angel')) return null;
  const ids = state.angelProtected;
  const names = <NoteParts state={state} parts={listOf(ids)} roleIcons={false} />;
  const picker = (
    <>
      <div className="row">
        <CharacterToken character={getCharacter('angel')} size={42} />
        <strong>Who does the Angel protect?</strong>
      </div>
      <div className="muted">Ask first. Tap each new player who agrees. Tap again to undo.</div>
      <GrimoireView
        state={state}
        bluffs="none"
        seat={(p) => ({
          disabled: !ids.includes(p.id) && !canProtect(state, p.id),
          highlight: ids.includes(p.id),
        })}
        onPlayerTap={(id) =>
          dispatch({
            type: 'AngelProtectionSet',
            playerIds: ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id],
          })
        }
      />
      {ids.length ? (
        <div>Protected · {names}</div>
      ) : (
        <div className="notice warning">
          Choose at least one player or remove the Angel from Fabled &amp; Loric.
        </div>
      )}
    </>
  );
  if (setup) return <section className="card angel-stack">{picker}</section>;
  return (
    <>
      <div className={announce || !ids.length ? 'notice warning angel-stack' : 'row angel-roster'}>
        <div className="grow">
          {ids.length ? (
            <>
              {announce ? 'Tell everyone who the Angel protects' : 'Angel protection'} · {names}
            </>
          ) : (
            'The Angel needs someone to protect.'
          )}
        </div>
        <button className="chip" onClick={() => setEditing(true)}>
          {ids.length ? 'Edit protection' : 'Choose players'}
        </button>
      </div>
      {editing && (
        <Sheet label="Angel protection" tall onClose={() => setEditing(false)}>
          {picker}
          <button className="primary" onClick={() => setEditing(false)}>
            Done
          </button>
        </Sheet>
      )}
    </>
  );
}
