import { useEffect, useState } from 'react';
import { usePreparedBags } from '../../../app/preparedBags';
import { getCharacter, TRAVELLERS } from '../../../data/characters';
import type { CharacterDef } from '../../../data/schema';
import type { Bag } from '../../../engine/model/state';
import { bagEvents, effectiveBag, randomBag } from '../../../engine/setup/bag';
import {
  legalTeamCounts,
  MAX_PLAYERS,
  MIN_PLAYERS,
  sameCounts,
  type TeamCounts,
} from '../../../engine/setup/counts';
import { BagTokens } from '../../components/BagTokens';
import { CharacterGrid } from '../../components/CharacterGrid';
import { IssueList } from '../../components/IssueList';
import { TeamCountsBar } from '../../components/TeamCountsBar';
import {
  StorytellerCharactersPicker,
  StorytellerCharactersRow,
} from '../game/StorytellerCharactersPicker';
import { useSetup } from './useSetup';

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
  const markUsed = usePreparedBags((s) => s.use);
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

  // Bags prepared ahead of time for this many players (not ones another game is using).
  const preparedHere = (prepared ?? []).filter(
    (b) =>
      b.scriptId === state.scriptId &&
      b.playerCount === counted &&
      (b.usedBy === null || b.usedBy === state.id),
  );
  const choosePrepared = (bagId: string) => {
    const chosenBag = preparedHere.find((b) => b.id === bagId);
    if (!chosenBag) return;
    setProblem(null);
    update({
      characterIds: [...chosenBag.characterIds, ...travellerIds],
      drunkBelieves: chosenBag.drunkBelieves,
      pinned: [...chosenBag.characterIds],
    });
    markUsed(chosenBag.id, state.id);
  };

  const scriptCharacters = script.characterIds.map(getCharacter);
  const drunkOptions = scriptCharacters.filter((c) => c.team === 'townsfolk' && !chosen.has(c.id));
  const travellers = [...TRAVELLERS].sort(
    (a, b) =>
      Number(b.edition === 'tb') - Number(a.edition === 'tb') || a.name.localeCompare(b.name),
  );

  return (
    <>
      {preparedHere.length > 0 && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <strong>Your prepared bags for {counted} players</strong>
          {preparedHere.map((b) => (
            <button
              key={b.id}
              className={`list-button prepared-bag${b.usedBy === state.id ? ' selected' : ''}`}
              aria-pressed={b.usedBy === state.id}
              onClick={() => choosePrepared(b.id)}
            >
              <BagTokens characterIds={b.characterIds} />
              <span className="muted" style={{ fontSize: '0.85rem' }}>
                {b.usedBy === state.id ? '✓ Using this one' : 'Tap to use'} · made{' '}
                {new Date(b.createdAt).toLocaleDateString()}
              </span>
            </button>
          ))}
        </section>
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

      <button onClick={() => setShowTravellers((v) => !v)}>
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

      <IssueList issues={issues.filter((i) => i.section === 'bag')} />
    </>
  );
}
