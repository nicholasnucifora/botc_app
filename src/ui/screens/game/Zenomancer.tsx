import { useRedesign } from '../../redesign';
import { GameCircle } from '../../components/GameCircle';
import { HoldButton } from '../../components/HoldButton';
import { useState } from 'react';
import { getCharacter } from '../../../data/characters';
import {
  canHaveGoal,
  currentGoals,
  goalFor,
  zenomancerInPlay,
} from '../../../engine/characters/storyteller/zenomancer';
import { ZENOMANCER_NOTE_LENGTH } from '../../../engine/model/events';
import type { PlayerState, ZenomancerGoal } from '../../../engine/model/state';
import { playerLabel } from '../../../engine/selectors/players';
import { CharacterToken } from '../../components/CharacterToken';
import { GrimoireView } from '../../components/GrimoireView';
import { Sheet } from '../../components/Sheet';
import { useGame } from '../../useGame';
import { PhoneHolders } from '../night/phoneHolders';
import { PlayerMode } from '../night/PlayerMode';
import { Person } from './ConsequenceForm';

export interface ZenomancerMessage {
  playerId: string;
  kind: 'goal' | 'clue';
  text: string;
}
type Open = (id?: string) => void;

const labels = {
  draft: 'Ready to give',
  active: 'In progress',
  achieved: 'True clue due',
  rewarded: 'Clue given',
};

export function ZenomancerCard({
  player,
  message,
  onDone,
}: {
  player: PlayerState;
  message: ZenomancerMessage;
  onDone: () => void;
}) {
  return (
    <PhoneHolders.Provider value={[player]}>
      <PlayerMode title="Zenomancer" onStorytellerUnlock={onDone}>
        <CharacterToken character={getCharacter('zenomancer')} size={68} tight />
        <div className="section-title">
          {message.kind === 'goal' ? 'Your private goal' : 'Your true clue'}
        </div>
        <div className="player-message zen-note" dir="auto">
          {message.text}
        </div>
        {message.kind === 'goal' && (
          <div className="muted">
            Achieve this and the Storyteller will give you one true clue about the game.
          </div>
        )}
      </PlayerMode>
    </PhoneHolders.Provider>
  );
}

/** Private dusk and grimoire reminder. Completed goals stay accessible on the owner's seat. */
export function ZenomancerGoals({ open, dusk = false }: { open: Open; dusk?: boolean }) {
  const { state } = useGame();
  if (!zenomancerInPlay(state)) return null;
  const goals = currentGoals(state).filter((g) => g.stage !== 'rewarded');
  const first = state.zenomancerGoals.length === 0;
  if (!first && !goals.length && dusk) return null;
  return (
    <section className="card angel-stack">
      <div className="row">
        <CharacterToken character={getCharacter('zenomancer')} size={40} tight />
        <strong className="grow">Zenomancer</strong>
        {!first && (
          <button className="chip" onClick={() => open()}>
            Add goal
          </button>
        )}
      </div>
      {first && (
        <>
          <div>
            {dusk
              ? 'Wake one player at a time to show a written goal. You can also give goals later, privately by day or at night.'
              : 'Take a player aside or show them a written goal at night. Dead players and Travellers can join too.'}
          </div>
          <button onClick={() => open()}>Give a private goal</button>
        </>
      )}
      {goals.map((g) => (
        <button key={g.playerId} className="list-button zen-entry" onClick={() => open(g.playerId)}>
          <span className="action-text">
            <span>
              <Person id={g.playerId} />{' '}
              <span className={g.stage === 'active' ? 'muted' : 'zen-due'}>
                {' '}
                · {labels[g.stage]}
              </span>
            </span>
            <span className="action-hint">{g.goal}</span>
          </span>
          <span aria-hidden="true">›</span>
        </button>
      ))}
    </section>
  );
}

