import { getCharacter } from '../../../data/characters';
import {
  oneOfTwoComplete,
  suggestOneOfTwo,
  type OneOfTwoRules,
} from '../../../engine/characters/tb/oneOfTwo';
import type { GameEvent } from '../../../engine/model/events';
import { playerLabel, seatedPlayers } from '../../../engine/selectors/players';
import { abilityWorks } from '../../../engine/selectors/status';
import { CharacterToken } from '../../components/CharacterToken';
import { GrimoireView } from '../../components/GrimoireView';
import { IssueList } from '../../components/IssueList';
import { useSetup } from './useSetup';

/**
 * "1 of 2 players is a particular X" info, chosen at the holder's night step (after the
 * Poisoner has acted, so it's known whether they're poisoned). The character and the players
 * can be picked in either order.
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
  const isZero = info !== undefined && shownId === null && info.playerIds.length === 0;
  const picked = info?.playerIds ?? [];
  const options = script.characterIds.map(getCharacter).filter((c) => c.team === rules.team);
  const shown = shownId ? getCharacter(shownId) : undefined;

  const set = (shownCharacterId: string | null, playerIds: string[]) =>
    dispatch({ type: 'StartingInfoSet', characterId: rules.holderId, shownCharacterId, playerIds });

  // Tapping a third player swaps out the earliest pick.
  const togglePlayer = (id: string) => {
    if (picked.includes(id)) {
      set(
        shownId ?? null,
        picked.filter((p) => p !== id),
      );
    } else {
      set(shownId ?? null, [...picked, id].slice(-2));
    }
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
          <GrimoireView
            state={state}
            bluffs="none"
            onPlayerTap={togglePlayer}
            seat={(p) => ({
              highlight: picked.includes(p.id),
              ...(p.id === holder.id
                ? { ring: 'actor' as const }
                : shownId && p.characterId === shownId && { ring: 'info' as const }),
            })}
            legend={[
              { tone: 'actor', label: def.name },
              ...(shown ? [{ tone: 'info' as const, label: `Really the ${shown.name}` }] : []),
            ]}
          />
        </div>
      )}

      {!oneOfTwoComplete(info, rules) && (
        <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
          Pick the character shown{rules.allowsZero ? ' (or 0)' : ''} and 2 players, in any order
          {sober ? ', or tap Suggest true info' : ''}.
        </p>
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
