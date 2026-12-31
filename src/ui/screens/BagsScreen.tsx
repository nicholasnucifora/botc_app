import { BagCorrection } from '../components/BagFeedback';
import { GameHeader } from '../components/GameHeader';
import { RandomBag } from '../components/BagPresentation';
import { useRedesign } from '../redesign';
import { BagSummary, BagPennant } from '../components/BagPresentation';
import { shuffle } from '../../engine/setup/randomDeal';
import { DesignSwitch } from '../components/DesignSwitch';
import { BagAdvice } from '../components/BagAdvice';
import { SheetSizes } from '../components/SheetSizes';
import { adjustCopies, bluffAvailable } from '../../engine/setup/pope';
import { useEffect, useState } from 'react';
import { checkForChanges } from '../../app/backgroundSync';
import { useFriends } from '../../app/friends';
import { useNavigation } from '../../app/navigation';
import type { Friend, PreparedBag } from '../../app/persistence/db';
import { bagMakers, bagsOf, usePreparedBags } from '../../app/preparedBags';
import { playingTonight, useStoryteller } from '../../app/storyteller';
import { getCharacter } from '../../data/characters';
import type { CharacterDef } from '../../data/schema';
import { BootleggerPanel } from '../components/Bootlegger';
import { requiredExtras, withSupplement } from '../../engine/setup/bootlegger';
import type { Bootlegger } from '../../engine/model/events';
import type { Script } from '../../data/scripts';
import { manualExtras, scriptExtras } from '../../engine/setup/jinxes';
import {
  bagCountGuide,
  bagCounts,
  changeOutsiderChoice,
  MAX_PLAYERS,
  MIN_PLAYERS,
} from '../../engine/setup/counts';
import {
  bagHasBluffs,
  fortuneTellerIn,
  NO_EXTRAS,
  noBluffsReason,
  preparedBagProblem,
  randomReadyBag,
  redHerringChoices,
  type NightOneExtras,
} from '../../engine/setup/preparedBags';
import { Avatar } from '../components/Avatar';
import { BagExtras, BagTokens } from '../components/BagTokens';
import { BluffPicker } from '../components/BluffPicker';
import { RedHerringPicker } from '../components/RedHerringPicker';
import { CharacterGrid } from '../components/CharacterGrid';
import { HoldButton } from '../components/HoldButton';
import { StorytellerChoices } from '../components/StorytellerChoices';
import { TeamCountsBar } from '../components/TeamCountsBar';
import { FabledLoricPicker, FabledLoricRow } from './game/StorytellerCharactersPicker';
import { BagTips } from './BagTips';

/**
 * Bags prepared ahead of time for a script. Starting a game with that many players asks whether to
 * use one; once that game is over, the bag is gone.
 *
 * Anyone can make one whenever they like, on any phone, whoever's storytelling: several people
 * might be at it while someone else hosts a game. Each of them only sees what's in their own,
 * since seeing inside anyone else's would spoil a game they might play in. So nothing shows until
 * they've said who they are and held to confirm it, every time this screen opens. Everyone can see
 * who has bags ready for how many players, to spread the work out.
 */
