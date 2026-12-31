import { RandomBag } from '../../components/BagPresentation';
import { useRedesign } from '../../redesign';
import { BagSummary, BagPennant } from '../../components/BagPresentation';
import { shuffle } from '../../../engine/setup/randomDeal';
import { BagAdvice } from '../../components/BagAdvice';
import { SheetSizes } from '../../components/SheetSizes';
import { hiddenIdentities } from '../../../engine/selectors/storyteller';
import { adjustCopies, bluffAvailable } from '../../../engine/setup/pope';
import { KnavesSetup } from '../game/Knaves';
import { useEffect, useState, type ReactNode } from 'react';
import { checkForChanges } from '../../../app/backgroundSync';
import { useFriends } from '../../../app/friends';
import type { PreparedBag } from '../../../app/persistence/db';
import { bagForGame, bagsToOffer, usePreparedBags } from '../../../app/preparedBags';
import { useGameStoryteller } from '../../../app/storyteller';
import { getCharacter } from '../../../data/characters';
import type { CharacterDef } from '../../../data/schema';
import type { Bag } from '../../../engine/model/state';
import { seatedPlayers } from '../../../engine/selectors/players';
import { startingEvilInfo } from '../../../engine/selectors/storyteller';
import { BootleggerPanel } from '../../components/Bootlegger';
import { requiredExtras } from '../../../engine/setup/bootlegger';
import { bagEvents, effectiveBag } from '../../../engine/setup/bag';
import {
  bagCountGuide,
  bagCounts,
  changeOutsiderChoice,
  MIN_PLAYERS,
  MAX_PLAYERS,
} from '../../../engine/setup/counts';
import {
  emptyBagEvents,
  NO_EXTRAS,
  preparedBagEvents,
  randomReadyBag,
  type NightOneExtras,
} from '../../../engine/setup/preparedBags';
import { Avatar } from '../../components/Avatar';
import { CharacterGrid } from '../../components/CharacterGrid';
import { IssueList } from '../../components/IssueList';
import { TeamCountsBar } from '../../components/TeamCountsBar';
import {
  StorytellerCharactersPicker,
  StorytellerCharactersRow,
} from '../game/StorytellerCharactersPicker';
import { BagQuestion } from './BagQuestion';
import { GameBluffs } from './Bluffs';
import { GameRedHerring } from './RedHerring';
import { TravellersCard } from './Travellers';
import { useSetup } from './useSetup';

/** What's been said at this step. Remembered per game while the app is open. */
interface Said {
  /** For this many players, they've said no to a prepared bag (or to a different one). */
  noFor: number | null;
  /** What "Random legal bag" picked besides the characters, so it's picked again next time. */
  picked: NightOneExtras;
}
const saidByGame = new Map<string, Said>();

/**
 * The characters in play. Travellers are at the top, each with who it's for, since they change how
 * many characters everyone else needs. Then, if there's a prepared bag for this many players,
 * whether to use it. Otherwise (or after "No") tap the tokens that went in the bag. The grimoire
 * always matches: new characters are dealt to whoever doesn't have one yet. `next` goes on to the
 * next step, once there's nothing left to answer.
 */
