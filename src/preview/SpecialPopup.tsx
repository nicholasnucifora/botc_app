import { useState } from 'react';
import { getCharacter } from '../data/characters';
import { TROUBLE_BREWING } from '../data/scripts';
import { buildGame, until, type SeatSpec } from '../engine/testing/builders';
import { alignmentOf, seatedPlayers } from '../engine/selectors/players';
import { angelCases, canProtect } from '../engine/selectors/angel';
import {
  canPair,
  mayRegister,
  validRegistration,
} from '../engine/characters/storyteller/revolutionary';
import { stormChoices } from '../engine/characters/storyteller/stormCatcher';
import { knavesIssue } from '../engine/characters/storyteller/knaves';
import { canLibrarianKill, librarianDeath } from '../engine/characters/storyteller/hellsLibrarian';
import { amigoChoices, pendingGnome } from '../engine/day/gnome';
import { characterChoices } from '../engine/night/characterInfo';
import { nightContext } from '../engine/night/brief';
import { cacklejack, notMeEvent } from '../engine/characters/travellers/cacklejack';
import { allAnswered, type Answers } from '../engine/resolution/decisions';
import type { GameState } from '../engine/model/state';
import type { GameEvent } from '../engine/model/events';
import { ConsequenceFields } from '../ui/screens/game/ConsequenceFields';
import { Ruling } from '../ui/screens/day/Ruling';
import { ChoiceCircle } from './ChoiceCircle';
import { Tokens, Decisions } from './DayActions';
import { Face } from './People';
import { players } from './sample';
import type { Special } from './popupExamples';

type Props = { state: GameState; done: () => void };
const roles: Record<Special, string> = {
  protection: 'angel',
  angel: 'angel',
  pair: 'revolutionary',
  registration: 'revolutionary',
  favourite: 'stormcatcher',
  hosts: 'knaves',
  amigo: 'gnome',
  librarian: 'hellslibrarian',
  character: 'cacklejack',
};

