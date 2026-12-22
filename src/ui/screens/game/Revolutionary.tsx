import { assignedByGardener, pairDrawOptions } from '../../../engine/setup/handout';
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
  presentPair,
  adjacentSeats,
  revolutionaryProblem,
} from '../../../engine/characters/storyteller/revolutionary';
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

/** Private and separate from the announcement. No team is preselected. */
function PairDraw() {
  const { state, dispatch } = useGame();
  const gardener = assignedByGardener(state);
  const draw = state.revolutionaryDraw;
  const options = pairDrawOptions(state);
  return (
    <>
      <strong>
        Private · {gardener ? 'Which team for the pair?' : 'How should the pair draw?'}
      </strong>
      <div
        className="segmented three"
        role="group"
        aria-label={gardener ? 'Revolutionary team' : 'Revolutionary draw'}
      >
        {(['random', 'good', 'evil'] as const).map((side) => (
          <button
            key={side}
            aria-pressed={draw === side}
            disabled={!options[side]}
            style={{ paddingInline: 4, opacity: options[side] ? 1 : 0.45 }}
            onClick={() => dispatch({ type: 'RevolutionaryDrawSet', draw: side })}
          >
            {side === 'random' ? 'Random' : side === 'good' ? 'Good' : 'Evil'}
          </button>
        ))}
      </div>
      <div className="muted">
        {gardener
          ? draw && draw !== 'random'
            ? `Assign both players ${draw} characters in the grimoire.`
            : 'With the Gardener, Random leaves the team open. Assign both characters to the same team.'
          : draw && draw !== 'random'
            ? `Both must draw ${draw} tokens, including on re-rolls. This is a house rule.`
            : 'Random lets the first token decide their team. The second token must match.'}
        {!gardener &&
          state.revolutionaries?.some((id) => state.drawSide[id]) &&
          ' This replaces both players’ individual draw preferences for this deal.'}
      </div>
      {(!options.good || !options.evil) && (
        <div className="notice warning">
          {!options.random
            ? 'No matching pair is available.'
            : `There aren’t two available ${options.good ? 'evil' : 'good'} tokens for this pair.`}{' '}
          Check the bag and any reserved Travellers.
        </div>
      )}
    </>
  );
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
  const beforeDeal = setup && !state.handedOut;
  const gardener = assignedByGardener(state);
  const invalid = pair && !adjacentSeats(state, ...pair) && revolutionaryProblem(state, true);
  return (
    <section className="card angel-stack">
      <div className="row">
        <strong className="grow">Revolutionary</strong>
        {pair && beforeDeal && (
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
            {beforeDeal && !gardener ? 'Before the draw, say' : 'Announce'} “
            <PairNames ids={pair} /> are Revolutionaries. They share a team. Once this game, I can
            make either of them appear to be a different character, on the opposite team, or both,
            for one ability.”
          </div>
          {invalid ? <div className="notice warning">{invalid}</div> : beforeDeal && <PairDraw />}
        </>
      ) : (
        <>
          <div>
            {setup
              ? 'Before dealing, ask two neighbours if they both want to team up. Choose one pair for this game.'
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
              ? gardener
                ? 'Tap either member of the pair.'
                : 'Tap the player who draws first.'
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

/** Ask once, privately, and let the pair change their minds during play. */
export function RevolutionaryWakeChoice({ compact = false }: { compact?: boolean }) {
  const { state, dispatch } = useGame();
  const pair = presentPair(state);
  if (!pair) return null;
  const together = state.revolutionaryWakeTogether;
  return (
    <div className={compact ? 'angel-stack' : 'card angel-stack'}>
      {compact ? (
        <strong>Wake at night</strong>
      ) : (
        <>
          <strong>Revolutionary · Ask privately</strong>
          <div>
            Do <PairNames ids={pair} /> want to wake together whenever either wakes?
          </div>
        </>
      )}
      <div className="segmented" role="group" aria-label="Wake at night">
        {[true, false].map((value) => (
          <button
            key={String(value)}
            aria-pressed={together === value}
            onClick={() => {
              if (value !== together) dispatch({ type: 'RevolutionaryWakeSet', together: value });
            }}
          >
            {value ? 'Together' : 'Separately'}
          </button>
        ))}
      </div>
      {!compact && (
        <small className="muted">
          Together, they can see each other’s roles and clues. Each still uses their own ability.
          Change this in the grimoire anytime.
        </small>
      )}
    </div>
  );
}

/** Storyteller only. Both day phases and the private night grimoire. */
export function RevolutionaryStatus() {
  const { state, dispatch } = useGame();
  const [open, setOpen] = useState(false);
  if (!hasStorytellerCharacter(state, 'revolutionary')) return null;
  const pair = revolutionaryPair(state);
  if (!pair) return <RevolutionaryPairing />;
  const present = presentPair(state);
  const ids = pair.filter((id) => mayRegister(state, id));
  return (
    <section className="card angel-stack">
      <strong>
        Revolutionary · <PairNames ids={pair} />
      </strong>
      {!present ? (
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
      <RevolutionaryWakeChoice compact={state.revolutionaryWakeTogether !== null} />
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
      <strong>Revolutionary · {selected ? 'For this answer' : 'Optional · 1 use left'}</strong>
      {selected ? (
        <>
          <div>
            <Description use={selected} /> Giving this answer spends the pair’s only use.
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
