import { GameCircle } from './GameCircle';
import { registrationMarks } from '../screens/day/dayActions';
import { RegistrationKey } from '../screens/day/ActionPicker';
import { getCharacter } from '../../data/characters';
import { CharacterGrid } from './CharacterGrid';
import type { GameState } from '../../engine/model/state';
import type { Answers, Decision } from '../../engine/resolution/decisions';
import { GrimoireView } from './GrimoireView';
import { RichText } from './RichText';

/**
 * Storyteller's-choice questions (★), one after another. Nothing is pre-selected: the app lists
 * what the rules allow and the Storyteller picks. Questions about a player are answered on the
 * grimoire, with anyone who isn't an option greyed out.
 */
export function DecisionList({
  state,
  decisions,
  answers,
  onAnswer,
  onAsk,
  advanceOnPick = false,
  popup,
}: {
  state: GameState;
  decisions: readonly Decision[];
  answers: Answers;
  onAnswer: (id: string, value: string) => void;
  /** Hand the phone to the player a question is for (the Harlot's chosen player). */
  onAsk?: (decision: Decision) => void;
  /** Picking immediately opens the next question, so there's no selection to display. */
  advanceOnPick?: boolean;
  popup?: 'day' | 'doomsayer' | undefined;
}) {
  return (
    <>
      {decisions.map((d) => {
        const answer = answers[d.id];
        const onCircle = d.pick === 'player' ? d.options.filter((o) => state.players[o.value]) : [];
        const asButtons = d.options.filter((o) => !onCircle.includes(o));
        const allowed = (id: string) => onCircle.some((o) => o.value === id);
        const variable = popup === 'doomsayer' && d.id === 'target';
        const picked = onCircle.find((o) => o.value === answer);
        return (
          <section
            key={d.id}
            className="card"
            style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
          >
            <strong>
              <RichText text={d.question} state={state} />
            </strong>
            {d.ask && onAsk && (
              <button className={answer ? '' : 'primary'} onClick={() => onAsk(d)}>
                Hand the phone to {state.players[d.ask.playerId]?.name ?? '?'}
              </button>
            )}
            {onCircle.length > 0 && (
              <>
                {popup ? (
                  <>
                    <GameCircle
                      state={state}
                      allowed={allowed}
                      marks={variable ? registrationMarks(state, allowed) : []}
                      picked={answer ? [answer] : []}
                      choose={(id) => onAnswer(d.id, id)}
                    />
                    {variable && <RegistrationKey state={state} allowed={allowed} />}
                  </>
                ) : (
                  <GrimoireView
                    state={state}
                    bluffs="none"
                    onPlayerTap={(id) => onAnswer(d.id, id)}
                    seat={(p) => ({
                      highlight: p.id === answer,
                      disabled: !onCircle.some((o) => o.value === p.id),
                    })}
                  />
                )}
                {!advanceOnPick && (!popup || picked) && (
                  <span className={picked ? '' : 'muted'} style={{ textAlign: 'center' }}>
                    {picked ? <RichText text={picked.label} state={state} /> : 'Tap a player.'}
                  </span>
                )}
              </>
            )}
            {d.pick === 'character' ? (
              <CharacterGrid
                compact
                choices={d.options.map((o) => ({
                  character: getCharacter(o.value),
                  selected: o.value === answer,
                }))}
                onPick={(c) => onAnswer(d.id, c.id)}
              />
            ) : (
              asButtons.length > 0 && (
                <div className="list">
                  {asButtons.map((o) => (
                    <button
                      key={o.value}
                      className={`list-button${answer === o.value ? ' selected' : ''}`}
                      aria-pressed={answer === o.value}
                      onClick={() => onAnswer(d.id, o.value)}
                    >
                      <span>
                        <RichText text={o.label} state={state} />
                      </span>
                    </button>
                  ))}
                </div>
              )
            )}
          </section>
        );
      })}
    </>
  );
}
