import type { StepEnv } from '../night/stepEnv';
import { useState } from 'react';
import { useFriends, usePlayerPhotos } from '../../../app/friends';
import { sameName, type Friend } from '../../../app/persistence/db';
import { useGameStoryteller, storytellerEvents } from '../../../app/storyteller';
import type { PersonRef } from '../../../engine/model/state';
import {
  knavesPair,
  knavesInstruction,
  canSwitchKnaves,
  sameHost,
  type Knave,
} from '../../../engine/characters/storyteller/knaves';
import { seatedPlayers } from '../../../engine/selectors/players';
import { removePlayerEvents } from '../../../engine/setup/travellers';
import { useGame } from '../../useGame';
import { Avatar } from '../../components/Avatar';
import { Sheet } from '../../components/Sheet';
import { StorytellerRoster } from '../../components/StorytellerChoices';

function Host({ person }: { person: PersonRef }) {
  const { host: photo } = usePlayerPhotos([{ id: 'host', rosterId: person.rosterId }]);
  return (
    <span className="knave-name">
      <Avatar name={person.name} size={24} {...(photo && { photo })} />
      <strong>{person.name}</strong>
    </span>
  );
}

export function KnavesSetup() {
  const { state, dispatch } = useGame();
  const primary = useGameStoryteller(state);
  const add = useFriends((s) => s.add);
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<Friend | string | null>(null);
  const [liar, setLiar] = useState<Knave | null>(null);
  if (!state.storytellerCharacters.includes('knaves')) return null;
  const pair = knavesPair(state);
  const first = state.storyteller ?? (primary && { name: primary.name, rosterId: primary.id });
  if (!first)
    return <p className="notice warning">Choose the first Storyteller on Home to set up Knaves.</p>;
  const players = seatedPlayers(state);
  const second =
    chosen &&
    (typeof chosen === 'string'
      ? { name: chosen, rosterId: null }
      : { name: chosen.name, rosterId: chosen.id });
  const seated = second && players.find((p) => sameHost(p, second));
  const locked = state.handedOut || state.phase.kind !== 'setup';
  const firstSeated = players.some((p) => sameHost(p, first));
  const available = (f: Friend) =>
    !sameHost(first, { rosterId: f.id, name: f.name }) &&
    (!locked || !players.some((p) => sameHost(p, { rosterId: f.id, name: f.name })));
  const close = () => {
    setOpen(false);
    setChosen(null);
    setLiar(null);
  };
  const save = () => {
    if (!chosen || !second || !liar || sameHost(first, second) || firstSeated || (locked && seated))
      return;
    const friend = typeof chosen === 'string' ? add(chosen, false) : chosen;
    dispatch(
      ...storytellerEvents(state, primary),
      ...(seated ? removePlayerEvents(state, seated.id) : []),
      { type: 'KnavesSet', rosterId: friend.id, name: friend.name, liar },
    );
    close();
  };
  return (
    <section className="card angel-stack" aria-label="Knaves setup">
      <div className="row">
        <strong className="grow">Knaves · Private</strong>
        {pair && (
          <button className="chip" onClick={() => setOpen(true)}>
            Change
          </button>
        )}
      </div>
      {pair ? (
        <Duties />
      ) : (
        <>
          <div>
            <Host person={first} /> is hosting. Who’s joining them?
          </div>
          <button onClick={() => setOpen(true)} disabled={firstSeated}>
            Choose second Storyteller
          </button>
        </>
      )}
      {open && (
        <Sheet label="Knaves setup" onClose={close}>
          {second ? (
            <>
              <strong>Who will lie?</strong>
              <div>Decide privately. You can trade jobs once at dusk if you both agree.</div>
              <div className="knave-options">
                {(['first', 'second'] as const).map((key) => (
                  <button key={key} aria-pressed={liar === key} onClick={() => setLiar(key)}>
                    <Host person={key === 'first' ? first : second} />
                    {liar && <small>{liar === key ? 'Lies' : 'Tells the truth'}</small>}
                  </button>
                ))}
              </div>
              {seated && (
                <div className="notice warning">
                  {seated.name} has a player seat. Hosting will remove that seat from this game.
                  Check the bag size before dealing.
                </div>
              )}
              <button className="primary" disabled={!liar} onClick={save}>
                {seated ? 'Remove seat and save Storytellers' : 'Save Storytellers'}
              </button>
              <button
                className="link-button"
                onClick={() => {
                  setChosen(null);
                  setLiar(null);
                }}
              >
                Choose someone else
              </button>
            </>
          ) : (
            <>
              <strong>Who will host with {first.name}?</strong>
              <StorytellerRoster
                canPick={available}
                onPick={(f) => {
                  if (
                    typeof f === 'string' &&
                    (sameName(first.name, f) ||
                      (locked && players.some((p) => sameName(f, p.name))))
                  )
                    return;
                  setChosen(f);
                }}
              />
            </>
          )}
        </Sheet>
      )}
    </section>
  );
}

