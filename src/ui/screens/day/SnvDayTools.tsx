import { useState } from 'react';
import { newId } from '../../../app/ids';
import { getCharacter } from '../../../data/characters';
import { getScript } from '../../../data/scripts';
import type { GameState, PlayerState } from '../../../engine/model/state';
import type { PlayerId } from '../../../engine/model/types';
import { characterOf, characterSummary, seatedPlayers } from '../../../engine/selectors/players';
import { abilityStatus, impairment, vortoxWorks } from '../../../engine/selectors/status';
import { CharacterGrid } from '../../components/CharacterGrid';
import { CharacterToken } from '../../components/CharacterToken';
import { useGame } from '../../useGame';
import { holders, isRealUser } from './dayAbilities';
import { TownSquare } from './TownSquare';

/** Switches to someone else, e.g. an evil player claiming to be the Artist. */
function SomeoneElse({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button className="link-button" style={{ alignSelf: 'flex-start' }} onClick={onClick}>
      {label}
    </button>
  );
}

/** Why a Townsfolk's info today isn't simply true (the Vortox, drunk, poisoned), or null. */
function infoWarning(state: GameState, player: PlayerState): string | null {
  const status = abilityStatus(state, player.id);
  if (status.soberAndHealthy) return null;
  // "Even if they are drunk or poisoned, it must be false."
  if (characterOf(player)?.team === 'townsfolk' && vortoxWorks(state)) {
    return 'The Vortox is in play: what you tell them must be false.';
  }
  const why = impairment(state, player.id);
  return why ? `${why.replace("they're", "They're")}: any answer is your call.` : null;
}

/**
 * What the Flowergirl and Town Crier learn tonight, and who to watch for. Recording nominations
 * fills these in; they can be changed by hand too. Only shown when one of them is in play, so
 * only with the grimoire showing.
 */
export function DayFlagsCard({ state, day }: { state: GameState; day: number }) {
  const { dispatch } = useGame();
  const flowergirl = holders(state, 'flowergirl').length > 0;
  const towncrier = holders(state, 'towncrier').length > 0;
  const gossip = holders(state, 'gossip').length > 0;
  if (!flowergirl && !towncrier && !gossip) return null;
  const flags = state.dayFlags[day] ?? {
    demonVoted: false,
    minionNominated: false,
    gossipTrue: false,
  };
  const toggle = (flag: 'demonVoted' | 'minionNominated' | 'gossipTrue', label: string) => (
    <button
      className={`chip${flags[flag] ? ' selected' : ''}`}
      aria-pressed={flags[flag]}
      onClick={() => dispatch({ type: 'DayFlagSet', flag, value: !flags[flag] })}
    >
      {flags[flag] ? '✓ ' : ''}
      {label}
    </button>
  );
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
        {gossip && toggle('gossipTrue', "The Gossip's statement was true")}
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

/** The Artist's one yes/no question: record the answer (it uses up their ability). */
export function ArtistSheet({
  artist,
  onClose,
  onSomeoneElse,
}: {
  artist: PlayerState;
  onClose: () => void;
  onSomeoneElse: () => void;
}) {
  const { state, dispatch } = useGame();
  const warning = infoWarning(state, artist);
  const real = isRealUser(state, 'artist', artist.id);
  const answer = (value: 'yes' | 'no' | 'unknown') => {
    if (!real) return onClose();
    dispatch(
      { type: 'ArtistAnswered', artistId: artist.id, answer: value },
      {
        type: 'ReminderAdded',
        reminderId: newId(),
        playerId: artist.id,
        label: 'No Ability',
        sourceCharacterId: 'artist',
        sourcePlayerId: null,
        expires: 'never',
      },
    );
    onClose();
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <strong>{artist.name} asks a question (Artist)</strong>
      <SomeoneElse onClick={onSomeoneElse} label="Someone else (a bluff)?" />
      {!real && (
        <p className="notice warning">
          Bluff: {artist.name} is really the {characterSummary(artist)}, not the Artist. This is
          just so you look busy: nothing is recorded.
        </p>
      )}
      {real && (
        <p className={`notice ${warning ? 'warning' : 'info'}`}>
          {warning ?? 'Answer truthfully: Yes, No, or "I don’t know" if it can’t be answered.'}
        </p>
      )}
      <div className="row">
        <button className="grow" onClick={() => answer('yes')}>
          Yes
        </button>
        <button className="grow" onClick={() => answer('no')}>
          No
        </button>
        <button className="grow" onClick={() => answer('unknown')}>
          I don't know
        </button>
      </div>
      <button onClick={onClose}>Not now</button>
    </div>
  );
}

/**
 * The Juggler's public guesses (up to 5): tap a player, then the character they guessed. It
 * happens in front of everyone, so this shows names and guesses only, nothing about who's really
 * who. It looks the same for a real Juggler and for someone faking it, and every guess saves as
 * it's tapped. Only the real Juggler wakes tonight.
 */
export function JugglerSheet({
  juggler,
  onClose,
  onSomeoneElse,
}: {
  juggler: PlayerState;
  onClose: () => void;
  onSomeoneElse: () => void;
}) {
  const { state, dispatch } = useGame();
  const day = state.phase.kind === 'day' ? state.phase.day : 0;
  const guesses =
    state.jugglerGuesses.find((g) => g.jugglerId === juggler.id && g.day === day)?.guesses ?? [];
  const [who, setWho] = useState<PlayerId | null>(null);
  const save = (next: typeof guesses) =>
    dispatch({ type: 'JugglerGuessed', jugglerId: juggler.id, guesses: next });
  const guessedOf = (id: PlayerId) => guesses.filter((g) => g.playerId === id);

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
          choices={getScript(state.scriptId).characterIds.map((id) => ({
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
      <SomeoneElse onClick={onSomeoneElse} label="Someone else?" />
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
