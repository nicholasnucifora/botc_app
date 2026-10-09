import { useMemo, useState } from 'react';
import { newId } from '../../../app/ids';
import { getCharacter } from '../../../data/characters';
import { getScript } from '../../../data/scripts';
import { savantStatements, seededRandom } from '../../../engine/day/savant';
import type { GameState, PlayerState } from '../../../engine/model/state';
import type { PlayerId } from '../../../engine/model/types';
import { abilityWorks, impairment, vortoxWorks } from '../../../engine/selectors/status';
import { CharacterGrid } from '../../components/CharacterGrid';
import { GrimoireView } from '../../components/GrimoireView';
import { useGame } from '../../useGame';
import { holders } from './dayAbilities';

/** Why a Townsfolk's info today isn't simply true (the Vortox, drunk, poisoned), or null. */
function infoWarning(state: GameState, player: PlayerState): string | null {
  if (player.characterId !== player.believedCharacterId && player.characterId === 'drunk') {
    return "They're the Drunk: any answer is your call.";
  }
  const why = impairment(state, player.id);
  if (why) return `${why.replace("they're", "They're")}: any answer is your call.`;
  if (vortoxWorks(state) && abilityWorks(state, player.id)) {
    return 'The Vortox is in play: what you tell them must be false.';
  }
  return null;
}

/**
 * Quick toggles for what the Flowergirl and Town Crier learn tonight: tap when a Demon votes
 * or a Minion nominates. Only shown when one of them is in play.
 */
export function DayFlagsCard({ state, day }: { state: GameState; day: number }) {
  const { dispatch } = useGame();
  const flowergirl = holders(state, 'flowergirl').length > 0;
  const towncrier = holders(state, 'towncrier').length > 0;
  if (!flowergirl && !towncrier) return null;
  const flags = state.dayFlags[day] ?? { demonVoted: false, minionNominated: false };
  const toggle = (flag: 'demonVoted' | 'minionNominated', label: string) => (
    <button
      className={`chip${flags[flag] ? ' selected' : ''}`}
      aria-pressed={flags[flag]}
      onClick={() => dispatch({ type: 'DayFlagSet', flag, value: !flags[flag] })}
    >
      {flags[flag] ? '✓ ' : ''}
      {label}
    </button>
  );
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <strong>During nominations</strong>
      <span className="muted" style={{ fontSize: '0.85rem' }}>
        Tap when it happens (exiles don't count). Tonight's info uses this.
      </span>
      <div className="chip-row">
        {flowergirl && toggle('demonVoted', 'A Demon voted')}
        {towncrier && toggle('minionNominated', 'A Minion nominated')}
      </div>
    </section>
  );
}

/**
 * The Savant's visit: ideas for 2 statements (1 true, 1 false) worked out from the grimoire.
 * Tap two to record what you told them.
 */
export function SavantSheet({ savant, onClose }: { savant: PlayerState; onClose: () => void }) {
  const { state, dispatch } = useGame();
  const [round, setRound] = useState(0);
  const [chosen, setChosen] = useState<string[]>([]);
  const ideas = useMemo(
    () => savantStatements(state, savant.id, seededRandom(round * 7919 + 17)),
    [state, savant.id, round],
  );
  const warning = infoWarning(state, savant);
  const vortox = warning?.includes('Vortox');
  const toggle = (text: string) =>
    setChosen((c) => (c.includes(text) ? c.filter((t) => t !== text) : [...c, text].slice(-2)));
  const group = (title: string, list: string[], mark: string) => (
    <>
      <div className="section-title" style={{ margin: 0 }}>
        {title}
      </div>
      <div className="list">
        {list.slice(0, 4).map((text) => (
          <button
            key={text}
            className={`list-button${chosen.includes(text) ? ' selected' : ''}`}
            aria-pressed={chosen.includes(text)}
            onClick={() => toggle(text)}
          >
            {mark} {text}
          </button>
        ))}
      </div>
    </>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <strong>{savant.name} visits (Savant)</strong>
      <p className={`notice ${warning ? 'warning' : 'info'}`}>
        {vortox
          ? 'The Vortox is in play: tell them 2 false things.'
          : warning
            ? `${warning} Any 2 statements (true or false).`
            : 'Tell them 2 things: 1 true and 1 false.'}
      </p>
      {group('True', ideas.true, '✓')}
      {group('False', ideas.false, '✗')}
      <button onClick={() => setRound((r) => r + 1)}>More ideas</button>
      <div className="row">
        <button className="grow" onClick={onClose}>
          Close
        </button>
        <button
          className="grow primary"
          disabled={chosen.length !== 2}
          style={{ opacity: chosen.length === 2 ? 1 : 0.5 }}
          onClick={() => {
            dispatch({ type: 'SavantTold', savantId: savant.id, statements: chosen });
            onClose();
          }}
        >
          Record these 2
        </button>
      </div>
    </div>
  );
}

