import { useRedesign } from '../../redesign';
import { GameCircle } from '../../components/GameCircle';
import { Art } from '../../components/GuideControls';
import { Person } from '../game/ConsequenceForm';
import { useState } from 'react';
import { getCharacter } from '../../../data/characters';
import { gameScript } from '../../../engine/setup/bootlegger';
import type { GameState, PlayerState } from '../../../engine/model/state';
import type { PlayerId } from '../../../engine/model/types';
import { characterOf, playerLabel, seatedPlayers } from '../../../engine/selectors/players';
import { CharacterGrid } from '../../components/CharacterGrid';
import { CharacterToken } from '../../components/CharacterToken';
import { useGame } from '../../useGame';
import { holders } from './dayAbilities';
import { gossipTrueFor } from '../../../engine/characters/bmr/townsfolk';
import { TownSquare } from './TownSquare';

/**
 * What the Flowergirl and Town Crier learn tonight, and who to watch for. Recording nominations
 * fills these in; they can be changed by hand too. Only shown when one of them is in play, so
 * only with the grimoire showing, and only once nominations have started. The Gossip can speak
 * up at any time.
 */
export function DayFlagsCard({ state, day }: { state: GameState; day: number }) {
  const { dispatch } = useGame();
  const flowergirl = state.nominationsOpen && holders(state, 'flowergirl').length > 0;
  const towncrier = state.nominationsOpen && holders(state, 'towncrier').length > 0;
  const gossips = holders(state, 'gossip');
  if (!flowergirl && !towncrier && !gossips.length) return null;
  const flags = state.dayFlags[day] ?? {
    demonVoted: false,
    minionNominated: false,
    gossipTrue: false,
  };
  const toggle = (
    flag: 'demonVoted' | 'minionNominated' | 'gossipTrue',
    label: string,
    playerId?: string,
  ) => {
    const checked = playerId ? gossipTrueFor(state, day, playerId) : flags[flag];
    return (
      <button
        key={playerId ?? flag}
        className={`chip${checked ? ' selected' : ''}`}
        aria-pressed={checked}
        onClick={() =>
          dispatch({ type: 'DayFlagSet', flag, value: !checked, ...(playerId && { playerId }) })
        }
      >
        {checked ? '✓ ' : ''}
        {label}
      </button>
    );
  };
  const everyone = seatedPlayers(state);
  const named = (team: string, alive: boolean) =>
    everyone
      .filter((p) => characterOf(p)?.team === team && (!alive || p.alive))
      .map((p) => p.name)
      .join(', ') || 'nobody';
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <strong>Today</strong>
      <span className="muted" style={{ fontSize: '0.85rem' }}>
        {flowergirl || towncrier
          ? 'Recording nominations fills these in, or tap when it happens. Exiles don’t count. Tonight uses this.'
          : 'Tap when it happens. Tonight uses this.'}
      </span>
      <div className="chip-row">
        {flowergirl && toggle('demonVoted', 'A Demon voted')}
        {towncrier && toggle('minionNominated', 'A Minion nominated')}
        {gossips.map((p) =>
          toggle(
            'gossipTrue',
            gossips.length > 1
              ? `${playerLabel(state, p.id)}’s Gossip was true`
              : "The Gossip's statement was true",
            p.id,
          ),
        )}
      </div>
      {(flowergirl || towncrier) && (
        <span className="muted" style={{ fontSize: '0.85rem' }}>
          Watch for:{' '}
          {[
            flowergirl && `Demon ${named('demon', false)} voting`,
            towncrier && `Minion ${named('minion', true)} nominating`,
          ]
            .filter(Boolean)
            .join('; ')}
          .
        </span>
      )}
    </section>
  );
}

/**
 * The Juggler's public guesses (up to 5): tap a player, then the character they guessed. It
 * happens in front of everyone, so this shows names and guesses only, nothing about who's really
 * who. It looks the same for a real Juggler and for someone faking it, and every guess saves as
 * it's tapped. Only the real Juggler wakes tonight.
 */