export function ZenomancerAction({ playerId, open }: { playerId: string; open: Open }) {
  const { state } = useGame();
  if (!canHaveGoal(state, playerId)) return null;
  const current = goalFor(state, playerId);
  return (
    <button className="list-button" onClick={() => open(playerId)}>
      <span className="action-text">
        {current ? 'Zenomancer goal' : 'Give a private goal'}
        <span className="action-hint">{current ? labels[current.stage] : 'Zenomancer'}</span>
      </span>
      <span aria-hidden="true">›</span>
    </button>
  );
}

interface EditorProps {
  playerId: string | undefined;
  pick: (id: string) => void;
  show: (message: ZenomancerMessage) => void;
  close: () => void;
}
export function ZenomancerEditor({ playerId, pick, close, show }: EditorProps) {
  const { state } = useGame();
  const modern = useRedesign();
  const current = playerId ? goalFor(state, playerId) : undefined;
  return (
    <Sheet title="Private goal" tall label="Zenomancer" onClose={close}>
      <div className="row">
        <strong className="grow">
          Zenomancer
          {playerId && (
            <>
              {' '}
              · <Person id={playerId} />
            </>
          )}
        </strong>
        {!modern && (
          <button className="chip" onClick={close}>
            Close
          </button>
        )}
      </div>
      {!playerId ? (
        <>
          <strong>Who gets a goal?</strong>
          <div className="muted">Choose anyone, including a dead player or a Traveller.</div>
          {modern ? (
            <GameCircle
              state={state}
              allowed={(id) => canHaveGoal(state, id)}
              picked={state.seating.filter((id) => !!goalFor(state, id))}
              choose={pick}
            />
          ) : (
            <GrimoireView
              state={state}
              bluffs="none"
              showGoals
              seat={(p) => ({
                disabled: !canHaveGoal(state, p.id),
                highlight: !!goalFor(state, p.id),
              })}
              onPlayerTap={(id) => {
                if (canHaveGoal(state, id)) pick(id);
              }}
            />
          )}
        </>
      ) : (
        <GoalEditor
          key={playerId}
          playerId={playerId}
          current={current}
          close={close}
          show={show}
        />
      )}
    </Sheet>
  );
}

const suggestions = [
  'Get three people to make the same public claim.',
  'Convince two players to swap hats without telling them why.',
  'Predict who will be executed and tell the Storyteller before nominations.',
];

