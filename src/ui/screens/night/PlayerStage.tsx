import { useState } from 'react';
import { evilInfoCard } from '../../../engine/night/brief';
import { playerLabel, seatedPlayers } from '../../../engine/selectors/players';
import { GrimoireView } from '../../components/GrimoireView';
import { PlayerPicker } from '../../components/PlayerPicker';
import { believedTitle, type StepEnv } from './stepEnv';
import { PlayerMode } from './PlayerMode';
import { EvilInfoView, NumberView, OneOfTwoView, YesNoView } from './PlayerCards';

/** What the player sees while holding the phone. */
export function PlayerStage({ env }: { env: StepEnv }) {
  const { step, behaviour, state, runner } = env;
  const toResult = () => env.set({ stage: 'result' });

  if (step.kind === 'minioninfo' || step.kind === 'demoninfo' || step.kind === 'travellerinfo') {
    return (
      <PlayerMode onStorytellerUnlock={toResult}>
        <EvilInfoView card={evilInfoCard(state, step)} />
      </PlayerMode>
    );
  }
  if (!behaviour) return <PlayerMode onStorytellerUnlock={toResult} />;

  const title = believedTitle(env);
  switch (behaviour.kind) {
    case 'choose':
      if (runner.view === 'answer' && typeof runner.answer === 'boolean') {
        return (
          <PlayerMode title={title} onStorytellerUnlock={toResult}>
            <YesNoView value={runner.answer} />
          </PlayerMode>
        );
      }
      return <ChoosePlayers env={env} />;
    case 'number':
      return (
        <PlayerMode title={title} message={`${behaviour.prompt}:`} onStorytellerUnlock={toResult}>
          <NumberView value={typeof runner.answer === 'number' ? runner.answer : 0} />
        </PlayerMode>
      );
    case 'oneOfTwo': {
      const info = state.startingInfo[behaviour.rules.holderId];
      return (
        <PlayerMode title={title} onStorytellerUnlock={toResult}>
          {info && <OneOfTwoView state={state} info={info} />}
        </PlayerMode>
      );
    }
    case 'grimoire':
      return (
        <PlayerMode title={title} message="The Grimoire" onStorytellerUnlock={toResult}>
          <GrimoireView state={state} />
        </PlayerMode>
      );
  }
}

/** The player picks players, then confirms. Confirming locks the phone for the hand-back. */
function ChoosePlayers({ env }: { env: StepEnv }) {
  const { state, behaviour, ctx } = env;
  const [selected, setSelected] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  if (behaviour?.kind !== 'choose' || !ctx) return null;
  const players = seatedPlayers(state);
  const done = selected.length === behaviour.count;
  const names = selected.map((id) => state.players[id]?.name).join(' and ');

  if (confirming) {
    return (
      <PlayerMode title={believedTitle(env)} message="Is this right?">
        <div className="player-name-big">You chose {names}.</div>
        <div className="row" style={{ width: '100%' }}>
          <button className="grow" style={{ minHeight: 56 }} onClick={() => setConfirming(false)}>
            Change
          </button>
          <button
            className="grow primary"
            style={{ minHeight: 56 }}
            onClick={() => env.set({ stage: 'handback', choices: selected })}
          >
            Confirm
          </button>
        </div>
      </PlayerMode>
    );
  }

  return (
    <PlayerMode
      title={believedTitle(env)}
      message={behaviour.prompt}
      footer={
        <button
          className="primary"
          style={{ minHeight: 56, opacity: done ? 1 : 0.5 }}
          disabled={!done}
          onClick={() => setConfirming(true)}
        >
          {done
            ? 'Done'
            : `Choose ${behaviour.count - selected.length} more player${behaviour.count - selected.length > 1 ? 's' : ''}`}
        </button>
      }
    >
      <PlayerPicker
        players={players}
        storytellerSlot={state.storytellerSlot}
        selfId={ctx.actor.id}
        count={behaviour.count}
        allowSelf={behaviour.allowSelf}
        selected={selected}
        onChange={setSelected}
      />
      {!behaviour.allowSelf && (
        <div className="muted" style={{ fontSize: '0.9rem' }}>
          You can't choose yourself ({playerLabel(state, ctx.actor.id)}).
        </div>
      )}
    </PlayerMode>
  );
}