export function BagsScreen({ script }: { script: Script }) {
  const scriptId = script.id;
  const back = useNavigation((s) => s.back);

  const { bags, load } = usePreparedBags();
  const friends = useFriends((s) => s.friends);
  const next = useStoryteller();
  /** Who they've said they are: asked every time, and only their own bags are opened. */
  const [said, setSaid] = useState<string | null>(null);
  const me = (said && friends?.find((f) => f.id === said)) || null;
  /** Asking who they are, then to confirm it with a hold, or they have. */
  const [gate, setGate] = useState<'who' | 'confirm' | 'open'>('who');
  /** A bag being changed, or how many players a new one is for (null: the list). */
  const [editing, setEditing] = useState<PreparedBag | number | null>(null);

  useEffect(() => {
    if (bags === null) void load();
  }, [bags, load]);
  // Other people might be making bags on their own phones right now.
  useEffect(() => checkForChanges(), []);

  if (gate !== 'open' || !me) {
    return (
      <main className="screen">
        <header className="screen-header">
          <button className="back-button" onClick={back} aria-label="Back">
            ‹
          </button>
          <h1 className="grow">{script.name} bags</h1>
          <DesignSwitch />
        </header>
        {friends === null ? (
          <p className="muted">Loading…</p>
        ) : me && gate === 'confirm' ? (
          <section className="card bags-gate">
            <Avatar name={me.name} {...(me.photo && { photo: me.photo })} size={72} />
            <h2>Are you {me.name}?</h2>
            <p className="muted" style={{ margin: 0 }}>
              Only hold this if you are: you'll see what's in {me.name}'s bags, and any you make
              will be {me.name}'s.
            </p>
            <HoldButton
              className="go"
              label={`Yes, I'm ${me.name}`}
              onComplete={() => setGate('open')}
            />
            <button onClick={() => setGate('who')}>Not {me.name}? Pick again</button>
          </section>
        ) : (
          <>
            <div>
              <h2>Who are you?</h2>
              <p className="muted" style={{ margin: 0 }}>
                You only see inside the bags you made. Anyone can make one, even while someone's
                hosting a game: it doesn't change who's storytelling.
              </p>
            </div>
            {/* Then "Are you …?" again: a mis-tap here would show someone else's bags. */}
            <StorytellerChoices
              me
              onChosen={(id) => {
                setSaid(id);
                setGate('confirm');
              }}
            />
          </>
        )}
      </main>
    );
  }

  // A bag in a game that's started is gone from here (it's back if that game is deleted).
  const mine = bagsOf(bags, me.id).filter((b) => b.scriptId === scriptId && b.usedBy === null);
  const makers = bagMakers(bags, scriptId);
  // How many have said they're coming: the size most worth a bag.
  const coming = playingTonight(friends ?? [], next?.id).length;

  if (editing !== null) {
    return (
      <BagEditor
        base={script}
        me={me}
        bag={typeof editing === 'number' ? null : editing}
        defaultCount={typeof editing === 'number' ? editing : editing.playerCount}
        onDone={() => setEditing(null)}
      />
    );
  }

  return (
    <main className="screen">
      <header className="screen-header">
        <button className="back-button" onClick={back} aria-label="Back">
          ‹
        </button>
        <h1 className="grow">{script.name} bags</h1>
        <DesignSwitch />
      </header>
      <div className="row">
        <Avatar name={me.name} {...(me.photo && { photo: me.photo })} size={32} />
        <strong className="grow">You're {me.name}</strong>
        <button className="chip" onClick={() => setGate('who')}>
          Not you?
        </button>
      </div>
      <section className="bag-sizes">
        <div>
          <h2 className="section-title" style={{ margin: 0 }}>
            Bags ready, by number of players
          </h2>
          <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
            Everyone can see who has one, but never what's in it. Tap a number to prepare a bag.
          </p>
        </div>
        <SheetSizes script={script} />
        {SIZES.map((size) => (
          <BagSizeRow
            key={size}
            size={size}
            makers={makers.get(size)}
            friends={friends ?? []}
            me={me}
            coming={size === coming ? coming : null}
            onPrepare={() => setEditing(size)}
          />
        ))}
      </section>
      {SIZES.filter((size) => mine.some((b) => b.playerCount === size)).map((size) => (
        <section key={size} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h2 className="section-title" style={{ margin: 0 }}>
            Your bags for {size} players
          </h2>
          {mine
            .filter((b) => b.playerCount === size)
            .map((b) => (
              <button key={b.id} className="list-button prepared-bag" onClick={() => setEditing(b)}>
                <BagTokens characterIds={b.characterIds} />
                <BagExtras
                  storytellerCharacters={scriptExtras(
                    withSupplement(script, b.bootlegger),
                    b.storytellerCharacters,
                  )}
                  bluffs={b.bluffs}
                  redHerring={b.redHerring}
                />
                <span className="muted" style={{ fontSize: '0.85rem' }}>
                  Made {new Date(b.createdAt).toLocaleDateString()}
                </span>
              </button>
            ))}
        </section>
      ))}
      <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
        Starting a game with that many players asks if you want to use one. It comes off this list
        once that game starts.
      </p>
    </main>
  );
}