function GoalEditor({
  playerId,
  current,
  show,
  close,
}: {
  playerId: string;
  current: ZenomancerGoal | undefined;
  show: EditorProps['show'];
  close: () => void;
}) {
  const { state, dispatch } = useGame();
  const modern = useRedesign();
  const [editing, edit] = useState(false);
  const [goal, setGoal] = useState(current?.stage === 'rewarded' ? '' : (current?.goal ?? ''));
  const [clue, setClue] = useState(current?.stage === 'achieved' ? (current.clue ?? '') : '');
  const changedClue =
    current?.stage === 'achieved' && !!clue.trim() && current.clue !== clue.trim();
  const name = playerLabel(state, playerId);
  const night = state.phase.kind === 'night';
  const give = (kind: 'goal' | 'clue', text: string) => show({ kind, playerId, text });
  const saveGoal = (given: boolean, onPhone = false) => {
    if (!goal.trim()) return;
    dispatch({ type: 'ZenomancerGoalSet', playerId, goal: goal.trim(), given });
    if (onPhone) give('goal', goal.trim());
    else close();
  };
  const reward = (onPhone: boolean) => {
    const text = clue.trim();
    if (onPhone && !text) return;
    dispatch({ type: 'ZenomancerClueGiven', playerId, clue: text || null });
    if (onPhone) give('clue', text);
    else close();
  };
  const remove = () => {
    dispatch({ type: 'ZenomancerGoalRemoved', playerId });
    close();
  };
  const instruction = night
    ? 'Wake them alone. Put them back to sleep after showing the note.'
    : 'Take them aside before showing the note.';
  if (!current || current.stage === 'draft' || editing)
    return (
      <>
        <label htmlFor="zen-goal">
          <strong>Private goal</strong>
        </label>
        <textarea
          id="zen-goal"
          rows={3}
          className="text-input"
          placeholder="What would you like them to do?"
          maxLength={ZENOMANCER_NOTE_LENGTH}
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
        />
        <span className="muted">Goals and clues you give appear in Game review.</span>
        {!goal.trim() && (
          <details className="zen-ideas">
            <summary>Goal ideas</summary>
            {suggestions.map((idea) => (
              <button key={idea} onClick={() => setGoal(idea)}>
                {idea}
              </button>
            ))}
          </details>
        )}
        <small className="muted">{instruction}</small>
        <button
          className="primary zen-show"
          disabled={!goal.trim()}
          onClick={() => saveGoal(true, true)}
        >
          Show {name} the goal
        </button>
        {modern ? (
          goal.trim() && (
            <HoldButton label="Goal given in person" onComplete={() => saveGoal(true)} />
          )
        ) : (
          <button className="zen-show" disabled={!goal.trim()} onClick={() => saveGoal(true)}>
            I told them privately
          </button>
        )}
        {current?.stage !== 'active' && goal.trim() && goal.trim() !== current?.goal && (
          <button className="link-button" onClick={() => saveGoal(false)}>
            Save for later
          </button>
        )}
        {current?.stage === 'draft' && (
          <button className="link-button" onClick={remove}>
            Discard draft
          </button>
        )}
      </>
    );
  return (
    <>
      <div className="section-title">{labels[current.stage]}</div>
      <div className="zen-note">{current.goal}</div>
      {current.stage === 'active' ? (
        <>
          <div className="muted">
            You decide when they’ve done it. Then give them one true clue in private.
          </div>
          <button
            className="primary"
            onClick={() => dispatch({ type: 'ZenomancerGoalAchieved', playerId })}
          >
            Goal achieved
          </button>
          <button onClick={() => give('goal', current.goal)}>Show goal again</button>
          <div className="row">
            <button className="link-button" onClick={() => edit(true)}>
              Edit goal
            </button>
            <button className="link-button" onClick={remove}>
              Retire goal
            </button>
          </div>
        </>
      ) : current.stage === 'achieved' ? (
        <>
          <label htmlFor="zen-clue">
            <strong>One true fact about the game</strong>
          </label>
          <div className="muted">
            Check the fact yourself. It must be true even if they’re drunk or poisoned.
          </div>
          <textarea
            id="zen-clue"
            rows={3}
            className="text-input"
            placeholder="Write their clue here…"
            value={clue}
            onChange={(e) => setClue(e.target.value)}
            maxLength={ZENOMANCER_NOTE_LENGTH}
          />
          <small className="muted">{instruction}</small>
          <span className="muted">The clue you give appears in Game review.</span>
          <button className="primary zen-show" disabled={!clue.trim()} onClick={() => reward(true)}>
            Show {name} the clue
          </button>
          {modern ? (
            <HoldButton label="Clue given in person" onComplete={() => reward(false)} />
          ) : (
            <button onClick={() => reward(false)}>I gave the clue privately</button>
          )}
          <button
            className="link-button"
            onClick={() => {
              if (changedClue)
                dispatch({ type: 'ZenomancerCluePrepared', playerId, clue: clue.trim() });
              close();
            }}
          >
            {changedClue ? 'Save clue for later' : 'Remind me later'}
          </button>
        </>
      ) : (
        <>
          {current.stage === 'rewarded' && current.clue ? (
            <>
              <div className="notice ok zen-note">{current.clue}</div>
              <button onClick={() => give('clue', current.clue!)}>Show clue again</button>
            </>
          ) : (
            <div className="muted">Clue given in person.</div>
          )}
          <button onClick={() => edit(true)}>Give another goal</button>
        </>
      )}
    </>
  );
}
