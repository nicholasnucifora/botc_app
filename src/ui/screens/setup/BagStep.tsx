import { useEffect, useRef, useState } from 'react';
import { useFriends } from '../../../app/friends';
import type { PreparedBag } from '../../../app/persistence/db';
import { bagForGame, bagsOf, othersBags, usePreparedBags } from '../../../app/preparedBags';
import { useStoryteller } from '../../../app/storyteller';
import { getCharacter, TRAVELLERS } from '../../../data/characters';
import type { CharacterDef } from '../../../data/schema';
import type { Bag } from '../../../engine/model/state';
import { seatedPlayers } from '../../../engine/selectors/players';
import { bagEvents, effectiveBag, randomBag } from '../../../engine/setup/bag';
import { bluffsFromBag } from '../../../engine/setup/preparedBags';
import {
  legalTeamCounts,
  MAX_PLAYERS,
  MIN_PLAYERS,
  sameCounts,
  type TeamCounts,
} from '../../../engine/setup/counts';
import { Avatar } from '../../components/Avatar';
import { BagExtras, BagTokens } from '../../components/BagTokens';
import { CharacterGrid } from '../../components/CharacterGrid';
import { HoldButton } from '../../components/HoldButton';
import { IssueList } from '../../components/IssueList';
import { Sheet } from '../../components/Sheet';
import { StorytellerSheet } from '../../components/StorytellerChoices';
import { TeamCountsBar } from '../../components/TeamCountsBar';
import {
  StorytellerCharactersPicker,
  StorytellerCharactersRow,
} from '../game/StorytellerCharactersPicker';
import { GameBluffs } from './Bluffs';
import { GameRedHerring } from './RedHerring';
import { useSetup } from './useSetup';
import { BagTips } from '../BagTips';

/**
 * The characters in play: tap the tokens that went in the bag (plus any Travellers). The
 * grimoire always matches: new characters are dealt to whoever doesn't have one yet.
 */