// Start each example from its own fictional table. Do not open a location or a game store.
function sampleGame(sample: Special) {
  const role = roles[sample];
  const seats: SeatSpec[] = players.map((p) => [p.name, p.role]);
  const events: GameEvent[] = [{ type: 'StorytellerSet', name: 'Robin', rosterId: null }];
  if (sample === 'amigo' || sample === 'character') seats.push(['Ivy', role, 'good']);
  else events.push({ type: 'StorytellerCharacterAdded', characterId: role });
  if (sample === 'registration')
    events.push(
      { type: 'RevolutionariesPaired', playerIds: ['felix', 'jade'] },
      { type: 'RevolutionaryDrawSet', draw: 'good' },
    );
  if (sample === 'angel') events.push({ type: 'AngelProtectionSet', playerIds: ['maya'] });
  if (['angel', 'registration', 'librarian', 'character'].includes(sample))
    events.push(...until({ kind: 'day', day: 1 }));
  if (sample === 'angel')
    events.push({ type: 'NominationsOpened' }, { type: 'Executed', playerId: 'maya' });
  if (sample === 'character')
    events.push(notMeEvent('ivy', 'theo', 'safe'), { type: 'NightStarted', night: 2 });
  return buildGame(seats, events);
}
const panels = {
  protection: Guests,
  pair: Guests,
  hosts: Hosts,
  favourite: Favourite,
  amigo: Amigo,
  angel: Consequence,
  registration: Registration,
  librarian: Silence,
  character: Change,
};
export function SpecialPopup({ sample, done }: { sample: Special; done: () => void }) {
  const [state] = useState(() => sampleGame(sample));
  const props = { state, done };
  const Panel = panels[sample];
  return (
    <div className="tool-content special-case">
      <Panel {...props} pair={sample === 'pair'} />
    </div>
  );
}
function Guests({ state, done, pair }: Props & { pair: boolean }) {
  const [ids, pick] = useState<string[]>([]);
  const [first, second] = ids;
  const names = ids.map((id) => state.players[id]!.name).join(' · ');
  return (
    <>
      <p>
        {pair
          ? 'Ask two neighbours if they both want to team up. Pick the first to draw, then their neighbour.'
          : 'Tap each newcomer who agrees to be protected. Tap again to remove them.'}
      </p>
      <ChoiceCircle
        players={seatedPlayers(state)}
        picked={ids}
        ordered={pair}
        allowed={(id) =>
          ids.includes(id) ||
          (pair ? !second && (!first || canPair(state, first, id)) : canProtect(state, id))
        }
        choose={(id) => pick(ids.includes(id) ? ids.filter((v) => v !== id) : [...ids, id])}
      >
        <strong>
          {pair
            ? second
              ? names
              : first
                ? 'Who sits next to ' + names + '?'
                : 'Who draws first?'
            : ids.length
              ? ids.length + ' protected'
              : 'Who is protected?'}
        </strong>
      </ChoiceCircle>
      {!pair && names && <strong>{names}</strong>}
      {second && pair && <p>Announce that they share a team without saying which one.</p>}
      <button className="primary" disabled={pair ? !second : !first} onClick={done}>
        {pair ? 'Both agree · Mark the pair' : 'Confirm protection'}
      </button>
    </>
  );
}
function Hosts({ state, done }: Props) {
  const [other, choose] = useState('');
  const [liar, pick] = useState('');
  const first = state.storyteller!.name;
  const candidates = ['Finn', 'Zoe', 'Alex'].filter(
    (name) => !knavesIssue(state, { name, rosterId: null }),
  );
  return (
    <>
      <p>
        {other
          ? 'Decide privately who will lie. You can swap once at dusk if you both agree.'
          : 'Who will run the game with ' + first + '?'}
      </p>
      {(other ? [first, other] : candidates).map((name) => (
        <button
          key={name}
          className="guess"
          aria-pressed={liar === name}
          onClick={() => (other ? pick(name) : choose(name))}
        >
          <Face name={name} />
          {name}
          {liar && (name === liar ? ' · Lies' : ' · Tells the truth')}
        </button>
      ))}
      {other && (
        <>
          <button className="primary" disabled={!liar} onClick={done}>
            Save Storytellers
          </button>
          <button
            className="secondary"
            onClick={() => {
              choose('');
              pick('');
            }}
          >
            Choose someone else
          </button>
        </>
      )}
    </>
  );
}
function Favourite({ done }: { done: () => void }) {
  const [role, pick] = useState('');
  return (
    <>
      <p>
        Which good character will you announce? They can be on the script without being in the bag.
      </p>
      <Tokens ids={stormChoices(TROUBLE_BREWING)} selected={role} choose={pick} />
      {role && (
        <strong>Announce that the Storm Catcher favours the {getCharacter(role).name}.</strong>
      )}
      <button disabled={!role} className="primary" onClick={done}>
        Confirm character
      </button>
    </>
  );
}
function Amigo({ state, done }: Props) {
  const actor = pendingGnome(state)!;
  const [id, pick] = useState('');
  const choices = amigoChoices(state, actor);
  const player = state.players[id];
  const side = alignmentOf(actor);
  return (
    <>
      <p>Choose another player who registers as {side}. Keep the team private.</p>
      <ChoiceCircle
        players={seatedPlayers(state)}
        allowed={(id) => choices.some((p) => p.id === id)}
        choose={pick}
        marks={[
          { id: actor.id, label: 'Gnome', kind: 'by', ribbon: 'Gnome' },
          ...(player ? [{ id, label: 'Amigo', kind: 'target' as const, ribbon: 'Amigo' }] : []),
        ]}
      >
        <strong>{actor.name}’s amigo</strong>
        {player?.name}
      </ChoiceCircle>
      {player && (
        <>
          {alignmentOf(player) !== side && (
            <p>
              This counts {player.name} as {side} for the Gnome.
            </p>
          )}
          <p className="sample-call">
            <strong>Tell everyone</strong>
            {player.name} is {actor.name}’s amigo.
          </p>
        </>
      )}
      <button className="primary" disabled={!player} onClick={done}>
        Pair announced
      </button>
    </>
  );
}
function Consequence({ state, done }: Props) {
  const [id, pick] = useState('');
  const entry = angelCases(state)[0]!;
  const victim = state.players[entry.victimId]!;
  if (id)
    return (
      <>
        <strong>Private reminder for {state.players[id]!.name}</strong>
        <ConsequenceFields state={state} source="Angel" target={id} reminder={null} onSave={done} />
        <button className="secondary" onClick={() => pick('')}>
          Change player
        </button>
      </>
    );
  return (
    <>
      <p>
        {victim.name} <strong className="outcome loss">died</strong> under protection. Consider who
        nominated them or led the push.
      </p>
      <ChoiceCircle players={seatedPlayers(state)} choose={pick}>
        <strong>Who was responsible?</strong>
      </ChoiceCircle>
      <div className="tool-grid">
        <button onClick={done}>Decide later</button>
        <button onClick={done}>No consequence</button>
      </div>
    </>
  );
}
function Registration({ state, done }: Props) {
  const [id, pick] = useState('');
  const [role, choose] = useState('');
  const [flip, toggle] = useState(false);
  const player = state.players[id];
  if (!player)
    return (
      <>
        <p>Once per game, one member of the pair can register differently for one check.</p>
        <ChoiceCircle
          players={seatedPlayers(state)}
          allowed={(id) => mayRegister(state, id)}
          choose={pick}
        >
          <strong>Who registers differently?</strong>
        </ChoiceCircle>
      </>
    );
  const side = alignmentOf(player) === 'good' ? 'evil' : 'good';
  const ready = validRegistration(state, {
    type: 'RevolutionaryRegistered',
    playerId: id,
    alignment: flip ? side : null,
    characterId: role || null,
  });
  return (
    <>
      <p>
        {player.name} is {alignmentOf(player)}, the {getCharacter(player.characterId!).name}. Their
        actual team and ability stay the same.
      </p>
      <div className="tool-grid">
        <button aria-pressed={flip} onClick={() => toggle(!flip)}>
          Register as {side}
        </button>
        <button
          onClick={() => {
            pick('');
            choose('');
            toggle(false);
          }}
        >
          Change player
        </button>
      </div>
      <Tokens
        ids={characterChoices(state).filter((r) => r !== player.characterId)}
        selected={role}
        choose={(r) => choose(role === r ? '' : r)}
      />
      {ready && (
        <strong>
          {player.name} registers as{' '}
          {[flip && side, role && 'the ' + getCharacter(role).name].filter(Boolean).join(' and ')}{' '}
          for this check.
        </strong>
      )}
      <button className="primary" disabled={!ready} onClick={done}>
        Mark used at the table
      </button>
    </>
  );
}
function Silence({ state, done }: Props) {
  const [id, pick] = useState('');
  const [answers, answer] = useState<Answers>({});
  if (!id)
    return (
      <>
        <p>Review an immediate death for breaking silence. A reminder alone never kills.</p>
        <ChoiceCircle
          players={seatedPlayers(state)}
          allowed={(id) => canLibrarianKill(state, id)}
          choose={pick}
        >
          <strong>Who broke silence?</strong>
        </ChoiceCircle>
      </>
    );
  const proposal = librarianDeath(state, id, answers, () => 'silence');
  return (
    <>
      <strong>Hell’s Librarian · {state.players[id]!.name}</strong>
      <Decisions state={state} decisions={proposal.decisions} answers={answers} answer={answer} />
      <Ruling state={state} proposal={proposal} start={{ kind: 'death' }} answers={answers} />
      {proposal.blocked && <p>{proposal.blocked}</p>}
      <button
        className="primary"
        disabled={!!proposal.blocked || !allAnswered(proposal.decisions, answers)}
        onClick={done}
      >
        {proposal.win ? 'Confirm · ' + proposal.win.winner + ' wins' : 'Confirm outcome'}
      </button>
      <button
        className="secondary"
        onClick={() => {
          pick('');
          answer({});
        }}
      >
        Change player
      </button>
    </>
  );
}
function Change({ state, done }: Props) {
  const [answers, set] = useState<Answers>({});
  const behaviour = cacklejack.night!;
  if (behaviour.kind !== 'decide') return null;
  const ctx = nightContext(state, 2, state.players.ivy!, () => 'change');
  const decisions = behaviour.decisions(ctx, answers);
  const next = decisions.find((d) => !allAnswered([d], answers));
  const last = Object.keys(answers).at(-1);
  return (
    <>
      {last && (
        <button
          className="secondary"
          onClick={() => set(Object.fromEntries(Object.entries(answers).slice(0, -1)))}
        >
          Back to previous choice
        </button>
      )}
      {next?.pick === 'character' ? (
        <>
          <p>{next.question}</p>
          <Tokens
            ids={next.options.map((o) => o.value)}
            choose={(value) => set({ ...answers, [next.id]: value })}
          />
        </>
      ) : next ? (
        <Decisions state={state} decisions={[next]} answers={answers} answer={set} />
      ) : (
        <>
          <p>{behaviour.resolve(ctx, answers).summary}</p>
          <button className="primary" onClick={done}>
            Confirm change
          </button>
        </>
      )}
    </>
  );
}