export function BagStep({ next }: { next: ReactNode }) {
  const modern = useRedesign();
  const { state, script, issues, dispatch } = useSetup();
  const bag = effectiveBag(state);
  const people = state.seats.length;
  const chosen = new Set(bag.characterIds);
  const defs = bag.characterIds.map(getCharacter);
  const travellers = defs.filter((d) => d.team === 'traveller');
  const travellerIds = travellers.map((d) => d.id);
  const [problem, setProblem] = useState<string | null>(null);
  const [editingBootlegger, setEditingBootlegger] = useState(false);
  const [pickingFabled, setPickingFabled] = useState(false);
  const prepared = usePreparedBags((s) => s.bags);
  const loadPrepared = usePreparedBags((s) => s.load);
  const friends = useFriends((s) => s.friends);
  const storyteller = useGameStoryteller(state);
  const [said, setSaidState] = useState(
    saidByGame.get(state.id) ?? { noFor: null, picked: NO_EXTRAS },
  );
  const setSaid = (patch: Partial<Said>) => {
    const now = { ...said, ...patch };
    saidByGame.set(state.id, now);
    setSaidState(now);
  };
  /** Asking about a prepared bag again, because they tapped to. */
  const [askAgain, setAskAgain] = useState(false);

  useEffect(() => {
    if (prepared === null) void loadPrepared();
  }, [prepared, loadPrepared]);
  // Someone might have only just made a bag on their own phone.
  useEffect(() => checkForChanges(), []);

  const update = (changed: Bag) => dispatch(...bagEvents(state, changed));

  // Anything tapped in is "picked": a random bag keeps it and fills the rest.
  const toggle = (character: CharacterDef, delta: 1 | -1 = chosen.has(character.id) ? -1 : 1) => {
    setProblem(null);
    const { characterIds: ids, pinned } = adjustCopies(
      bag.characterIds,
      bag.pinned,
      character.id,
      delta,
    );
    const believes =
      ids.includes('drunk') &&
      bag.drunkBelieves &&
      bluffAvailable(ids, bag.drunkBelieves, state.storytellerCharacters)
        ? bag.drunkBelieves
        : null;
    update({
      characterIds: ids,
      drunkBelieves: believes,
      pinned,
      outsiderChoices: changeOutsiderChoice(bag.outsiderChoices, character.id, undefined),
    });
  };

  /** How many players the bag is for: everyone but the Travellers. */
  const counted = people - travellers.length;

  /** A random legal bag around what's been picked, ready to use: bluffs and red herring too. */
  const randomise = () => {
    const random = randomReadyBag(script, counted, {
      keep: bag.pinned.filter((id) => !travellerIds.includes(id)),
      outsiderChoices: bag.outsiderChoices,
      drunkBelieves: bag.drunkBelieves,
      storytellerCharacters: state.storytellerCharacters,
      now: { bluffs: state.bluffs, redHerring: state.redHerringRole },
      picked: said.picked,
    });
    if ('problem' in random) {
      setProblem(random.problem);
      return;
    }
    setProblem(null);
    setSaid({ picked: random.picked });
    dispatch(
      ...bagEvents(state, {
        ...random.bag,
        characterIds: [...random.bag.characterIds, ...travellerIds],
        pinned: bag.pinned,
      }),
      { type: 'BluffsSet', characterIds: random.extras.bluffs },
      { type: 'RedHerringRoleSet', characterId: random.extras.redHerring },
    );
  };

  const actual = bagCounts(bag.characterIds);
  const guide = bagCountGuide(
    script,
    counted,
    bag.characterIds,
    state.storytellerCharacters,
    actual,
    bag.outsiderChoices,
  );

  const drunkChoices = script.characterIds
    .map(getCharacter)
    .filter(
      (c) =>
        c.team === 'townsfolk' &&
        bluffAvailable(bag.characterIds, c.id, state.storytellerCharacters),
    )
    .map((c) => ({ character: c, selected: bag.drunkBelieves === c.id }));
  // --- Prepared bags ---
  const using = bagForGame(prepared, state);
  const { own, others, smaller } = bagsToOffer(prepared, storyteller?.id, {
    scriptId: state.scriptId,
    playerCount: counted,
    gameId: state.id,
    using: using?.id,
  });
  const ready = own.length + others.length > 0;
  const empty = bag.characterIds.length === travellerIds.length;
  // Asked before any characters are chosen, and again if the bag they picked doesn't fit any more
  // (someone's come or gone, or is playing a Traveller).
  const fits = using?.playerCount === counted;
  const undecided = using ? !fits : empty;
  const asking = ready && (askAgain || (undecided && said.noFor !== counted));
  const earlyTravellers =
    !modern || asking || people > MAX_PLAYERS || (!using && !ready && empty && smaller.length > 0);
  const maker = (id: string | null) => friends?.find((f) => f.id === id);
  const usingMaker = using && maker(using.preparedBy);

  const answered = (patch: Partial<Said>) => {
    setProblem(null);
    setAskAgain(false);
    setSaid(patch);
    window.scrollTo(0, 0);
  };
  const takeBag = (taken: PreparedBag) => {
    dispatch(
      ...preparedBagEvents(state, taken, {
        preparedByName: maker(taken.preparedBy)?.name ?? 'Someone',
        ...(using && { replacing: using }),
      }),
    );
    answered({ picked: NO_EXTRAS });
  };
  /** No bag: they'll choose the characters themselves. */
  const takeNoBag = () => {
    dispatch(...emptyBagEvents(state, using));
    answered({ noFor: counted, picked: NO_EXTRAS });
  };
  const startAgain = () => {
    setProblem(null);
    setSaid({ picked: NO_EXTRAS });
    dispatch(...emptyBagEvents(state, using));
  };

  // Whose bags are whose isn't known yet: just for a moment, when the app's only just opened.
  if (empty && (prepared === null || friends === null)) return <p className="muted">Loading…</p>;

  return (
    <>
      {storyteller && seatedPlayers(state).some((p) => p.rosterId === storyteller.id) && (
        <p className="notice warning">
          {storyteller.name} is the Storyteller but has a seat in this game. Tap their seat on the
          Grimoire step to replace or remove them.
        </p>
      )}
      <div className={earlyTravellers ? 'early-travellers' : 'late-travellers'}>
        <TravellersCard
          compact={!earlyTravellers}
          smallerBags={!using && !ready && empty ? smaller : []}
        />
      </div>
      {!asking &&
        !using &&
        counted >= 5 &&
        !state.storytellerCharacters.some((id) => id !== 'djinn') && (
          <SheetSizes script={script} count={counted} />
        )}
      {asking ? (
        <BagQuestion
          playerCount={counted}
          storyteller={storyteller}
          own={own}
          others={others}
          using={using}
          friends={friends ?? []}
          isPlaying={(id) => seatedPlayers(state).some((p) => p.rosterId === id)}
          onUse={takeBag}
          onKeep={() => answered({ noFor: counted })}
          onNone={takeNoBag}
        />
      ) : (
        <>
          {using && (
            <section className={`card row bag-in-use${fits ? '' : ' misfit'}`}>
              <Avatar
                name={usingMaker?.name ?? '?'}
                {...(usingMaker?.photo && { photo: usingMaker.photo })}
                size={40}
              />
              <span className="grow">
                <strong>
                  {fits ? '✓ Using ' : 'Using '}
                  {usingMaker?.name ?? 'someone'}'s bag
                  {!fits && ", but it doesn't fit"}
                </strong>
                <span className="action-hint" style={{ display: 'block' }}>
                  {fits
                    ? 'It comes off the saved bags when you start the game, not before.'
                    : `It's for ${using.playerCount} players${
                        travellers.length > 0 ? ' (not counting Travellers)' : ''
                      }, and now there are ${counted}.`}
                </span>
              </span>
              <button className="chip" onClick={ready ? () => setAskAgain(true) : takeNoBag}>
                {ready ? 'Change' : "Don't use it"}
              </button>
            </section>
          )}
          {!using && ready && (
            <button
              className="link-button"
              style={{ alignSelf: 'flex-start' }}
              onClick={() => {
                setAskAgain(true);
                window.scrollTo(0, 0);
              }}
            >
              Use a prepared bag instead
            </button>
          )}
          <div className="bag-counts-pinned">
            {modern ? (
              <div className="bag-actions-line">
                <strong>
                  {bag.characterIds.length} / {people} characters
                </strong>
                {!fits && <RandomBag random={randomise} disabled={counted < MIN_PLAYERS} />}
              </div>
            ) : (
              <div className="row">
                <p className="grow" style={{ margin: 0 }}>
                  <strong>
                    {bag.characterIds.length}/{people}
                  </strong>{' '}
                  <span className="muted">characters</span>
                </p>
                {/* A prepared bag that fits has nothing left to fill in. */}
                {!fits && (
                  <>
                    {!modern && !empty && (
                      <button className="chip" onClick={startAgain}>
                        Clear
                      </button>
                    )}
                    <button className="chip" onClick={randomise} disabled={counted < MIN_PLAYERS}>
                      Random legal bag
                    </button>
                  </>
                )}
              </div>
            )}
            {problem && <p className="notice warning">{problem}</p>}
            <TeamCountsBar
              actual={actual}
              guide={guide}
              onChange={(id, delta) => {
                setProblem(null);
                const choices = changeOutsiderChoice(bag.outsiderChoices, id, delta);
                if (state.bag) dispatch({ type: 'BagOutsidersSet', choices });
                else update({ ...bag, outsiderChoices: choices });
              }}
            />
            {!modern && (
              <BagAdvice
                script={script}
                bag={{
                  ...bag,
                  playerCount: counted,
                  bluffs: state.bluffs,
                  storytellerCharacters: state.storytellerCharacters,
                }}
              />
            )}
          </div>
          {!using && (!modern || hiddenIdentities(state)) && (
            <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
              Tap the tokens you put in the bag. "Random legal bag" keeps the ones you tapped and
              picks the rest{startingEvilInfo(state) && ", with the Demon's bluffs"}.{' '}
              {hiddenIdentities(state)
                ? 'With Tor, check the private assignments in the grimoire. Nobody draws a token.'
                : "They're dealt at random; you'll drag them to the right people next."}
            </p>
          )}

          {state.storytellerCharacters.includes('bootlegger') && (
            <BootleggerPanel
              script={script}
              extra={state.bootlegger}
              required={requiredExtras(
                state.bootlegger,
                bag.characterIds,
                bag.drunkBelieves,
                state.bluffs,
                state.stormCatcher,
              )}
              open={editingBootlegger}
              setOpen={setEditingBootlegger}
              change={(choices) => {
                setProblem(null);
                dispatch({ type: 'BootleggerSet', choices });
              }}
            />
          )}
          {modern && <h2 className="bag-section">Script</h2>}
          <CharacterGrid
            bagView={modern ? { counts: actual, guide } : undefined}
            choices={script.characterIds.map(getCharacter).map((c) => ({
              character: c,
              selected: chosen.has(c.id),
              ...(state.bootlegger?.characterIds.includes(c.id) && { note: 'Extra' }),
              ...(!using && chosen.has(c.id) && bag.pinned.includes(c.id) && { note: 'Your pick' }),
            }))}
            copies={{
              ids: bag.characterIds,
              extras: state.storytellerCharacters,
              limit: counted,
              change: (id, d) => toggle(getCharacter(id), d),
            }}
            onPick={toggle}
          />

          {chosen.has('drunk') && (
            <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {modern ? (
                <BagPennant
                  id="drunk"
                  random={
                    drunkChoices.length
                      ? () =>
                          update({ ...bag, drunkBelieves: shuffle(drunkChoices)[0]!.character.id })
                      : undefined
                  }
                >
                  Drunk thinks they are
                </BagPennant>
              ) : (
                <strong>Which Townsfolk token went in the bag instead of the Drunk?</strong>
              )}
              <CharacterGrid
                bagView={modern ? 'choice' : undefined}
                choices={drunkChoices}
                onPick={(c) => update({ ...bag, drunkBelieves: c.id })}
              />
            </section>
          )}

          {modern && (
            <>
              <GameRedHerring
                onRandomPick={(id) => setSaid({ picked: { ...said.picked, redHerring: id } })}
              />
              <GameBluffs />
              <h2 className="bag-section">Optional characters</h2>
            </>
          )}
          <StorytellerCharactersRow
            picker={
              pickingFabled && (
                <StorytellerCharactersPicker
                  editBootlegger={() => setEditingBootlegger(true)}
                  onClose={() => setPickingFabled(false)}
                />
              )
            }
            playerCount={counted}
            onEdit={() => setPickingFabled(true)}
          />

          <KnavesSetup />
          {!modern && (
            <>
              <GameRedHerring
                onRandomPick={(id) => setSaid({ picked: { ...said.picked, redHerring: id } })}
              />
              <GameBluffs />
            </>
          )}

          {!modern && <IssueList issues={issues.filter((i) => i.section === 'bag')} />}
          <div className="sticky-actions">
            {modern ? (
              <>
                <BagAdvice
                  script={script}
                  bag={{
                    ...bag,
                    playerCount: counted,
                    bluffs: state.bluffs,
                    storytellerCharacters: state.storytellerCharacters,
                  }}
                />
                <IssueList modern issues={issues.filter((i) => i.section === 'bag')} />
                <BagSummary
                  count={people}
                  script={script}
                  ids={bag.characterIds}
                  extras={state.storytellerCharacters}
                  clear={fits || empty ? undefined : startAgain}
                  remove={(id) => toggle(getCharacter(id), -1)}
                >
                  {next}
                </BagSummary>
              </>
            ) : (
              next
            )}
          </div>
        </>
      )}
    </>
  );
}
