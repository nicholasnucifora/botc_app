import { useRedesign } from '../../redesign';
import { GameCircle } from '../../components/GameCircle';
import { applyEvent } from '../../../engine/reducer';
import { useState } from 'react';
import {
  changeVolunteers,
  duchessChoices,
  duchessGroup,
} from '../../../engine/characters/storyteller/duchess';
import { listOf, note, who } from '../../../engine/day/note';
import type { GameState } from '../../../engine/model/state';
import { GrimoireView } from '../../components/GrimoireView';
import { NoteParts } from '../../components/NoteParts';
import { RichText } from '../../components/RichText';
import { Sheet } from '../../components/Sheet';
import { useGame } from '../../useGame';
import type { StepEnv } from '../night/stepEnv';

/** Only on the private grimoire. The players never need to pass the phone around by day. */
function Visitors({
  state,
  visitorIds,
  falseInfoId,
  choosing,
  onTap,
}: {
  state: GameState;
  visitorIds: string[];
  falseInfoId: string | null;
  choosing: boolean;
  onTap: (id: string) => void;
}) {
  return (
    <GrimoireView
      state={state}
      bluffs="none"
      seat={(p) => ({
        disabled: choosing && !visitorIds.includes(p.id),
        ...(visitorIds.includes(p.id) && {
          ring: p.id === falseInfoId ? ('redherring' as const) : ('actor' as const),
        }),
      })}
      onPlayerTap={(id) => {
        if (!choosing || visitorIds.includes(id)) onTap(id);
      }}
      legend={[
        { tone: 'actor', label: 'Visitor' },
        ...(falseInfoId ? [{ tone: 'redherring' as const, label: 'False info' }] : []),
      ]}
    />
  );
}

function VisitHelp() {
  return (
    <details className="duchess-help">
      <summary>How visits work</summary>
      <p>
        Ask who wants to visit. A show of hands or telling you is enough. Players can change their
        minds before dusk. They don’t need to come to you together or get up at night.
      </p>
      <p>
        The group must settle on exactly three. With two or four, nobody visits. Never take the
        first three or choose a spare yourself.
      </p>
      <p>
        Dead players and Travellers can volunteer. Keep anyone who dies or is executed. If someone
        leaves the game, check the group again.
      </p>
      <p>
        A drunk or poisoned visitor still counts and gets a number. The Duchess gives this
        information. Only their own ability is impaired.
      </p>
      <p>
        Tonight, wake each visitor separately. Two learn how many of all three are evil, including
        themselves. You choose who gets a different number. Keep that choice secret.
      </p>
    </details>
  );
}