export function JugglerSheet({ juggler, onClose }: { juggler: PlayerState; onClose: () => void }) {
  const { state, dispatch } = useGame();
  const day = state.phase.kind === 'day' ? state.phase.day : 0;
  const guesses =
    state.jugglerGuesses.find((g) => g.jugglerId === juggler.id && g.day === day)?.guesses ?? [];
  const [who, setWho] = useState<PlayerId | null>(null);
  const save = (next: typeof guesses) =>
    dispatch({ type: 'JugglerGuessed', jugglerId: juggler.id, guesses: next });
  const modern = useRedesign();
  const guessedOf = (id: PlayerId) => guesses.filter((g) => g.playerId === id);

  if (modern)
    return (
      <>
        <div className="visit-player">
          <strong>
            <Person id={juggler.id} /> is juggling
          </strong>
          <span>{guesses.length} of 5</span>
        </div>
        {guesses.map((g, i) => (
          <button
            className="popup-guess"
            key={i}
            aria-label={
              'Remove ' + state.players[g.playerId]?.name + ' · ' + getCharacter(g.characterId).name
            }
            onClick={() => save(guesses.filter((_, j) => i !== j))}
          >
            <Person id={g.playerId} />
            <Art id={g.characterId} />
            {getCharacter(g.characterId).name}
          </button>
        ))}
        {who ? (
          <>
            <div className="popup-tokens">
              {gameScript(state).characterIds.map((id) => (
                <button
                  key={id}
                  disabled={guessedOf(who).some((g) => g.characterId === id)}
                  onClick={() => {
                    if (guesses.length < 5) save([...guesses, { playerId: who, characterId: id }]);
                    setWho(null);
                  }}
                >
                  <Art id={id} />
                  {getCharacter(id).name}
                </button>
              ))}
            </div>
            <button onClick={() => setWho(null)}>Change player</button>
          </>
        ) : (
          <>
            {guesses.length < 5 && (
              <GameCircle
                state={state}
                choose={setWho}
                marks={[{ id: juggler.id, label: 'Juggler', kind: 'by' }]}
                picked={guesses.map((g) => g.playerId)}
              >
                <strong>{juggler.name}</strong>
                <small>Guess {guesses.length + 1} of 5</small>Pick a player
              </GameCircle>
            )}
            <button
              className={guesses.length === 5 ? 'primary' : 'early-guesses'}
              disabled={!guesses.length}
              onClick={onClose}
            >
              {guesses.length === 5
                ? 'Record all 5 guesses'
                : guesses.length
                  ? 'Finish with ' + guesses.length + (guesses.length === 1 ? ' guess' : ' guesses')
                  : 'Record guesses'}
            </button>
          </>
        )}
      </>
    );
  if (who) {
    const already = guessedOf(who);
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="row">
          <strong className="grow">
            {juggler.name} guesses {state.players[who]?.name} is the…
          </strong>
          <button onClick={() => setWho(null)}>Back</button>
        </div>
        <CharacterGrid
          tight
          choices={gameScript(state).characterIds.map((id) => ({
            character: getCharacter(id),
            selected: already.some((g) => g.characterId === id),
          }))}
          onPick={(c) => {
            if (!already.some((g) => g.characterId === c.id)) {
              save([...guesses, { playerId: who, characterId: c.id }]);
            }
            setWho(null);
          }}
        />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="row">
        <strong className="grow">{juggler.name}'s guesses (Juggler)</strong>
        <button className="primary" onClick={onClose}>
          Done
        </button>
      </div>
      <span className="muted" style={{ fontSize: '0.9rem' }}>
        {guesses.length} of 5. Tap a player, then the character guessed.
      </span>
      <TownSquare
        state={state}
        onPlayerTap={(id) => (guesses.length < 5 ? setWho(id) : undefined)}
        seat={(p) => {
          const latest = guessedOf(p.id).at(-1);
          return {
            highlight: latest !== undefined,
            ...(latest && {
              token: <CharacterToken character={getCharacter(latest.characterId)} size="100%" />,
            }),
          };
        }}
      />
      {guesses.length > 0 && (
        <ul className="list">
          {guesses.map((g) => (
            <li
              key={`${g.playerId}-${g.characterId}`}
              className="row notice info"
              style={{ fontWeight: 400 }}
            >
              <span className="grow">
                {state.players[g.playerId]?.name} as the {getCharacter(g.characterId).name}
              </span>
              <button
                className="icon-button"
                aria-label={`Remove ${state.players[g.playerId]?.name} as the ${getCharacter(g.characterId).name}`}
                onClick={() => save(guesses.filter((x) => x !== g))}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