/** Every number of players a game can have. */
const SIZES = Array.from({ length: MAX_PLAYERS - MIN_PLAYERS + 1 }, (_, i) => MIN_PLAYERS + i);

/** Who has bags ready for this many players, with their pictures. Tap to prepare one too. */
function BagSizeRow({
  size,
  makers,
  friends,
  me,
  coming,
  onPrepare,
}: {
  size: number;
  /** Each person's id and how many bags they have ready. */
  makers: ReadonlyMap<string, number> | undefined;
  /** In name order. */
  friends: readonly Friend[];
  me: Friend;
  /** How many have said they're coming, on the row for that many players. */
  coming: number | null;
  onPrepare: () => void;
}) {
  const people = friends
    .filter((f) => makers?.has(f.id))
    .sort((a, b) => Number(b.id === me.id) - Number(a.id === me.id));
  const nameOf = (f: Friend) => (f.id === me.id ? 'You' : f.name);
  return (
    <button
      className="bag-size-row"
      onClick={onPrepare}
      aria-label={`Prepare a bag for ${size} players. Ready now: ${
        people.map((f) => `${nameOf(f)} (${makers?.get(f.id)})`).join(', ') || 'nobody'
      }.`}
    >
      <strong className="bag-size-number">{size}</strong>
      <span className="bag-size-people">
        {coming !== null && <span className="recommended-pill">{coming} are coming</span>}
        {people.length === 0 && <span className="muted">Nobody yet</span>}
        {people.map((f) => (
          <span key={f.id} className="bag-person">
            <Avatar name={f.name} {...(f.photo && { photo: f.photo })} size={26} />
            {nameOf(f)}
            {makers!.get(f.id)! > 1 && <span className="muted">×{makers!.get(f.id)}</span>}
          </span>
        ))}
      </span>
      <span className="bag-size-add" aria-hidden="true">
        +
      </span>
    </button>
  );
}

/**
 * Making or changing a prepared bag: how many players, then tap the characters, any Fabled and
 * Loric, and the Demon's bluffs too if there'll be any (7 or more players, or the Toymaker).
 */
