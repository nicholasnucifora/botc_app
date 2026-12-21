import { CharacterGrid } from '../../components/CharacterGrid';
import { getCharacter } from '../../../data/characters';
import { GrimoireView } from '../../components/GrimoireView';
import { alignmentOf } from '../../../engine/selectors/players';
import { characterChoices } from '../../../engine/night/characterInfo';
import type { RevolutionaryRegistration } from '../../../engine/model/events';
import {
  mayRegister,
  validRegistration,
  type RegistrationOffer,
  canPair,
  revolutionaryPair,
  adjacentSeats,
  revolutionaryProblem,
} from '../../../engine/characters/storyteller/revolutionary';
import { hasLeft } from '../../../engine/day/nominations';
import type { StepEnv } from '../night/stepEnv';
import { useState } from 'react';

import { hasStorytellerCharacter } from '../../../engine/selectors/storyteller';
import { listOf } from '../../../engine/day/note';
import { NoteParts } from '../../components/NoteParts';
import { Sheet } from '../../components/Sheet';
import { useGame } from '../../useGame';
import { TownSquare } from '../day/TownSquare';

export function PairNames({ ids }: { ids: readonly string[] }) {
  const { state } = useGame();
  return <NoteParts state={state} parts={listOf([...ids])} roleIcons={false} />;
}

export function RevolutionaryPairing() {
  const { state, dispatch } = useGame();
  const [open, setOpen] = useState(false);
  const [picks, setPicks] = useState<string[]>([]);
  if (!hasStorytellerCharacter(state, 'revolutionary')) return null;
  const pair = revolutionaryPair(state);
  const setup = state.phase.kind === 'setup';
  const first = picks[0],
    second = picks[1];
  const allowed = (id: string) =>
    picks.includes(id) || (!second && (!first || canPair(state, first, id)));
  const invalid = setup && pair && revolutionaryProblem(state, true);
  return (
    <section className="card angel-stack">
      <div className="row">
        <strong className="grow">Revolutionary</strong>
        {pair && setup && (
          <button
            className="chip"
            onClick={() => {
              setPicks([]);
              setOpen(true);
            }}
          >
            Change pair
          </button>
        )}
      </div>
      {pair ? (
        <>
          <div>
            Before the draw, say “<PairNames ids={pair} /> are Revolutionaries. They’re on the same
            team. Once this game, I can make one of them appear to be a different character, on the
            other team, or both, for a single check.”
          </div>
          {invalid ? (
            <div className="notice warning">{invalid}</div>
          ) : (
            <div className="muted">
              Keep their team secret. Let the first player draw, then give their partner a token of
              the same alignment.
            </div>
          )}
        </>
      ) : (
        <>
          <div>
            {setup
              ? 'Before dealing, ask two neighbours if they both want to team up.'
              : 'Record the two same-team neighbours announced before dealing.'}
          </div>
          <button
            onClick={() => {
              setPicks([]);
              setOpen(true);
            }}
          >
            Choose Revolutionary pair
          </button>
        </>
      )}
      {open && (
        <Sheet label="Revolutionary pair" tall onClose={() => setOpen(false)}>
          <div className="row">
            <strong className="grow">Revolutionary pair</strong>
            <button className="chip" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
          <div>
            {!first
              ? 'Tap the player who draws first.'
              : !second
                ? 'Choose their neighbour.'
                : 'Confirm both players agree, then announce the pair without naming their team.'}
          </div>
          <TownSquare
            state={state}
            seat={(p) => ({ highlight: picks.includes(p.id), disabled: !allowed(p.id) })}
            onPlayerTap={(id) => {
              if (allowed(id))
                setPicks(picks.includes(id) ? picks.filter((p) => p !== id) : [...picks, id]);
            }}
          />
          {picks.length > 0 && (
            <div>
              <PairNames ids={picks} />
            </div>
          )}
          {first && second && (
            <button
              className="primary"
              onClick={() => {
                dispatch({ type: 'RevolutionariesPaired', playerIds: [first, second] });
                setOpen(false);
              }}
            >
              Both agree · Mark the pair
            </button>
          )}
        </Sheet>
      )}
    </section>
  );
}

function Description({ use, past = false }: { use: RevolutionaryRegistration; past?: boolean }) {
  return (
    <>
      <PairNames ids={[use.playerId]} /> {past ? 'registered' : 'registers'} as{' '}
      {[use.alignment, use.characterId && 'the ' + getCharacter(use.characterId).name]
        .filter(Boolean)
        .join(' and ')}
      {past ? ' for one check.' : '.'}
    </>
  );
}

