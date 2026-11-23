import { useState } from 'react';
import { useStorytellerName } from '../../../app/storyteller';
import { getCharacter } from '../../../data/characters';
import { chooseCount, chooseOptional, choosePrompt } from '../../../engine/night/behaviour';
import { evilInfoCard } from '../../../engine/night/brief';
import { asSeenBy } from '../../../engine/selectors/life';
import { alignmentOf, seatedPlayers } from '../../../engine/selectors/players';
import { CharacterGrid } from '../../components/CharacterGrid';
import { GrimoireView } from '../../components/GrimoireView';
import { PlayerPicker } from '../../components/PlayerPicker';
import { believedTitle, completeChoiceStep, completeShownStep, type StepEnv } from './stepEnv';
import { PlayerMode } from './PlayerMode';
import {
  CharacterReveal,
  EvilInfoView,
  NumberView,
  OneOfTwoView,
  PeopleView,
  PlayersView,
  TokensView,
  YesNoView,
} from './PlayerCards';
import { RichText } from '../../components/RichText';

/** What the player sees while holding the phone. */
export function PlayerStage({ env }: { env: StepEnv }) {
  const { step, behaviour, state, runner, ctx } = env;
  // Once info has been shown, unlocking moves straight on to the next step (Undo shows it again).
  const toResult = () => completeShownStep(env);
  // After showing a Fortune Teller's or Ravenkeeper's answer, the step is done too.
  const answered = () => {
    if (!completeChoiceStep(env)) env.set({ stage: 'result' });
  };

  if (step.kind === 'minioninfo' || step.kind === 'demoninfo' || step.kind === 'travellerinfo') {
    const card = evilInfoCard(state, step);
    return (
      <PlayerMode onStorytellerUnlock={toResult}>
        {step.kind === 'minioninfo' && card.minions.length > 1 && (
          <p className="notice warning" style={{ fontSize: '1.05rem' }}>
            Keep your eyes open: the Storyteller is waking the other Minions so you can all see each
            other.
          </p>
        )}
        <EvilInfoView card={card} />
      </PlayerMode>
    );
  }
  if (step.kind === 'youare') {
    const player = state.players[step.actorIds[0]!];
    return (
      <PlayerMode onStorytellerUnlock={toResult}>
        <CharacterReveal
          characterId={step.characterId!}
          caption="You are"
          alignment={player ? alignmentOf(player) : null}
        />
      </PlayerMode>
    );
  }
  if (step.kind === 'told') {
    return (
      <PlayerMode onStorytellerUnlock={toResult}>
        <CharacterReveal
          characterId={step.characterId!}
          caption={step.characterId === 'lunatic' ? 'The Lunatic' : 'This character selected you'}
        />
        {step.shownCharacterId && <TokensView characterIds={[step.shownCharacterId]} />}
        {step.message && (
          <div className="player-message">
            <RichText text={step.message} state={state} />
          </div>
        )}
      </PlayerMode>
    );
  }
  if (!behaviour || !ctx) return <PlayerMode onStorytellerUnlock={toResult} />;

  const title = believedTitle(env);
  switch (behaviour.kind) {
    case 'choose': {
      if (runner.view === 'answer' && typeof runner.answer === 'boolean') {
        return (
          <PlayerMode title={title} onStorytellerUnlock={answered}>
            <YesNoView
              value={runner.answer}
              {...(behaviour.yesNoMeaning && { meaning: behaviour.yesNoMeaning })}
            />
          </PlayerMode>
        );
      }
      const chosen = state.players[runner.choices[0] ?? '']?.name;
      if (runner.view === 'answer' && typeof runner.answer === 'string') {
        return (
          <PlayerMode title={title} onStorytellerUnlock={answered}>
            <CharacterReveal
              characterId={runner.answer}
              {...(chosen && { caption: `${chosen} is the` })}
            />
          </PlayerMode>
        );
      }
      if (runner.view === 'answer' && typeof runner.answer === 'number') {
        return (
          <PlayerMode title={title} onStorytellerUnlock={answered}>
            <NumberView value={runner.answer} />
          </PlayerMode>
        );
      }
      if (runner.view === 'answer' && Array.isArray(runner.answer)) {
        return (
          <PlayerMode
            title={title}
            message={chosen ? `${chosen} is one of these:` : undefined}
            onStorytellerUnlock={answered}
          >
            <TokensView characterIds={runner.answer} />
          </PlayerMode>
        );
      }
      return <ChoosePlayers env={env} />;
    }
    case 'number':
      return (
        <PlayerMode title={title} message={`${behaviour.prompt}:`} onStorytellerUnlock={toResult}>
          <NumberView value={typeof runner.answer === 'number' ? runner.answer : 0} />
        </PlayerMode>
      );
    case 'yesno':
      return (
        <PlayerMode title={title} message={behaviour.prompt} onStorytellerUnlock={toResult}>
          {typeof runner.answer === 'boolean' && (
            <YesNoView value={runner.answer} meaning={behaviour.meaning} />
          )}
        </PlayerMode>
      );
    case 'players': {
      const ids = Array.isArray(runner.answer) ? runner.answer : [];
      return (
        <PlayerMode title={title} message={`${behaviour.prompt}:`} onStorytellerUnlock={toResult}>
          {behaviour.showCharacters ? (
            <PeopleView
              state={state}
              people={ids.map((id) => ({
                playerId: id,
                ...(state.players[id]?.characterId && {
                  characterId: state.players[id].characterId,
                }),
              }))}
            />
          ) : (
            <PlayersView state={state} playerIds={ids} />
          )}
        </PlayerMode>
      );
    }
    case 'show': {
      const card = behaviour.card(ctx);
      return (
        <PlayerMode message={card.title} onStorytellerUnlock={toResult}>
          <PeopleView state={state} people={card.people} />
          {card.characters && <TokensView characterIds={card.characters} />}
          {card.message && (
            <div className="player-message">
              <RichText text={card.message} state={state} />
            </div>
          )}
        </PlayerMode>
      );
    }
    case 'fakeDemonInfo': {
      const picked = Array.isArray(runner.answer) ? runner.answer : [];
      return (
        <PlayerMode title={title} onStorytellerUnlock={toResult}>
          <EvilInfoView
            card={{
              minions: picked.flatMap((id) => (state.players[id] ? [state.players[id]] : [])),
              bluffs: picked.filter((id) => !state.players[id]),
            }}
          />
        </PlayerMode>
      );
    }
    case 'oneOfTwo': {
      const info = state.startingInfo[behaviour.rules.holderId];
      return (
        <PlayerMode title={title} onStorytellerUnlock={toResult}>
          {info && <OneOfTwoView state={state} info={info} />}
        </PlayerMode>
      );
    }
    case 'character':
      return (
        <PlayerMode title={title} message={`${behaviour.prompt}:`} onStorytellerUnlock={toResult}>
          {typeof runner.answer === 'string' && <CharacterReveal characterId={runner.answer} />}
        </PlayerMode>
      );
    case 'grimoire':
      return (
        <PlayerMode title={title} message="The Grimoire" onStorytellerUnlock={toResult}>
          <GrimoireView state={state} />
        </PlayerMode>
      );
    case 'decide':
      // The Storyteller decides: nothing to show on the phone.
      return <PlayerMode onStorytellerUnlock={() => env.set({ stage: 'brief' })} />;
  }
}

