import { useRedesign } from '../../redesign';
import { twinPartner } from '../../../engine/selectors/twins';
import { getCharacter } from '../../../data/characters';
import { alignmentOf, playerLabel, seatedPlayers } from '../../../engine/selectors/players';
import { CharacterToken } from '../../components/CharacterToken';
import { GrimoireView } from '../../components/GrimoireView';
import { IssueList } from '../../components/IssueList';
import { PrepBluffs } from './Bluffs';
import { PrepRedHerring } from './RedHerring';
import { TravellerAlignments } from './TravellerAlignments';
import { useSetup } from './useSetup';
import { AngelProtection } from '../game/AngelProtection';

export function PrepStep() {
  const { state, issues } = useSetup();
  const players = seatedPlayers(state);
  const believes = (id: string) => players.some((p) => p.believedCharacterId === id);

  const sections = [
    <AngelProtection key="angel" setup />,
    <TravellerAlignments key="travellers" />,
    believes('fortuneteller') && <PrepRedHerring key="rh" />,
    players.some((p) => p.characterId === 'eviltwin') && <Twin key="twin" />,
    <PrepBluffs key="bluffs" />,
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

/** Evil Twin: the twin is a player of the opposite alignment (Storyteller's choice). */
function Twin() {
  const { state, issues, dispatch } = useSetup();
  const modern = useRedesign();
  const evilTwin = seatedPlayers(state).find((p) => p.characterId === 'eviltwin')!;
  const twin = twinPartner(state, evilTwin.id);
  const side = alignmentOf(evilTwin);

  return (
    <section
      className="card twin-choice"
      style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
    >
      <div className="row">
        <CharacterToken character={getCharacter('eviltwin')} size={44} />
        <div className="grow">
          <h2 style={{ fontSize: '1.05rem' }}>Evil Twin's twin</h2>
          <div className="muted" style={{ fontSize: '0.85rem' }}>
            {playerLabel(state, evilTwin.id)} is the Evil Twin.{' '}
            {modern ? (
              'Both twins learn each other’s character on night 1.'
            ) : (
              <>
                Choose their twin: any {side === 'evil' ? 'good' : 'evil'} player. They learn each
                other on night 1.
              </>
            )}
          </div>
        </div>
      </div>
      {!modern && (
        <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
          {twin
            ? `Twin: ${twin.name}. Tap them again to clear it.`
            : 'Tap a player. Players on the same side as the Evil Twin are greyed out.'}
        </p>
      )}
      <GrimoireView
        state={state}
        bluffs="none"
        onPlayerTap={(id) =>
          dispatch({
            type: 'TwinChosen',
            ownerId: evilTwin.id,
            playerId: twin?.id === id ? null : id,
          })
        }
        seat={(p) => ({
          highlight: p.id === twin?.id,
          disabled: p.id === evilTwin.id || alignmentOf(p) === side,
          ...(p.id === evilTwin.id && { ring: 'actor' as const }),
        })}
        {...(modern
          ? {
              setupPrompt: (
                <>
                  <strong>{twin ? twin.name : 'Choose a twin'}</strong>
                  <span>
                    {twin
                      ? 'Tap again to clear'
                      : side === 'evil'
                        ? 'Tap a good player'
                        : 'Tap an evil player'}
                  </span>
                </>
              ),
            }
          : { legend: [{ tone: 'actor' as const, label: 'Evil Twin' }] })}
      />
      {/* The empty picker already asks for a twin. Review still lists every blocker. */}
      <IssueList
        issues={issues.filter(
          (i) => i.topic === 'eviltwin' && (!modern || twin || i.playerIds?.length),
        )}
      />
    </section>
  );
}