function RegistrationEditor({
  offer,
  close,
  save,
  manual = false,
}: {
  offer: RegistrationOffer;
  close: () => void;
  save: (use: RevolutionaryRegistration) => void;
  manual?: boolean;
}) {
  const { state } = useGame();
  const [target, pick] = useState(offer.ids.length === 1 ? offer.ids[0] : undefined);
  const [role, choose] = useState<string | null>(null);
  const [flip, setFlip] = useState(offer.kind === 'alignment');
  const player = target && state.players[target];
  const opposite = player && alignmentOf(player) === 'good' ? 'evil' : 'good';
  const use: RevolutionaryRegistration = {
    type: 'RevolutionaryRegistered',
    playerId: target ?? '',
    characterId: role,
    alignment: flip ? opposite : null,
  };
  const ready = validRegistration(state, use);
  return (
    <Sheet label="False registration" tall onClose={close}>
      <div className="row">
        <strong className="grow">Revolutionary · Once per game</strong>
        <button className="chip" onClick={close}>
          Cancel
        </button>
      </div>
      {!player ? (
        <>
          <div>Who registers differently for this check?</div>
          <GrimoireView
            state={state}
            bluffs="none"
            seat={(p) => ({ disabled: !offer.ids.includes(p.id) })}
            onPlayerTap={(id) => {
              if (offer.ids.includes(id)) pick(id);
            }}
          />
        </>
      ) : (
        <>
          <div>
            <PairNames ids={[player.id]} /> is {alignmentOf(player)}, the{' '}
            {getCharacter(player.characterId!).name}. Their actual team and ability stay the same.
          </div>
          {manual && (
            <button
              aria-pressed={flip}
              className={flip ? 'chip selected' : 'chip'}
              onClick={() => setFlip(!flip)}
            >
              Register as {opposite}
              {flip ? ' ✓' : ''}
            </button>
          )}
          {offer.kind !== 'alignment' && (
            <>
              <strong>Which character should the ability see?</strong>
              <CharacterGrid
                compact
                choices={(offer.characterIds ?? characterChoices(state)).map((id) => ({
                  character: getCharacter(id),
                  selected: id === role,
                  disabled: id === player.characterId,
                }))}
                onPick={(c) => choose(role === c.id ? null : c.id)}
              />
            </>
          )}
          {ready && (
            <div className="notice info">
              <Description use={use} />{' '}
              {manual ? 'Record a check you resolved at the table.' : 'Only this answer changes.'}
            </div>
          )}
          <button
            className="primary"
            disabled={!ready}
            onClick={() => {
              save(use);
              close();
            }}
          >
            {manual ? 'Mark used at the table' : 'Apply to this answer'}
          </button>
        </>
      )}
    </Sheet>
  );
}

/** Storyteller only. Both day phases and the private night grimoire. */
export function RevolutionaryStatus() {
  const { state, dispatch } = useGame();
  const [open, setOpen] = useState(false);
  if (!hasStorytellerCharacter(state, 'revolutionary')) return null;
  const pair = revolutionaryPair(state);
  if (!pair) return <RevolutionaryPairing />;
  const present = pair.filter((id) => !hasLeft(state, id));
  const ids = pair.filter((id) => mayRegister(state, id));
  return (
    <section className="card angel-stack">
      <strong>
        Revolutionary · <PairNames ids={pair} />
      </strong>
      {present.length < 2 ? (
        <div className="muted">
          Keep the original pair. Nobody inherits a place by sitting there.
        </div>
      ) : (
        !adjacentSeats(state, ...pair) && (
          <div className="notice warning">
            They still share a team after moving. Check they can still help each other.
          </div>
        )
      )}
      {state.revolutionaryUse ? (
        <div className="muted">
          Used · <Description use={state.revolutionaryUse} past />
        </div>
      ) : (
        ids.length > 0 && (
          <>
            <div className="muted">
              Once per game, you can make either partner appear as a different character, alignment
              or both for one check.
            </div>
            <button onClick={() => setOpen(true)}>Record a check at the table</button>
          </>
        )
      )}
      {open && (
        <RegistrationEditor
          manual
          offer={{ ids, kind: 'both' }}
          close={() => setOpen(false)}
          save={dispatch}
        />
      )}
    </section>
  );
}

export function NightRevolutionary({ env }: { env: StepEnv }) {
  const [open, setOpen] = useState(false);
  const offer = env.registrationOffer;
  if (!offer) return null;
  const selected = env.ctx?.revolutionary;
  const change = (use: RevolutionaryRegistration | null) =>
    env.set({
      revolutionary: use,
      answer: env.behaviour?.kind === 'players' ? env.runner.answer : null,
    });
  return (
    <div className="notice info angel-stack">
      <strong>Revolutionary · {selected ? 'For this answer' : 'Once per game'}</strong>
      {selected ? (
        <>
          <div>
            <Description use={selected} /> Spent when you give this answer.
          </div>
          <button onClick={() => change(null)}>Use normal registration</button>
        </>
      ) : (
        <>
          <div>
            <PairNames ids={offer.ids} /> can appear as{' '}
            {offer.kind === 'character' ? 'another character' : 'the opposite team'} for this check.
          </div>
          <button onClick={() => setOpen(true)}>Use Revolutionary</button>
        </>
      )}
      {open && <RegistrationEditor offer={offer} close={() => setOpen(false)} save={change} />}
    </div>
  );
}