export function BagStep() {
  const { state, script, issues, dispatch } = useSetup();
  const bag = effectiveBag(state);
  const people = state.seats.length;
  const chosen = new Set(bag.characterIds);
  const defs = bag.characterIds.map(getCharacter);
  const travellersChosen = defs.filter((d) => d.team === 'traveller');
  const [showTravellers, setShowTravellers] = useState(travellersChosen.length > 0);
  const [problem, setProblem] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const prepared = usePreparedBags((s) => s.bags);
  const loadPrepared = usePreparedBags((s) => s.load);
  const storyteller = useStoryteller();
  const travellersButton = useRef<HTMLButtonElement>(null);
  /** They've said they're the Storyteller, so their bags can show (asked each time). */
  const [showPrepared, setShowPrepared] = useState(false);
  const [choosingStoryteller, setChoosingStoryteller] = useState(false);
  const friends = useFriends((s) => s.friends);
  /** Someone else's bag, waiting for a hold past the warning: whoever made it is playing. */
  const [warning, setWarning] = useState<PreparedBag | null>(null);
  useEffect(() => {
    if (prepared === null) void loadPrepared();
  }, [prepared, loadPrepared]);

  const update = (next: Bag) => dispatch(...bagEvents(state, next));

  // Anything tapped in is "picked": a random bag keeps it and fills the rest.
  const toggle = (character: CharacterDef) => {
    setProblem(null);
    const removing = chosen.has(character.id);
    const ids = removing
      ? bag.characterIds.filter((id) => id !== character.id)
      : [...bag.characterIds, character.id];
    const pinned = removing
      ? bag.pinned.filter((id) => id !== character.id)
      : [...bag.pinned, character.id];
    // The Drunk's token only matters while the Drunk is in, and can't be a character in play.
    const believes =
      ids.includes('drunk') && bag.drunkBelieves && !ids.includes(bag.drunkBelieves)
        ? bag.drunkBelieves
        : null;
    update({ characterIds: ids, drunkBelieves: believes, pinned });
  };

  const travellerIds = travellersChosen.map((d) => d.id);
  const randomise = () => {
    const result = randomBag(script, people - travellerIds.length, {
      keep: bag.pinned.filter((id) => !travellerIds.includes(id)),
      drunkBelieves: bag.drunkBelieves,
      storytellerCharacters: state.storytellerCharacters,
    });
    if ('problem' in result) {
      setProblem(result.problem);
      return;
    }
    setProblem(null);
    update({
      ...result.bag,
      characterIds: [...result.bag.characterIds, ...travellerIds],
      pinned: bag.pinned,
    });
  };

  const clear = () => {
    setProblem(null);
    update({
      characterIds: travellerIds,
      drunkBelieves: null,
      pinned: bag.pinned.filter((id) => travellerIds.includes(id)),
    });
  };

  const counted = people - travellersChosen.length;
  const actual: TeamCounts = { townsfolk: 0, outsider: 0, minion: 0, demon: 0 };
  for (const d of defs) if (d.team in actual) actual[d.team as keyof TeamCounts]++;
  // The legal counts (the Godfather and Sentinel allow more than one): the one matching, if any.
  const legal =
    counted >= MIN_PLAYERS && counted <= MAX_PLAYERS
      ? legalTeamCounts(counted, bag.characterIds, state.storytellerCharacters)
      : [];
  const expected = legal.find((c) => sameCounts(c, actual)) ?? legal[0] ?? null;

  // This Storyteller's bags for this many players (not ones another game is using).
  const mine = bagsOf(prepared, storyteller?.id).filter(
    (b) => b.scriptId === state.scriptId && (b.usedBy === null || b.usedBy === state.id),
  );
  const preparedHere = mine.filter((b) => b.playerCount === counted);
  const using = bagForGame(prepared, state);
  // Bags for fewer players: someone playing a Traveller would bring them into reach.
  const smaller = [
    ...new Set(
      mine
        .map((b) => b.playerCount)
        .filter((n) => n < counted && n >= Math.max(MIN_PLAYERS, counted - MAX_TRAVELLERS)),
    ),
  ].sort((a, b) => a - b);
  const openTravellers = () => {
    setShowTravellers(true);
    requestAnimationFrame(() =>
      travellersButton.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  };
  const travellerHint = (
    <span className="muted" style={{ fontSize: '0.9rem' }}>
      Is anyone playing a Traveller? Choose them under{' '}
      <button className="link-button" onClick={openTravellers}>
        Travellers
      </button>{' '}
      first: bags are for everyone else, so you'll see the ones for fewer players.
    </span>
  );
  const maker = (friendId: string | null) => friends?.find((f) => f.id === friendId);
  /** A prepared bag goes into the game: its characters, and whatever else it holds. */
  const takeBag = (chosenBag: PreparedBag) => {
    setProblem(null);
    const next: Bag = {
      characterIds: [...chosenBag.characterIds, ...travellerIds],
      drunkBelieves: chosenBag.drunkBelieves,
      pinned: [...chosenBag.characterIds],
    };
    // Its Fabled & Loric, bluffs and red herring come with it, so they're ready for night 1.
    const bluffs = bluffsFromBag(chosenBag.bluffs, state.bluffs, next.characterIds);
    const events = bagEvents(state, next);
    for (const id of chosenBag.storytellerCharacters) {
      if (!state.storytellerCharacters.includes(id)) {
        events.push({ type: 'StorytellerCharacterAdded', characterId: id });
      }
    }
    if (bluffs.join() !== state.bluffs.join()) {
      events.push({ type: 'BluffsSet', characterIds: bluffs });
    }
    // Its red herring too (whoever gets that character), if it has one.
    if (chosenBag.redHerring) {
      events.push({ type: 'RedHerringRoleSet', characterId: chosenBag.redHerring });
    }
    // Remembered, but only used up when the game starts. Who made it is noted for the review.
    events.push({
      type: 'PreparedBagChosen',
      bagId: chosenBag.id,
      preparedBy: chosenBag.preparedBy,
      preparedByName: maker(chosenBag.preparedBy)?.name ?? 'Someone',
    });
    dispatch(...events);
  };

  // Other people's bags for this many: usable without a look inside first.
  const others = othersBags(prepared, storyteller?.id, {
    scriptId: state.scriptId,
    playerCount: counted,
    gameId: state.id,
  });
  const playingTonight = (friendId: string | null) =>
    seatedPlayers(state).some((p) => p.rosterId === friendId);
  const takeTheirs = (theirs: readonly PreparedBag[]) => {
    // The oldest first: they're all the same from the outside.
    const oldest = theirs[0]!;
    if (playingTonight(oldest.preparedBy)) setWarning(oldest);
    else takeBag(oldest);
  };

  const scriptCharacters = script.characterIds.map(getCharacter);
  const drunkOptions = scriptCharacters.filter((c) => c.team === 'townsfolk' && !chosen.has(c.id));
  const travellers = [...TRAVELLERS].sort(
    (a, b) =>
      Number(b.edition === 'tb') - Number(a.edition === 'tb') || a.name.localeCompare(b.name),
  );

  return (
    <>
      {storyteller && seatedPlayers(state).some((p) => p.rosterId === storyteller.id) && (
        <p className="notice warning">
          {storyteller.name} is the Storyteller but has a seat in this game. Tap their seat on the
          Grimoire step to replace or remove them.
        </p>
      )}
      {storyteller && preparedHere.length > 0 && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <strong>
            {storyteller.name} has {preparedHere.length} prepared{' '}
            {preparedHere.length === 1 ? 'bag' : 'bags'} for {counted} players
          </strong>
          {showPrepared ? (
            <>
              {preparedHere.map((b) => (
                <button
                  key={b.id}
                  className={`list-button prepared-bag${using?.id === b.id ? ' selected' : ''}`}
                  aria-pressed={using?.id === b.id}
                  onClick={() => takeBag(b)}
                >
                  <BagTokens characterIds={b.characterIds} />
                  <BagExtras
                    storytellerCharacters={b.storytellerCharacters}
                    bluffs={b.bluffs}
                    redHerring={b.redHerring}
                  />
                  <span className="muted" style={{ fontSize: '0.85rem' }}>
                    {using?.id === b.id ? '✓ Using this one' : 'Tap to use'} · made{' '}
                    {new Date(b.createdAt).toLocaleDateString()}
                  </span>
                </button>
              ))}
              <span className="muted" style={{ fontSize: '0.9rem' }}>
                {using
                  ? 'It comes off your saved bags when you start the game, not before, so you can still change your mind.'
                  : 'A bag comes off your saved bags when you start a game with it, not when you pick it.'}
              </span>
            </>
          ) : (
            <>
              <span className="muted" style={{ fontSize: '0.9rem' }}>
                {using && 'This game is using one. '}
                Are you {storyteller.name}? If not, don't open{' '}
                {preparedHere.length === 1 ? 'it' : 'them'}: you'd see what's inside.
              </span>
              <HoldButton
                className="go"
                label={`Yes, I'm ${storyteller.name}`}
                onComplete={() => setShowPrepared(true)}
              />
              <button onClick={() => setChoosingStoryteller(true)}>No, I'm someone else</button>
            </>
          )}
          {travellersChosen.length === 0 && counted - 1 >= MIN_PLAYERS && travellerHint}
        </section>
      )}
      {others.length > 0 && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <strong>Bags other people made for {counted} players</strong>
          <span className="muted" style={{ fontSize: '0.9rem' }}>
            You can use one. You won't see what's in it until it's in this game.
          </span>
          {others.map(({ preparedBy, bags: theirs }) => {
            const who = maker(preparedBy);
            return (
              <div key={preparedBy} className="row" style={{ gap: 10 }}>
                <Avatar
                  name={who?.name ?? '?'}
                  {...(who?.photo && { photo: who.photo })}
                  size={32}
                />
                <span className="grow">
                  <strong>{who?.name ?? 'Someone'}</strong>{' '}
                  <span className="muted">
                    ({theirs.length} {theirs.length === 1 ? 'bag' : 'bags'})
                  </span>
                </span>
                {using?.preparedBy === preparedBy ? (
                  <span className="muted">✓ Using one</span>
                ) : (
                  <button className="chip" onClick={() => takeTheirs(theirs)}>
                    Use one
                  </button>
                )}
              </div>
            );
          })}
        </section>
      )}
      {warning && (
        <Sheet label="Use their bag?" onClose={() => setWarning(null)}>
          <p className="notice warning" style={{ margin: 0 }}>
            {maker(warning.preparedBy)?.name ?? 'Whoever made it'} made this bag and is playing in
            this game, so they may recognise the characters.
          </p>
          <HoldButton
            label="Hold to use it anyway"
            onComplete={() => {
              takeBag(warning);
              setWarning(null);
            }}
          />
          <button onClick={() => setWarning(null)}>Cancel</button>
        </Sheet>
      )}
      {storyteller && preparedHere.length === 0 && smaller.length > 0 && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <strong>
            {storyteller.name} has prepared bags for {listSizes(smaller)} players
          </strong>
          {travellerHint}
        </section>
      )}
      {choosingStoryteller && (
        <StorytellerSheet
          onChosen={() => {
            setChoosingStoryteller(false);
            // Asked "Are you …?" again with the new name: a mis-tap would show someone else's bags.
            setShowPrepared(false);
          }}
          onClose={() => setChoosingStoryteller(false)}
        />
      )}
      <div className="row">
        <p className="grow" style={{ margin: 0 }}>
          <strong>
            {bag.characterIds.length}/{people}
          </strong>{' '}
          <span className="muted">
            characters for {people} {people === 1 ? 'person' : 'people'}
          </span>
        </p>
        {bag.characterIds.length > travellerIds.length && (
          <button className="chip" onClick={clear}>
            Clear
          </button>
        )}
        <button className="chip" onClick={randomise} disabled={counted < MIN_PLAYERS}>
          Random legal bag
        </button>
      </div>
      {problem && <p className="notice warning">{problem}</p>}
      <TeamCountsBar actual={actual} expected={expected} />
      <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
        Tap the tokens you put in the bag. "Random legal bag" keeps the ones you tapped and fills
        the rest. They're dealt at random; you'll drag them to the right people next.
      </p>

      <CharacterGrid
        choices={scriptCharacters.map((c) => ({
          character: c,
          selected: chosen.has(c.id),
          ...(chosen.has(c.id) && bag.pinned.includes(c.id) && { note: 'Your pick' }),
        }))}
        onPick={toggle}
      />

      {chosen.has('drunk') && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <strong>Which Townsfolk token went in the bag instead of the Drunk?</strong>
          <CharacterGrid
            choices={drunkOptions.map((c) => ({
              character: c,
              selected: bag.drunkBelieves === c.id,
            }))}
            onPick={(c) => update({ ...bag, drunkBelieves: c.id })}
          />
        </section>
      )}

      <BagTips
        scriptId={state.scriptId}
        characterIds={bag.characterIds.filter((id) => !travellerIds.includes(id))}
        playerCount={counted}
      />

      <button ref={travellersButton} onClick={() => setShowTravellers((v) => !v)}>
        {showTravellers
          ? 'Hide Travellers'
          : `Travellers${travellersChosen.length ? ` (${travellersChosen.length} in)` : ''}`}
      </button>
      {showTravellers && (
        <CharacterGrid
          choices={travellers.map((c) => ({ character: c, selected: chosen.has(c.id) }))}
          onPick={toggle}
        />
      )}

      <StorytellerCharactersRow onEdit={() => setPicking(true)} />
      {picking && <StorytellerCharactersPicker onClose={() => setPicking(false)} />}

      <GameRedHerring />
      <GameBluffs />

      <IssueList issues={issues.filter((i) => i.section === 'bag')} />
    </>
  );
}

/** Travellers on top of the players: up to 5. */
const MAX_TRAVELLERS = 5;

/** "14", "13 and 14", "12, 13 and 14". */
function listSizes(sizes: readonly number[]): string {
  return sizes.length === 1
    ? String(sizes[0])
    : `${sizes.slice(0, -1).join(', ')} and ${sizes[sizes.length - 1]}`;
}
