import { SavantCard } from '../ui/screens/day/SavantTool';
import { DemonBluffs } from '../ui/screens/day/DemonBluffs';
import { ZenomancerCard } from '../ui/screens/game/Zenomancer';
import {
  PlayerStage,
  ChoiceHandBack,
  type PlayerStageProps,
} from '../ui/screens/night/PlayerStage';
import { PhoneHolders } from '../ui/screens/night/phoneHolders';

export function PlayerExample(props: PlayerStageProps) {
  const { step, state, runner } = props.env;
  const done = () => props.env.set({ stage: 'result' });
  if (step.id === 'savant')
    return (
      <SavantCard
        statements={['The Demon is sitting next to a Minion.', 'Both of your neighbours are good.']}
        onDone={done}
      />
    );
  if (step.id === 'bluffs') return <DemonBluffs bluffs={state.bluffs} onDone={done} />;
  if (step.id === 'goal' || step.id === 'clue')
    return (
      <ZenomancerCard
        player={state.players.maya!}
        message={{
          kind: step.id,
          playerId: 'maya',
          text:
            step.id === 'goal'
              ? 'Get three players to say the same character name before nominations open.'
              : 'One of your neighbours is a Minion.',
        }}
        onDone={done}
      />
    );
  if (step.kind === 'travellerinfo' || step.duchess || step.storm)
    return <PlayerStage {...props} />;
  return (
    <PhoneHolders.Provider value={step.actorIds.flatMap((id) => state.players[id] ?? [])}>
      {runner.stage === 'handback' ? (
        <ChoiceHandBack env={props.env} />
      ) : (
        <PlayerStage {...props} />
      )}
    </PhoneHolders.Provider>
  );
}
