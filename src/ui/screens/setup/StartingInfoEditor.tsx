import { getCharacter } from '../../../data/characters';
import { suggestOneOfTwo, type OneOfTwoRules } from '../../../engine/characters/tb/oneOfTwo';
import type { GameEvent } from '../../../engine/model/events';
import { isTraveller, playerLabel, seatedPlayers } from '../../../engine/selectors/players';
import { abilityWorks } from '../../../engine/selectors/status';
import { CharacterToken } from '../../components/CharacterToken';
import { IssueList } from '../../components/IssueList';
import { useSetup } from './useSetup';

/**
 * Prepares "1 of 2 players is a particular X" info at setup, like placing the reminder tokens
 * in a real grimoire. It's re-checked at the night step, because the Poisoner acts first.
 */
export function StartingInfoEditor({ rules }: { rules: OneOfTwoRules }) {
  const { state, script, issues, dispatch } = useSetup();
  const players = seatedPlayers(state);
  const holder = players.find((p) => p.believedCharacterId === rules.holderId);
  if (!holder) return null;

  const def = getCharacter(rules.holderId);
  const isDrunk = holder.characterId === 'drunk';
  const sober = abilityWorks(state, holder.id);
  const info = state.startingInfo[rules.holderId];
  const shownId = info?.shownCharacterId;
  const isZero = info !== undefined && shownId === null;
  const picked = info?.playerIds ?? [];
  const options = script.characterIds.map(getCharacter).filter((c) => c.team === rules.team);

  const set = (shownCharacterId: string | null, playerIds: string[]) =>
    dispatch({ type: 'StartingInfoSet', characterId: rules.holderId, shownCharacterId, playerIds });

  const togglePlayer = (id: string) => {
    if (picked.includes(id))
      set(
        shownId ?? null,
        picked.filter((p) => p !== id),
      );
    else if (picked.length < 2) set(shownId ?? null, [...picked, id]);
  };

  const suggest = () => {
    const suggestion = suggestOneOfTwo(state, rules);
    if (!suggestion) return;
    const event: GameEvent = {
      type: 'StartingInfoSet',
      characterId: rules.holderId,
      ...suggestion,
    };
    dispatch(event);
  };

  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="row">
        <CharacterToken character={def} size={44} />
        <div className="grow">
          <h2 style={{ fontSize: '1.05rem' }}>{def.name} info</h2>
          <div className="muted" style={{ fontSize: '0.85rem' }}>
            {playerLabel(state, holder.id)}
          </div>
        </div>
      </div>

      {!sober && (
        <p className="issue warning">
          {holder.name} is {isDrunk ? 'the Drunk' : 'poisoned'}. Their info can be anything: your
          call. The app won't suggest any.
        </p>
      )}

      <div>
        <div className="section-title">Character shown</div>
        <div className="token-grid">
          {rules.allowsZero && (
            <button
              className={`token-choice${isZero ? ' selected' : ''}`}
              aria-pressed={isZero}
              onClick={() => set(null, [])}
            >
              <span
                className="token fallback"
                style={{
                  width: 48,
                  height: 48,
                  background: 'var(--surface-2)',
                  color: 'var(--text)',
                }}
              >
                0
              </span>
              No Outsiders
            </button>
          )}
          {options.map((c) => {
            const selected = shownId === c.id;
            return (
              <button
                key={c.id}
                className={`token-choice${selected ? ' selected' : ''}`}
                aria-pressed={selected}
                onClick={() => set(c.id, isZero ? [] : picked)}
              >
                <CharacterToken character={c} size={48} />
                {c.name}
              </button>
            );
          })}
        </div>
      </div>

      {!isZero && (
        <div>
          <div className="section-title">Point to 2 players ({picked.length}/2)</div>
          <div className="chip-row">
            {players.map((p) => {
              const selected = picked.includes(p.id);
              return (
                <button
                  key={p.id}
                  className={`chip${selected ? ' selected' : ''}`}
                  aria-pressed={selected}
                  onClick={() => togglePlayer(p.id)}
                  style={{ opacity: !selected && picked.length >= 2 ? 0.45 : 1 }}
                >
                  {p.name}
                  {isTraveller(p) && <span className="traveller-tag">Traveller</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="row">
        {sober && (
          <button className="grow" onClick={suggest}>
            Suggest true info
          </button>
        )}
        {info && (
          <button
            className="grow"
            onClick={() => dispatch({ type: 'StartingInfoCleared', characterId: rules.holderId })}
          >
            Clear
          </button>
        )}
      </div>

      <IssueList issues={issues.filter((i) => i.topic === rules.holderId)} />
    </section>
  );
}
