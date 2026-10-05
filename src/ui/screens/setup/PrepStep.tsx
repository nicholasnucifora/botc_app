import { getCharacter } from '../../../data/characters';
import { investigatorRules } from '../../../engine/characters/tb/investigator';
import { librarianRules } from '../../../engine/characters/tb/librarian';
import { washerwomanRules } from '../../../engine/characters/tb/washerwoman';
import { alignmentOf, playerLabel, seatedPlayers } from '../../../engine/selectors/players';
import { EVIL_INFO_MIN_PLAYERS } from '../../../engine/setup/counts';
import { hasStorytellerCharacter, startingEvilInfo } from '../../../engine/selectors/storyteller';
import { CharacterToken } from '../../components/CharacterToken';
import { GrimoireView } from '../../components/GrimoireView';
import { IssueList } from '../../components/IssueList';
import { StartingInfoEditor } from './StartingInfoEditor';
import { useSetup } from './useSetup';

export function PrepStep() {
  const { state, issues } = useSetup();
  const players = seatedPlayers(state);
  const believes = (id: string) => players.some((p) => p.believedCharacterId === id);

  const sections = [
    believes('fortuneteller') && <RedHerring key="rh" />,
    <Bluffs key="bluffs" enabled={startingEvilInfo(state)} />,
    ...[washerwomanRules, librarianRules, investigatorRules]
      .filter((rules) => believes(rules.holderId))
      .map((rules) => <StartingInfoEditor key={rules.holderId} rules={rules} />),
  ].filter(Boolean);

  const unassigned = players.some((p) => !p.characterId);
  return (
    <>
      {unassigned && (
        <p className="issue warning">
          Some players don't have a character yet. Finish that first so these choices make sense.
        </p>
      )}
      {sections}
      <IssueList issues={issues.filter((i) => i.section === 'prep' && !i.topic)} />
    </>
  );
}

function RedHerring() {
  const { state, issues, dispatch } = useSetup();
  const players = seatedPlayers(state);
  const realFortuneTeller = players.find((p) => p.characterId === 'fortuneteller');
  const drunkFortuneTeller = players.find(
    (p) => p.characterId === 'drunk' && p.believedCharacterId === 'fortuneteller',
  );
  const redHerring = state.redHerringId ? state.players[state.redHerringId] : undefined;

  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="row">
        <CharacterToken character={getCharacter('fortuneteller')} size={44} />
        <div className="grow">
          <h2 style={{ fontSize: '1.05rem' }}>Fortune Teller red herring</h2>
          <div className="muted" style={{ fontSize: '0.85rem' }}>
            {realFortuneTeller
              ? `${playerLabel(state, realFortuneTeller.id)}. Any good player, even the Fortune Teller. Fixed for the whole game.`
              : `Optional: ${playerLabel(state, drunkFortuneTeller!.id)} is the Drunk, so there's no real Fortune Teller.`}
          </div>
        </div>
      </div>
      <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
        {redHerring
          ? `Red herring: ${redHerring.name}. Tap them again to clear it.`
          : 'Tap a good player. Evil players are greyed out.'}
      </p>
      <GrimoireView
        state={state}
        bluffs="none"
        onPlayerTap={(id) =>
          dispatch({ type: 'RedHerringSet', playerId: state.redHerringId === id ? null : id })
        }
        seat={(p) => ({
          highlight: p.id === state.redHerringId,
          disabled: alignmentOf(p) !== 'good',
          ...(p.believedCharacterId === 'fortuneteller' && { ring: 'actor' as const }),
        })}
        legend={[{ tone: 'actor', label: 'Fortune Teller' }]}
      />
      <IssueList issues={issues.filter((i) => i.topic === 'fortuneteller')} />
    </section>
  );
}

function Bluffs({ enabled }: { enabled: boolean }) {
  const { state, script, issues, dispatch } = useSetup();
  const players = seatedPlayers(state);

  if (!enabled) {
    return (
      <section className="card muted">
        {hasStorytellerCharacter(state, 'tor')
          ? "No Demon bluffs: with Tor there's no Minion or Demon info."
          : `No Demon bluffs: Minion and Demon info only happens with ${EVIL_INFO_MIN_PLAYERS}+ players (Travellers not counted), or with the Toymaker.`}
      </section>
    );
  }

  const inPlay = new Set(players.flatMap((p) => (p.characterId ? [p.characterId] : [])));
  const options = script.characterIds
    .map(getCharacter)
    .filter((c) => (c.team === 'townsfolk' || c.team === 'outsider') && !inPlay.has(c.id));
  const drunkBelieves = new Set(
    players.filter((p) => p.characterId === 'drunk').map((p) => p.believedCharacterId),
  );
  const toggle = (id: string) => {
    const selected = state.bluffs.includes(id);
    if (!selected && state.bluffs.length >= 3) return;
    dispatch({
      type: 'BluffsSet',
      characterIds: selected ? state.bluffs.filter((b) => b !== id) : [...state.bluffs, id],
    });
  };

  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div>
        <h2 style={{ fontSize: '1.05rem' }}>Demon bluffs ({state.bluffs.length}/3)</h2>
        <div className="muted" style={{ fontSize: '0.85rem' }}>
          3 good characters not in play, shown to the Demon on night 1.
          {state.bluffs.length >= 3 && ' Tap a chosen one to swap it.'}
        </div>
      </div>
      <div className="token-grid">
        {options.map((c) => {
          const selected = state.bluffs.includes(c.id);
          return (
            <button
              key={c.id}
              className={`token-choice${selected ? ' selected' : ''}`}
              aria-pressed={selected}
              onClick={() => toggle(c.id)}
              style={{ opacity: !selected && state.bluffs.length >= 3 ? 0.45 : 1 }}
            >
              <CharacterToken character={c} size={48} />
              {c.name}
              {drunkBelieves.has(c.id) && (
                <span style={{ color: 'var(--warn)' }}>Drunk thinks</span>
              )}
            </button>
          );
        })}
      </div>
      <IssueList issues={issues.filter((i) => i.topic === 'bluffs')} />
    </section>
  );
}