export function DuchessSheet({ day, onClose }: { day: number; onClose: () => void }) {
  const { state, dispatch } = useGame();
  const group = duchessGroup(state, day);
  const { visitorIds, falseInfoId, ready } = group;
  const [picking, setPicking] = useState(false);
  const choosing = picking && ready;
  const modern = useRedesign();
  const [draft, update] = useState(() => ({ ...changeVolunteers(state), falseInfoId }));
  if (modern) {
    const next = applyEvent(state, draft);
    const visitors = duchessGroup(next, day);
    return (
      <Sheet label="Duchess visitors" title="Duchess visitors" onClose={onClose}>
        <p>{group.changed ? group.status : visitors.status}</p>
        <GameCircle
          state={state}
          picked={visitors.visitorIds}
          choose={(id) => update(changeVolunteers(next, id))}
        >
          <strong>{visitors.visitorIds.length} visitors</strong>
        </GameCircle>
        {visitors.ready && (
          <>
            <p>Privately choose who gets the wrong number, or decide tonight.</p>
            <GameCircle
              state={state}
              allowed={(id) => visitors.visitorIds.includes(id)}
              picked={draft.falseInfoId ? [draft.falseInfoId] : []}
              choose={(id) =>
                update({ ...draft, falseInfoId: id === draft.falseInfoId ? null : id })
              }
            />
          </>
        )}
        <button
          className="primary"
          onClick={() => {
            if (
              group.changed ||
              draft.falseInfoId !== falseInfoId ||
              visitors.visitorIds.join() !== visitorIds.join()
            )
              dispatch(draft);
            onClose();
          }}
        >
          {group.changed ? 'Confirm remaining volunteers' : 'Save visitors'}
        </button>
        <VisitHelp />
      </Sheet>
    );
  }
  return (
    <Sheet tall label="Duchess visitors" onClose={onClose}>
      <div className="row">
        <h2 className="grow">Duchess · Day {day}</h2>
        <button className="primary" onClick={onClose}>
          Done
        </button>
      </div>
      <div
        aria-live="polite"
        className={ready ? 'notice ok' : visitorIds.length ? 'notice warning' : 'notice info'}
      >
        <strong>
          {visitorIds.length} {visitorIds.length === 1 ? 'volunteer' : 'volunteers'}
        </strong>{' '}
        ·{' '}
        {!ready ? (
          group.status
        ) : choosing ? (
          'Tap one visitor to get the wrong number.'
        ) : falseInfoId ? (
          <NoteParts
            state={state}
            roleIcons={false}
            parts={note`${who(falseInfoId)} gets the wrong number.`}
          />
        ) : (
          'Choose who gets false info now or tonight.'
        )}
      </div>
      <div className="muted">
        {choosing ? 'Keep this choice private.' : 'Tap each volunteer. Tap again if they withdraw.'}
      </div>
      <Visitors
        state={state}
        visitorIds={visitorIds}
        falseInfoId={falseInfoId}
        choosing={choosing}
        onTap={(id) => {
          if (choosing) {
            dispatch({ type: 'DuchessVisitorsSet', visitorIds, falseInfoId: id });
            setPicking(false);
          } else dispatch(changeVolunteers(state, id));
        }}
      />
      {group.changed && (
        <button onClick={() => dispatch(changeVolunteers(state))}>
          Confirm remaining volunteers
        </button>
      )}
      {ready && (
        <button onClick={() => setPicking(!choosing)}>
          {choosing
            ? 'Back to volunteers'
            : falseInfoId
              ? 'Change who gets false info'
              : 'Choose who gets false info'}
        </button>
      )}
      <VisitHelp />
    </Sheet>
  );
}

/** Before the first wake. A single decision supplies all three private cards. */
export function DuchessBrief({ env }: { env: StepEnv }) {
  const { state, night, runner } = env;
  const choice = duchessChoices(state, night, runner.decisions);
  if (!choice) return null;
  const { visitorIds, options, evil, falseInfoId, numbers, wrong, result } = choice;
  const pick = (changes: Record<string, string>) =>
    env.set({ decisions: { ...runner.decisions, ...changes } });
  return (
    <>
      <div className="notice info">
        <NoteParts
          state={state}
          roleIcons={false}
          parts={note`Wake ${listOf(visitorIds)} separately, even if dead, drunk or poisoned.`}
        />
      </div>
      <Visitors
        state={state}
        visitorIds={visitorIds}
        falseInfoId={falseInfoId}
        choosing
        onTap={(id) => pick({ falseInfoId: id })}
      />
      <p className="notice warning">
        {falseInfoId ? (
          <NoteParts
            state={state}
            roleIcons={false}
            parts={note`${who(falseInfoId)} gets false info. Tap to change.`}
          />
        ) : (
          'Tap one visitor on the circle to receive the false number.'
        )}
      </p>
      {options.length === 1 ? (
        <p className="notice ok">
          <strong>{evil} of 3 evil.</strong> Two visitors hear this count.
        </p>
      ) : (
        <section className="list">
          <strong>How many count as evil for this visit?</strong>
          {options.map((o) => (
            <button
              key={o.value}
              className={evil === o.value ? 'chip selected' : 'chip'}
              aria-pressed={evil === o.value}
              onClick={() => pick({ evil: String(o.value), wrong: '' })}
            >
              {o.value} · <RichText state={state} text={o.reason} />
            </button>
          ))}
        </section>
      )}
      {evil !== null && (
        <section className="list">
          <strong>Choose the false number</strong>
          <div className="chip-row">
            {numbers.map((n) => (
              <button
                key={n}
                className={wrong === n ? 'chip selected' : 'chip'}
                aria-pressed={wrong === n}
                disabled={n === evil}
                onClick={() => pick({ wrong: String(n) })}
              >
                {n}
              </button>
            ))}
          </div>
        </section>
      )}
      <div className={result ? 'sticky-actions' : 'list'}>
        <button
          className={result ? 'primary' : 'chip'}
          disabled={!result}
          onClick={() => result && env.complete(result)}
        >
          Start private visits
        </button>
      </div>
    </>
  );
}