function BagEditor({
  base,
  me,
  bag,
  defaultCount,
  onDone,
}: {
  base: Script;
  /** Whose bag it is. */
  me: Friend;
  bag: PreparedBag | null;
  defaultCount: number;
  onDone: () => void;
}) {
  const modern = useRedesign();
  const [bootlegger, setBootlegger] = useState<Bootlegger | null>(bag?.bootlegger ?? null);
  const [editingBootlegger, setEditingBootlegger] = useState(false);
  const scriptId = base.id;
  const script = withSupplement(base, bootlegger);
  const save = usePreparedBags((s) => s.save);
  const remove = usePreparedBags((s) => s.remove);
  const [playerCount, setPlayerCount] = useState(bag?.playerCount ?? defaultCount);
  const [ids, setIds] = useState<string[]>(bag?.characterIds ?? []);
  const [outsiderChoices, setOutsiderChoices] = useState(bag?.outsiderChoices ?? {});
  /** The ones tapped in by hand: a random bag keeps them and fills the rest. */
  const [picks, setPicks] = useState<string[]>(bag?.characterIds ?? []);
  const [drunkBelieves, setDrunkBelieves] = useState<string | null>(bag?.drunkBelieves ?? null);
  const [fabled, setFabled] = useState<string[]>(() =>
    manualExtras(bag?.storytellerCharacters ?? []),
  );
  const [stormCatcher, setStormCatcher] = useState<string | null>(bag?.stormCatcher ?? null);
  const [pickingFabled, setPickingFabled] = useState(false);
  const [bluffs, setBluffs] = useState<string[]>(bag?.bluffs ?? []);
  /** The Fortune Teller's red herring, as a character in the bag. */
  const [redHerring, setRedHerring] = useState<string | null>(bag?.redHerring ?? null);
  /** What "Random legal bag" picked of those, to pick again: anything chosen by hand stays. */
  const [picked, setPicked] = useState<NightOneExtras>(NO_EXTRAS);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const withBluffs = bagHasBluffs(playerCount, fabled);
  const withFortuneTeller = fortuneTellerIn(ids, drunkBelieves);
  const contents = {
    ...(stormCatcher && fabled.includes('stormcatcher') && { stormCatcher }),
    ...(bootlegger && { bootlegger }),
    playerCount,
    characterIds: ids,
    outsiderChoices,
    drunkBelieves,
    storytellerCharacters: fabled,
    bluffs: withBluffs
      ? bluffs.filter((id) => bluffAvailable(ids, id, fabled) && script.characterIds.includes(id))
      : [],
    // Only while it's in the bag, with the Fortune Teller.
    redHerring:
      redHerring && withFortuneTeller && redHerringChoices(ids).includes(redHerring)
        ? redHerring
        : null,
  };
  const problem = preparedBagProblem(script, contents);
  const actual = bagCounts(ids);
  const guide = bagCountGuide(script, playerCount, ids, fabled, actual, outsiderChoices);
  const scriptCharacters = script.characterIds.map(getCharacter);
  const drunkOptions = scriptCharacters.filter(
    (c) => c.team === 'townsfolk' && bluffAvailable(ids, c.id, fabled),
  );

  const toggle = (c: CharacterDef, delta: 1 | -1 = ids.includes(c.id) ? -1 : 1) => {
    setMessage(null);
    const { characterIds: next, pinned } = adjustCopies(ids, picks, c.id, delta);
    if (!next.includes(c.id))
      setOutsiderChoices(changeOutsiderChoice(outsiderChoices, c.id, undefined));
    setBluffs(bluffs.filter((id) => bluffAvailable(next, id, fabled)));
    setIds(next);
    setPicks(pinned);
    if (
      !next.includes('drunk') ||
      (drunkBelieves && !bluffAvailable(next, drunkBelieves, fabled))
    ) {
      setDrunkBelieves(null);
    }
  };
  const randomise = () => {
    const random = randomReadyBag(script, playerCount, {
      keep: picks,
      outsiderChoices,
      drunkBelieves,
      storytellerCharacters: fabled,
      now: { bluffs, redHerring },
      picked,
    });
    if ('problem' in random) {
      setMessage(random.problem);
      return;
    }
    setMessage(null);
    setIds(random.bag.characterIds);
    setDrunkBelieves(random.bag.drunkBelieves);
    setBluffs(random.extras.bluffs);
    setRedHerring(random.extras.redHerring);
    setPicked(random.picked);
  };
  const clear = () => {
    setIds([]);
    setOutsiderChoices({});
    setPicks([]);
    setBluffs([]);
    setRedHerring(null);
    setPicked(NO_EXTRAS);
    setDrunkBelieves(null);
    setMessage(null);
  };
  const saveButton = (
    <button
      className="primary"
      disabled={problem !== null}
      style={{ opacity: problem ? 0.5 : 1 }}
      onClick={() => {
        save(scriptId.startsWith('custom-') ? base : scriptId, contents, me.id, bag?.id);
        onDone();
      }}
    >
      Save bag
    </button>
  );
  const optionalCharacters = (
    <>
      {!modern && <BagTips scriptId={scriptId} characterIds={ids} playerCount={playerCount} />}
      <FabledLoricRow
        picker={
          pickingFabled && (
            <FabledLoricPicker
              script={script}
              chosen={fabled}
              chosenNote="In the bag"
              bagIds={ids}
              editBootlegger={() => setEditingBootlegger(true)}
              bootleggerInUse={
                requiredExtras(bootlegger, ids, drunkBelieves, contents.bluffs, stormCatcher)
                  .length > 0
              }
              onToggle={(id) => {
                setMessage(null);
                if (id === 'stormcatcher' && fabled.includes(id)) setStormCatcher(null);
                if (id === 'bootlegger' && fabled.includes(id)) setBootlegger(null);
                if (fabled.includes(id))
                  setOutsiderChoices(changeOutsiderChoice(outsiderChoices, id, undefined));
                setFabled(fabled.includes(id) ? fabled.filter((f) => f !== id) : [...fabled, id]);
              }}
              onClose={() => setPickingFabled(false)}
            />
          )
        }
        stormCatcher={stormCatcher}
        onStorm={setStormCatcher}
        script={script}
        playerCount={playerCount}
        chosen={fabled}
        onEdit={() => setPickingFabled(true)}
      />
    </>
  );
  const changeCount = (n: number) => {
    setPlayerCount(Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, n)));
    setMessage(null);
  };

  return (
    <main className={modern ? 'screen redesigned design-bag bag-layout' : 'screen'}>
      {modern ? (
        <GameHeader
          title={bag ? 'Change bag' : 'Prepare a bag'}
          script={base.name + ' · ' + me.name}
          backLabel="Back"
          back={onDone}
          tools={<DesignSwitch />}
        />
      ) : (
        <header className="screen-header">
          <button className="back-button" onClick={onDone} aria-label="Back">
            ‹
          </button>
          <div className="grow">
            <h1>{bag ? 'Change bag' : 'New bag'}</h1>
            <p className="muted" style={{ margin: 0 }}>
              {me.name}'s bag{scriptId.startsWith('custom-') && ' · ' + base.name}
            </p>
          </div>
          <DesignSwitch />
        </header>
      )}
      <div className="row bag-size" style={{ justifyContent: 'center', gap: 16 }}>
        <button
          className="icon-button"
          onClick={() => changeCount(playerCount - 1)}
          disabled={playerCount <= MIN_PLAYERS}
          aria-label="Fewer players"
        >
          −
        </button>
        <strong style={{ fontSize: '1.3rem' }}>{playerCount} players</strong>
        <button
          className="icon-button"
          onClick={() => changeCount(playerCount + 1)}
          disabled={playerCount >= MAX_PLAYERS}
          aria-label="More players"
        >
          +
        </button>
        {modern && <RandomBag random={randomise} />}
      </div>
      {!fabled.length && <SheetSizes script={script} count={playerCount} />}
      <div className="bag-counts-pinned">
        {!modern && (
          <div className="row">
            <p className="grow" style={{ margin: 0 }}>
              <strong>
                {ids.length}/{playerCount}
              </strong>{' '}
              <span className="muted">characters</span>
            </p>
            {!modern && ids.length > 0 && (
              <button className="chip" onClick={clear}>
                Clear
              </button>
            )}
            <button className="chip" onClick={randomise}>
              Random legal bag
            </button>
          </div>
        )}
        {message && <p className="notice warning">{message}</p>}
        <TeamCountsBar
          actual={actual}
          guide={guide}
          onChange={(id, delta) => {
            setMessage(null);
            setOutsiderChoices(changeOutsiderChoice(outsiderChoices, id, delta));
          }}
        />
        {!modern && <BagAdvice script={script} bag={contents} />}
      </div>
      {fabled.includes('bootlegger') && (
        <BootleggerPanel
          script={script}
          extra={bootlegger}
          required={requiredExtras(bootlegger, ids, drunkBelieves, contents.bluffs, stormCatcher)}
          open={editingBootlegger}
          setOpen={setEditingBootlegger}
          change={(choices) => {
            setMessage(null);
            setBootlegger(choices);
          }}
        />
      )}
      {modern && <h2 className="bag-section">Script</h2>}
      <CharacterGrid
        bagView={modern ? { counts: actual, guide } : undefined}
        choices={scriptCharacters.map((c) => ({
          character: c,
          selected: ids.includes(c.id),
          ...(bootlegger?.characterIds.includes(c.id) && { note: 'Extra' }),
          ...(ids.includes(c.id) && picks.includes(c.id) && { note: 'Your pick' }),
        }))}
        copies={{
          ids,
          extras: fabled,
          limit: playerCount,
          change: (id, d) => toggle(getCharacter(id), d),
        }}
        onPick={toggle}
      />
      {ids.includes('drunk') && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {modern ? (
            <BagPennant
              id="drunk"
              random={
                drunkOptions.length
                  ? () => setDrunkBelieves(shuffle(drunkOptions)[0]!.id)
                  : undefined
              }
            >
              Drunk thinks they are
            </BagPennant>
          ) : (
            <strong>Which Townsfolk token goes in the bag instead of the Drunk?</strong>
          )}
          <CharacterGrid
            bagView={modern ? 'choice' : undefined}
            choices={drunkOptions.map((c) => ({ character: c, selected: drunkBelieves === c.id }))}
            onPick={(c) => setDrunkBelieves(c.id)}
          />
        </section>
      )}
      {!modern && optionalCharacters}
      {withFortuneTeller && (
        <RedHerringPicker
          choices={redHerringChoices(ids)}
          chosen={contents.redHerring}
          hint={
            ids.includes('fortuneteller')
              ? 'A good character in the bag (even the Fortune Teller): whoever gets it is the red herring.'
              : "Optional: the Drunk only thinks they're the Fortune Teller. Whoever gets the one you choose is the red herring."
          }
          onChange={(id, random) => {
            setRedHerring(id);
            setPicked({ ...picked, redHerring: random ? id : null });
          }}
        />
      )}
      {withBluffs ? (
        <BluffPicker
          script={script}
          ids={ids}
          extras={fabled}
          bluffs={contents.bluffs}
          drunkBelieves={drunkBelieves}
          onChange={setBluffs}
        />
      ) : (
        <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
          {noBluffsReason(fabled)}
        </p>
      )}
      {modern && (
        <>
          <h2 className="bag-section">Optional characters</h2>
          {optionalCharacters}
        </>
      )}
      <div className="sticky-actions">
        {modern && (
          <BagAdvice script={script} bag={contents}>
            <BagTips scriptId={scriptId} characterIds={ids} playerCount={playerCount} />
          </BagAdvice>
        )}
        {problem &&
          (ids.length > 0 || modern) &&
          (modern ? (
            <BagCorrection
              message={
                problem.startsWith('Choose ' + playerCount + ' characters (') ? (
                  <>
                    {ids.length < playerCount ? 'Choose' : 'Remove'}{' '}
                    {Math.abs(playerCount - ids.length)}{' '}
                    {ids.length < playerCount ? 'more' : 'extra'}{' '}
                    {Math.abs(playerCount - ids.length) === 1 ? 'character' : 'characters'} to
                    finish the bag.
                  </>
                ) : (
                  problem
                )
              }
            />
          ) : (
            <p className="notice info">{problem}</p>
          ))}
        {modern ? (
          <BagSummary
            count={playerCount}
            script={script}
            ids={ids}
            extras={fabled}
            clear={clear}
            remove={(id) => toggle(getCharacter(id), -1)}
          >
            {saveButton}
          </BagSummary>
        ) : (
          saveButton
        )}
        {bag &&
          (confirmDelete ? (
            <div className="row">
              <button className="grow" onClick={() => setConfirmDelete(false)}>
                Keep it
              </button>
              <button
                className="grow danger-text"
                onClick={() => {
                  remove(bag.id);
                  onDone();
                }}
              >
                Delete bag
              </button>
            </div>
          ) : (
            <button className="danger-text" onClick={() => setConfirmDelete(true)}>
              Delete this bag
            </button>
          ))}
      </div>
    </main>
  );
}
