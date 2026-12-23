import { getCharacter } from '../../../data/characters';
import {
  infoKeyFor,
  oneOfTwoComplete,
  suggestOneOfTwo,
  type OneOfTwoRules,
} from '../../../engine/characters/tb/oneOfTwo';
import type { PlayerState, GameState } from '../../../engine/model/state';
import { playerLabel } from '../../../engine/selectors/players';
import { abilityStatus, abilityWorks, failedGain } from '../../../engine/selectors/status';
import { CharacterGrid } from '../../components/CharacterGrid';
import { CharacterToken } from '../../components/CharacterToken';
import { GrimoireView } from '../../components/GrimoireView';
import { IssueList } from '../../components/IssueList';
import { useSetup } from './useSetup';

/**
 * "1 of 2 players is a particular X" info, chosen at the holder's night step (after the
 * Poisoner has acted, so it's known whether they're poisoned). The character and the players
 * can be picked in either order. Someone who gained the ability (an Apprentice) has their own.
 */
export function StartingInfoEditor({
  rules,
  holder,
  forceFalse = false,
  check,
}: {
  rules: OneOfTwoRules;
  holder: PlayerState;
  forceFalse?: boolean;
  check?: GameState;
}) {
  const { state, script, issues, dispatch } = useSetup(forceFalse ? holder.id : undefined, check);
  const def = getCharacter(rules.holderId);
  const isDrunk = holder.characterId === 'drunk';
  const sober =
    abilityStatus(state, holder.id).soberAndHealthy ||
    (abilityWorks(state, holder.id) && !failedGain(state, holder.id));
  const key = infoKeyFor(holder, rules.holderId);
  const personal = key !== rules.holderId;
  const info = state.startingInfo[key];
  const shownId = info?.shownCharacterId;
  const isZero = info !== undefined && shownId === null && info.playerIds.length === 0;
  const picked = info?.playerIds ?? [];
  const options = script.characterIds.map(getCharacter).filter((c) => c.team === rules.team);
  const shown = shownId ? getCharacter(shownId) : undefined;
  const whose = { characterId: rules.holderId, ...(personal && { playerId: holder.id }) };

  const set = (shownCharacterId: string | null, playerIds: string[]) =>
    dispatch({ type: 'StartingInfoSet', ...whose, shownCharacterId, playerIds });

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
    const suggestion = suggestOneOfTwo(check ?? state, rules, holder);
    if (suggestion) dispatch({ type: 'StartingInfoSet', ...whose, ...suggestion });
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

      {!sober && !forceFalse && (
        <p className="issue warning">
          {holder.name} is {isDrunk ? 'the Drunk' : 'poisoned'}. Their info can be anything: your
          call. The app won't suggest any.
        </p>
      )}

      <div>
        <div className="section-title">Character shown</div>
        <CharacterGrid
          choices={options.map((c) => ({ character: c, selected: shownId === c.id }))}
          onPick={(c) => set(c.id, isZero ? [] : picked)}
        >
          {rules.allowsZero && (
            <div className="character-grid">
              <button
                className={`character-tile${isZero ? ' selected' : ''}`}
                aria-pressed={isZero}
                onClick={() => set(null, [])}
              >
                <span
                  className="token fallback"
                  style={{
                    width: 52,
                    height: 52,
                    background: 'var(--surface-2)',
                    color: 'var(--text)',
                  }}
                >
                  0
                </span>
                <span>No Outsiders</span>
              </button>
            </div>
          )}
        </CharacterGrid>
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
          {sober && !forceFalse ? ', or tap Suggest true info' : ''}.
        </p>
      )}

      <div className="row">
        {sober && !forceFalse && (
          <button className="grow" onClick={suggest}>
            Suggest true info
          </button>
        )}
        {info && (
          <button
            className="grow"
            onClick={() => dispatch({ type: 'StartingInfoCleared', ...whose })}
          >
            Clear
          </button>
        )}
      </div>

      <IssueList issues={issues.filter((i) => i.topic === key)} />
    </section>
  );
}
