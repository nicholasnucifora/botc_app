import { hiddenIdentities } from '../../../engine/selectors/storyteller';
import { torPickPrompt } from '../../../engine/characters/storyteller/tor';
import { useState } from 'react';
import { useRedesign } from '../../redesign';
import { TwinPair } from './TwinPair';
import { useGameStorytellerName, useGameStoryteller } from '../../../app/storyteller';
import { getCharacter } from '../../../data/characters';
import { chooseCount, chooseOptional, choosePrompt } from '../../../engine/night/behaviour';
import { demonConfirmation, evilInfoCard, lunaticMessages } from '../../../engine/night/brief';
import { infoKeyFor } from '../../../engine/characters/tb/oneOfTwo';
import { nightPicker } from '../../../engine/night/choice';
import { answerInOrder } from '../../../engine/resolution/decisions';
import { playerLabel, roleChangeAlignment, seatedPlayers } from '../../../engine/selectors/players';
import { CharacterGrid } from '../../components/CharacterGrid';
import { CharacterToken } from '../../components/CharacterToken';
import { GrimoireView } from '../../components/GrimoireView';
import { PlayerPicker } from '../../components/PlayerPicker';
import {
  believedTitle,
  sharedTwins,
  choiceQuestions,
  completeChoiceStep,
  completeShownStep,
  familyClue,
  type StepEnv,
} from './stepEnv';
import { PhoneHolders } from './phoneHolders';
import { PlayerMode } from './PlayerMode';
import { AttackOrder } from './AttackOrder';
import {
  StormCard,
  CharacterReveal,
  EvilInfoView,
  NumberView,
  OneOfTwoView,
  PeopleView,
  PlayerName,
  PlayersView,
  TokensView,
  YesNoView,
} from './PlayerCards';
import { RichText } from '../../components/RichText';

// A single phone keeps its picks locally. A side-by-side comparison can
// supply the same unfinished choice to both screens.
export type PlayerPick = { selected: string[]; stage: 'players' | 'character' };
export interface PlayerStageProps {
  env: StepEnv;
  pick?: readonly [PlayerPick, (next: PlayerPick) => void];
}