/** The Artist's one yes/no question: record the answer (it uses up their ability). */
export function ArtistSheet({ artist, onClose }: { artist: PlayerState; onClose: () => void }) {
  const { state, dispatch } = useGame();
  const warning = infoWarning(state, artist);
  const answer = (value: 'yes' | 'no' | 'unknown') => {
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
      <p className={`notice ${warning ? 'warning' : 'info'}`}>
        {warning ?? 'Answer truthfully: Yes, No, or "I don’t know" if it can’t be answered.'}
      </p>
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

/** The Juggler's public guesses (up to 5): who, and as which character. */
export function JugglerSheet({ juggler, onClose }: { juggler: PlayerState; onClose: () => void }) {
  const { state, dispatch } = useGame();
  const day = state.phase.kind === 'day' ? state.phase.day : 0;
  const existing = state.jugglerGuesses.find((g) => g.jugglerId === juggler.id && g.day === day);
  const [guesses, setGuesses] = useState(existing?.guesses ?? []);
  const [who, setWho] = useState<PlayerId | null>(null);
  const right = guesses.filter((g) => state.players[g.playerId]?.characterId === g.characterId);

  if (who) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <strong>
          {juggler.name} guesses {state.players[who]?.name} is the…
        </strong>
        <CharacterGrid
          choices={getScript(state.scriptId).characterIds.map((id) => ({
            character: getCharacter(id),
          }))}
          onPick={(c) => {
            setGuesses([
              ...guesses.filter((g) => g.playerId !== who),
              { playerId: who, characterId: c.id },
            ]);
            setWho(null);
          }}
        />
        <button onClick={() => setWho(null)}>Back</button>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <strong>{juggler.name}'s guesses (Juggler)</strong>
      <span className="muted" style={{ fontSize: '0.9rem' }}>
        Up to 5, made publicly today. Tap a player to add a guess. They learn how many were right
        tonight.
      </span>
      <GrimoireView
        state={state}
        bluffs="none"
        onPlayerTap={(id) =>
          guesses.length < 5 || guesses.some((g) => g.playerId === id) ? setWho(id) : undefined
        }
        seat={(p) => ({ highlight: guesses.some((g) => g.playerId === p.id) })}
      />
      {guesses.length > 0 && (
        <ul className="list">
          {guesses.map((g) => (
            <li key={g.playerId} className="row notice info" style={{ fontWeight: 400 }}>
              <span className="grow">
                {state.players[g.playerId]?.name} as the {getCharacter(g.characterId).name}{' '}
                {state.players[g.playerId]?.characterId === g.characterId ? '✓' : '✗'}
              </span>
              <button
                className="icon-button"
                aria-label="Remove"
                onClick={() => setGuesses(guesses.filter((x) => x.playerId !== g.playerId))}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="notice info">
        Right now: {right.length} of {guesses.length} correct.
      </p>
      <div className="row">
        <button className="grow" onClick={onClose}>
          Close
        </button>
        <button
          className="grow primary"
          disabled={guesses.length === 0}
          style={{ opacity: guesses.length > 0 ? 1 : 0.5 }}
          onClick={() => {
            dispatch({ type: 'JugglerGuessed', jugglerId: juggler.id, guesses });
            onClose();
          }}
        >
          Record guesses
        </button>
      </div>
    </div>
  );
}