/**
 * The player picks players (and/or a character), then confirms. Some may choose not to use
 * their ability tonight. Confirming locks the phone for the hand-back.
 */
function ChoosePlayers({ env }: { env: StepEnv }) {
  const { state, behaviour, ctx, runner } = env;
  const [selected, setSelected] = useState<string[]>([]);
  const [character, setCharacter] = useState<string | null>(null);
  const [stage, setStage] = useState<'players' | 'character' | 'confirm'>('players');
  // Older games didn't note their Storyteller: whoever's storytelling on this phone.
  const fallbackName = useStorytellerName();
  if (behaviour?.kind !== 'choose' || !ctx) return null;
  // Only what they know: at night, who's dead is who was dead at dusk (deaths tonight are
  // announced at dawn), and that's also who they may choose.
  const seen = asSeenBy(state, ctx.actor.id, runner.toldAbout);
  const storytellerName = state.storyteller?.name ?? fallbackName;
  const players = seatedPlayers(seen);
  const count = chooseCount(behaviour, ctx);
  const needsPlayers = count > 0;
  const current = !needsPlayers && stage === 'players' ? 'character' : stage;
  const playersDone = selected.length === count;
  const names = selected.map((id) => state.players[id]?.name).join(' and ');
  const title = believedTitle(env);
  const handBack = (declined: boolean) =>
    env.set({
      stage: 'handback',
      choices: declined ? [] : selected,
      picked: declined ? null : character,
      declined,
      decisions: {},
      answer: null,
    });
  const decline = chooseOptional(behaviour, ctx) && (
    <button style={{ minHeight: 48 }} onClick={() => handBack(true)}>
      Not tonight
    </button>
  );

  if (current === 'confirm') {
    const picked = character ? getCharacter(character).name : null;
    return (
      <PlayerMode title={title} message="Is this right?">
        <div className="player-name-big">
          You chose {[names, picked && `the ${picked}`].filter(Boolean).join(' and ')}.
        </div>
        <div className="row" style={{ width: '100%' }}>
          <button
            className="grow"
            style={{ minHeight: 56 }}
            onClick={() => {
              setCharacter(null);
              setStage('players');
            }}
          >
            Change
          </button>
          <button
            className="grow primary"
            style={{ minHeight: 56 }}
            onClick={() => handBack(false)}
          >
            Confirm
          </button>
        </div>
      </PlayerMode>
    );
  }

  if (current === 'character' && behaviour.character) {
    return (
      <PlayerMode
        title={title}
        message={behaviour.character.prompt}
        footer={
          <>
            <button
              className="primary"
              style={{ minHeight: 56, opacity: character ? 1 : 0.5 }}
              disabled={!character}
              onClick={() => setStage('confirm')}
            >
              {character ? 'Done' : 'Choose a character'}
            </button>
            {needsPlayers ? (
              <button style={{ minHeight: 48 }} onClick={() => setStage('players')}>
                Back
              </button>
            ) : (
              decline
            )}
          </>
        }
      >
        <CharacterGrid
          tight
          choices={behaviour.character.choices(ctx).map((id) => ({
            character: getCharacter(id),
            selected: character === id,
          }))}
          onPick={(c) => setCharacter(c.id)}
        />
      </PlayerMode>
    );
  }

  const remaining = count - selected.length;
  return (
    <PlayerMode
      title={title}
      message={choosePrompt(behaviour, ctx)}
      footer={
        <>
          <button
            className="primary"
            style={{ minHeight: 56, opacity: playersDone ? 1 : 0.5 }}
            disabled={!playersDone}
            onClick={() => setStage(behaviour.character ? 'character' : 'confirm')}
          >
            {playersDone
              ? behaviour.character
                ? 'Next: choose a character'
                : 'Done'
              : `Choose ${remaining} more player${remaining > 1 ? 's' : ''}`}
          </button>
          {decline}
        </>
      }
    >
      <PlayerPicker
        players={players}
        storytellerSlot={state.storytellerSlot}
        selfId={ctx.actor.id}
        count={count}
        allowSelf={behaviour.allowSelf}
        {...(behaviour.canChoose && {
          canChoose: (id: string) => behaviour.canChoose!({ ...ctx, state: seen }, id),
        })}
        {...(behaviour.chooseHint && { hint: behaviour.chooseHint })}
        selected={selected}
        onChange={setSelected}
        storytellerName={storytellerName}
      />
    </PlayerMode>
  );
}