/** What the player sees while holding the phone. */
export function PlayerStage(props: PlayerStageProps) {
  const { env } = props;
  const { step, behaviour, state, runner, ctx } = env;
  const modern = useRedesign();
  // Once info has been shown, unlocking moves straight on to the next step (Undo shows it again).
  const toResult = () => completeShownStep(env);
  // After showing a Fortune Teller's or Ravenkeeper's answer, the step is done too.
  const answered = () => {
    if (!completeChoiceStep(env)) env.set({ stage: 'result' });
  };

  const tor = hiddenIdentities(state);
  if (step.newTeam && !tor) {
    return (
      <PlayerMode message="Your team has changed" onStorytellerUnlock={toResult}>
        <div className={`player-message ${step.newTeam}-text`}>
          You are now {step.newTeam} {step.newTeam === 'good' ? '👍' : '👎'}
        </div>
      </PlayerMode>
    );
  }
  if (step.tor)
    return (
      <PlayerMode onStorytellerUnlock={toResult}>
        <CharacterReveal
          characterId={step.tor.characterId}
          caption="You are"
          alignment={step.tor.alignment}
        />
      </PlayerMode>
    );
  // A handoff saved on an older phone may still be at a reveal.
  if (
    tor &&
    (step.kind === 'youare' ||
      behaviour?.kind === 'gain' ||
      (step.kind === 'told' && step.characterId === 'apprentice'))
  )
    return <PlayerMode message="Hand back to the Storyteller" onStorytellerUnlock={toResult} />;
  if (step.storm)
    return (
      <PlayerMode title="Storm Catcher" onStorytellerUnlock={toResult}>
        <StormCard state={state} card={step.storm} />
      </PlayerMode>
    );
  if (step.duchess)
    return (
      <PlayerMode
        title="Duchess"
        message="How many visitors are evil?"
        onStorytellerUnlock={toResult}
      >
        <CharacterToken character={getCharacter('duchess')} size={84} />
        <NumberView value={step.duchess.number} />
      </PlayerMode>
    );
  if (step.kind === 'minioninfo' || step.kind === 'demoninfo' || step.kind === 'travellerinfo') {
    const card = evilInfoCard(state, step);
    return (
      <PlayerMode title={demonConfirmation(state, step)} onStorytellerUnlock={toResult}>
        {step.kind === 'minioninfo' &&
          card.minions.length > 1 &&
          (modern ? (
            <p className="minion-meeting">
              Keep your eyes open until all the Minions have seen each other.
            </p>
          ) : (
            <p className="notice warning" style={{ fontSize: '1.05rem' }}>
              Keep your eyes open: the Storyteller is waking the other Minions so you can all see
              each other.
            </p>
          ))}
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
          alignment={player ? roleChangeAlignment(player) : null}
        />
      </PlayerMode>
    );
  }
  if (step.kind === 'told' && step.characterId === 'apprentice' && step.shownCharacterId) {
    // A game saved before the Apprentice was shown their ability at their own step.
    return (
      <PlayerMode title="You are the Apprentice" onStorytellerUnlock={toResult}>
        <CharacterReveal characterId={step.shownCharacterId} caption={GAINED_CAPTION} />
      </PlayerMode>
    );
  }
  if (step.kind === 'told' && !step.otherTwin) {
    return (
      <PlayerMode title={demonConfirmation(state, step)} onStorytellerUnlock={toResult}>
        <CharacterReveal
          characterId={step.characterId!}
          {...(step.characterId !== 'lunatic' && { caption: 'This character selected you' })}
        />
        {step.shownCharacterId && <TokensView characterIds={[step.shownCharacterId]} />}
        <LunaticNews env={env} />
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
              {...(tor
                ? { meaning: null }
                : behaviour.yesNoMeaning && { meaning: behaviour.yesNoMeaning })}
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
      return <ChoosePlayers {...props} />;
    }
    case 'number':
      return (
        <PlayerMode
          title={title}
          message={tor ? undefined : `${behaviour.prompt}:`}
          onStorytellerUnlock={toResult}
        >
          <NumberView value={typeof runner.answer === 'number' ? runner.answer : 0} />
        </PlayerMode>
      );
    case 'yesno':
      return (
        <PlayerMode
          title={title}
          message={tor ? undefined : behaviour.prompt}
          onStorytellerUnlock={toResult}
        >
          {typeof runner.answer === 'boolean' && (
            <YesNoView value={runner.answer} meaning={tor ? null : behaviour.meaning} />
          )}
        </PlayerMode>
      );
    case 'players': {
      const clue = familyClue(env)?.result;
      if (behaviour.showCharacters && !clue)
        return <PlayerMode message="Hand back to the Storyteller" onStorytellerUnlock={toResult} />;
      const ids = clue?.playerIds ?? (Array.isArray(runner.answer) ? runner.answer : []);
      return (
        <PlayerMode
          title={title}
          message={tor ? undefined : `${behaviour.prompt}:`}
          onStorytellerUnlock={toResult}
        >
          {behaviour.showCharacters ? (
            <PeopleView
              state={state}
              people={ids.map((id) => ({
                playerId: id,
                ...(state.players[id]?.characterId && {
                  characterId: clue?.shownCharacterId ?? state.players[id].characterId,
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
      const card = behaviour.card(ctx, Array.isArray(runner.answer) ? runner.answer : undefined);
      if (modern && sharedTwins(env) && card.people.length === 2) {
        return (
          <PlayerMode jointTitle={card.title} onStorytellerUnlock={toResult}>
            <TwinPair state={state} people={card.people} prompt />
          </PlayerMode>
        );
      }
      return (
        <PlayerMode message={tor ? undefined : card.title} onStorytellerUnlock={toResult}>
          <PeopleView state={state} people={card.people} />
          {card.characters && <TokensView characterIds={card.characters} />}
          {tor && card.characters?.length === 0 && card.people.length === 0 && (
            <NumberView value={0} />
          )}
          {!tor && card.message && (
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
              pope: state.storytellerCharacters.includes('pope'),
              bluffs: picked.filter((id) => !state.players[id]),
            }}
          />
        </PlayerMode>
      );
    }
    case 'oneOfTwo': {
      const info = state.startingInfo[infoKeyFor(ctx.actor, behaviour.rules.holderId)];
      return (
        <PlayerMode title={title} onStorytellerUnlock={toResult}>
          {info && <OneOfTwoView state={state} info={info} />}
        </PlayerMode>
      );
    }
    case 'character':
      return (
        <PlayerMode
          title={title}
          message={tor ? undefined : `${behaviour.prompt}:`}
          onStorytellerUnlock={toResult}
        >
          {typeof runner.answer === 'string' && <CharacterReveal characterId={runner.answer} />}
        </PlayerMode>
      );
    case 'grimoire':
      return (
        <PlayerMode
          title={title}
          message={tor ? undefined : 'The Grimoire'}
          onStorytellerUnlock={toResult}
        >
          <GrimoireView
            state={state}
            nightTable={modern && !tor}
            {...(tor && { concealId: ctx.actor.id })}
          />
        </PlayerMode>
      );
    case 'decide':
      // The Storyteller decides: nothing to show on the phone.
      return <PlayerMode onStorytellerUnlock={() => env.set({ stage: 'brief' })} />;
    case 'gain':
      // Told before they use it: "You are the Apprentice", and the token whose ability it is.
      return (
        <PlayerMode title={title} onStorytellerUnlock={toResult}>
          {runner.picked && (
            <CharacterReveal characterId={runner.picked} caption={GAINED_CAPTION} />
          )}
        </PlayerMode>
      );
  }
}

const GAINED_CAPTION = "You have this character's ability";

function LunaticNews({ env: { step, state } }: PlayerStageProps) {
  const messages = lunaticMessages(step, (id) => playerLabel(state, id));
  if (!messages.length || hiddenIdentities(state)) return null;
  return (
    <div className="lunatic-news">
      {messages.map((message, i) => (
        <div key={i}>{message}</div>
      ))}
    </div>
  );
}

/**
 * The player picks players (and/or a character). Their last pick goes straight to what they
 * chose, with a big Change for a slip: no Confirm, since handing the phone back means they're
 * happy with it. Some may choose not to use their ability tonight.
 */
function ChoosePlayers({ env, pick }: PlayerStageProps) {
  const { state, behaviour, ctx, runner } = env;
  // Back from "Change": what they'd chosen, ready to adjust.
  const local = useState<PlayerPick>({ selected: runner.choices, stage: 'players' });
  const [{ selected, stage }, setPick] = pick ?? local;
  const [character, setCharacter] = useState<string | null>(runner.picked);
  // Older games didn't note their Storyteller: whoever's storytelling on this phone.
  const storytellerName = useGameStorytellerName(state);
  const storyteller = useGameStoryteller(state);
  if (behaviour?.kind !== 'choose' || !ctx) return null;
  // Only what they know: at night, who's dead is who was dead at dusk (deaths tonight are
  // announced at dawn), and that's also who they may choose.
  const { seen, allowed, returns } = nightPicker(ctx, behaviour, runner.toldAbout);
  // A handoff saved before the return correction was added may already be stuck.
  if (returns.length)
    return (
      <PlayerMode
        message="Hand back to the Storyteller"
        onStorytellerUnlock={() => env.set({ stage: 'brief', choices: [] })}
      />
    );
  const players = seatedPlayers(seen);
  const count = chooseCount(behaviour, ctx);
  const needsPlayers = count > 0;
  const current = !needsPlayers ? 'character' : stage;
  const title = believedTitle(env);
  const handBack = (choices: string[], picked: string | null, declined = false) =>
    env.set({
      stage: 'handback',
      choices: declined ? [] : choices,
      picked: declined ? null : picked,
      declined,
      decisions: {},
      answer: null,
    });
  const tor = hiddenIdentities(state);
  const ordered = !tor && count > 1 && !!behaviour.attackOrder;
  const pass = env.step.toymaker?.mayPass;
  const decline = (pass || chooseOptional(behaviour, ctx)) && (
    <button style={{ minHeight: 48 }} onClick={() => handBack([], null, true)}>
      {pass && !tor ? 'Do not attack' : 'Not tonight'}
    </button>
  );

  if (current === 'character' && behaviour.character) {
    return (
      <PlayerMode
        title={title}
        message={
          tor
            ? 'Choose a character'
            : typeof behaviour.character.prompt === 'function'
              ? behaviour.character.prompt(ctx)
              : behaviour.character.prompt
        }
        footer={
          needsPlayers ? (
            <button
              style={{ minHeight: 48 }}
              onClick={() => setPick({ selected, stage: 'players' })}
            >
              Back
            </button>
          ) : (
            decline
          )
        }
      >
        <CharacterGrid
          tight
          choices={behaviour.character.choices(ctx).map((id) => ({
            character: getCharacter(id),
            selected: character === id,
          }))}
          onPick={(c) => {
            setCharacter(c.id);
            handBack(selected, c.id);
          }}
        />
      </PlayerMode>
    );
  }

  return (
    <PlayerMode
      title={title}
      message={tor ? torPickPrompt(count) : choosePrompt(behaviour, ctx)}
      footer={
        (count > 1 || decline) && (
          <>
            {pass && !tor && (
              <div className="toymaker-rule">Toymaker · Skip an attack at least once per game.</div>
            )}
            {ordered ? (
              <button
                className="primary confirm-order"
                disabled={selected.length !== count}
                onClick={() => handBack(selected, null)}
              >
                Confirm order
              </button>
            ) : (
              count > 1 && (
                <p className="muted" style={{ margin: 0, textAlign: 'center' }}>
                  {selected.length} of {count} chosen
                </p>
              )
            )}
            {decline}
          </>
        )
      }
    >
      <LunaticNews env={env} />
      <PlayerPicker
        players={players}
        lunaticPicks={tor ? [] : (env.step.lunaticInfo?.flatMap((info) => info.picks ?? []) ?? [])}
        storytellerSlot={state.storytellerSlot}
        selfId={ctx.actor.id}
        count={count}
        order={ordered && <AttackOrder state={seen} choices={selected} count={count} />}
        allowSelf={behaviour.allowSelf}
        canChoose={allowed}
        {...(!tor && behaviour.chooseHint && { hint: behaviour.chooseHint })}
        selected={selected}
        onChange={(next) => {
          setPick({
            selected: next,
            stage:
              next.length === count && behaviour.character && !ordered ? 'character' : 'players',
          });
          // Leave all the numbered targets visible together, even after a reload.
          if (ordered) {
            env.set({ choices: next });
            return;
          }
          // Ordinary choices still go straight to handback on the last tap.
          if (next.length !== count) return;
          if (!behaviour.character) handBack(next, null);
        }}
        storytellerName={storytellerName}
        storytellerPhoto={storyteller?.photo}
      />
    </PlayerMode>
  );
}

/**
 * A player answers a question themself (the Harlot's chosen player): the token and the question,
 * then their answer, with a big Change for a slip, until they hand the phone back. Never who
 * asked.
 */
export function AskedPlayer({ env }: { env: StepEnv }) {
  const { runner, state } = env;
  const questions = choiceQuestions(env);
  const decision = questions.find((d) => d.id === runner.asking);
  const back = () => env.set({ stage: 'result', asking: null });
  const holder = decision?.ask ? state.players[decision.ask.playerId] : undefined;
  if (!decision?.ask) return <PlayerMode onStorytellerUnlock={back} />;
  const { ask } = decision;
  // Answers to anything asked after this one depended on it: they're asked again.
  const answer = (value: string | null) => {
    env.set({ decisions: answerInOrder(questions, runner.decisions, decision.id, value) });
  };
  const given = decision.options.find((o) => o.value === runner.decisions[decision.id]);
  return (
    <PhoneHolders.Provider value={holder ? [holder] : []}>
      {given ? (
        <PlayerMode title="You answered" onStorytellerUnlock={back}>
          <div className="player-name-big">{given.label}</div>
          <button className="change-choice" onClick={() => answer(null)}>
            Change
          </button>
          <div className="player-message" style={{ color: 'var(--text-muted)' }}>
            Hand the phone back to the Storyteller.
          </div>
        </PlayerMode>
      ) : (
        <PlayerMode
          onStorytellerUnlock={back}
          footer={decision.options.map((o, i) => (
            <button
              key={o.value}
              className={i === 0 ? 'primary' : ''}
              style={{ minHeight: 56, fontSize: '1.1rem' }}
              onClick={() => answer(o.value)}
            >
              {o.label}
            </button>
          ))}
        >
          <CharacterReveal characterId={ask.characterId} caption={ask.caption} />
          <div className="player-message">{ask.question}</div>
        </PlayerMode>
      )}
    </PhoneHolders.Provider>
  );
}

/** Only show the choices here. The Storyteller's hold unlocks the private results. */
export function ChoiceHandBack({ env }: { env: StepEnv }) {
  const { state, runner } = env;
  const players = runner.choices.flatMap((id) => (state.players[id] ? [state.players[id]] : []));
  const character =
    runner.picked && env.behaviour?.kind === 'choose' ? getCharacter(runner.picked) : null;
  const nothing = !runner.declined && players.length === 0 && !character;
  const ordered =
    !hiddenIdentities(state) &&
    players.length > 1 &&
    env.behaviour?.kind === 'choose' &&
    !!env.behaviour.attackOrder;
  return (
    <PlayerMode
      {...(!nothing && { title: ordered ? 'Attack order' : 'You chose' })}
      onStorytellerUnlock={() => env.set({ stage: 'result' })}
    >
      {runner.declined && (
        <div className="player-name-big">
          {env.step.toymaker && !hiddenIdentities(state) ? 'No attack tonight' : 'Nothing tonight'}
        </div>
      )}
      {ordered ? (
        <ol className="player-names attack-review" aria-live="polite">
          {players.map((p, i) => (
            <li key={p.id}>
              <b className="order-number">{i + 1}</b>
              <PlayerName player={p} label={playerLabel(state, p.id)} />
            </li>
          ))}
        </ol>
      ) : (
        players.length > 0 && (
          <div className="player-names">
            {players.map((p) => (
              <PlayerName key={p.id} player={p} />
            ))}
          </div>
        )
      )}
      {character && (
        <div className="chosen-character">
          <CharacterToken character={character} size={80} />
          <span>{character.name}</span>
        </div>
      )}
      {ordered ? (
        <div className="attack-edits">
          {players.length === 2 && (
            <button onClick={() => env.set({ choices: [...runner.choices].reverse() })}>
              Swap order
            </button>
          )}
          <button onClick={() => env.set({ stage: 'player', choices: [] })}>Choose again</button>
        </div>
      ) : (
        <button className="change-choice" onClick={() => env.set({ stage: 'player' })}>
          {nothing ? 'Choose' : 'Change'}
        </button>
      )}
      <div className="player-message" style={{ color: 'var(--text-muted)' }}>
        Hand the phone back to the Storyteller.
      </div>
    </PlayerMode>
  );
}