function Duties() {
  const { state } = useGame();
  const pair = knavesPair(state);
  if (!pair) return null;
  return (
    <div className="knave-duties">
      <div>
        <Host person={pair.truth} /> tells the truth
      </div>
      <div>
        <Host person={pair.lies} /> lies
      </div>
    </div>
  );
}

export function KnavesDusk() {
  const { state, dispatch } = useGame();
  const pair = knavesPair(state);
  if (!pair) return null;
  return (
    <section className="notice info angel-stack">
      <strong>Knaves · Private</strong>
      <Duties />
      {canSwitchKnaves(state) ? (
        <>
          <div>
            Keep these jobs by starting the night. You can switch once at dusk if you both agree.
          </div>
          <button onClick={() => dispatch({ type: 'KnavesSwitched' })}>
            We both agree to switch now
          </button>
        </>
      ) : (
        <div>Switched at dusk on night {pair.switchedAt}. These jobs are now fixed.</div>
      )}
    </section>
  );
}

export function NightKnaves({ env }: { env: StepEnv }) {
  const { ctx, runner, knaves, behaviour } = env;
  if (!ctx || !knaves) return null;
  return (
    <>
      <KnavesChoice
        player={ctx.actor.name}
        speaker={runner.speaker}
        instruction={knaves.instruction}
        fibbin={!!ctx.fibbin}
        onPick={(speaker) => {
          if (runner.speaker !== speaker)
            env.set({
              speaker,
              answer: null,
              fibbin: false,
              revolutionary: null,
              ...(behaviour?.kind !== 'choose' && { picked: null }),
            });
        }}
      />
      {knaves.other && (
        <KnavesChoice
          player={knaves.other.name}
          speaker={runner.otherSpeaker}
          instruction={knaves.otherInstruction}
          onPick={(otherSpeaker) => env.set({ otherSpeaker })}
        />
      )}
    </>
  );
}

export function KnavesChoice({
  speaker,
  onPick,
  instruction,
  fibbin = false,
  player,
}: {
  speaker?: Knave | null | undefined;
  onPick: (key: Knave) => void;
  instruction: ReturnType<typeof knavesInstruction>;
  fibbin?: boolean;
  player: string;
}) {
  const { state } = useGame();
  const pair = knavesPair(state);
  if (!pair) return null;
  return (
    <section className="notice info angel-stack" aria-label="Knaves · Private">
      <strong>Knaves · Private{instruction && ` · ${player}`}</strong>
      {!instruction && (
        <div>
          Ask {player} to point to one of you. Tap their choice here. Only that person answers.
        </div>
      )}
      <div className="knave-options">
        {(['first', 'second'] as const).map((key) => (
          <button key={key} aria-pressed={key === speaker} onClick={() => onPick(key)}>
            <Host person={pair[key]} />
            <small>{key === pair.liar ? 'Lies' : 'Tells the truth'}</small>
          </button>
        ))}
      </div>
      {instruction && (
        <div
          role="status"
          className={
            fibbin || instruction.rule === 'lie' || instruction.rule === 'false'
              ? 'notice warning'
              : 'notice ok'
          }
        >
          <Host person={instruction.person} /> ·{' '}
          {fibbin ? 'Give false information for the Fibbin.' : instruction.note}
        </div>
      )}
    </section>
  );
}
