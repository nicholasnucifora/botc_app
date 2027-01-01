import { Icon } from '../../components/LineIcon';
import { useRedesign } from '../../redesign';
import { presentPair } from '../../../engine/characters/storyteller/revolutionary';
import { RevolutionaryWakeChoice } from '../game/Revolutionary';
import { pendingGnome } from '../../../engine/day/gnome';
import { openingAnnouncements } from '../../../engine/setup/announcements';
import { CharacterToken } from '../../components/CharacterToken';
import { NoteParts } from '../../components/NoteParts';
import { useGame } from '../../useGame';
import { GnomeAnnouncement } from '../game/GnomeAnnouncement';

/** Both routes to night one end here, after the Storyteller has the phone back. */
export function StartNightOne({
  onStart,
  blocked = false,
}: {
  onStart: () => void;
  blocked?: boolean;
}) {
  const modern = useRedesign();
  const { state, script, dispatch } = useGame();
  const actor = !blocked && pendingGnome(state);
  if (actor) return <GnomeAnnouncement key={actor.id} actor={actor} />;
  const needsWakeChoice =
    !blocked && !!presentPair(state) && state.revolutionaryWakeTogether === null;
  const announcements = blocked ? [] : openingAnnouncements(state, script);
  return (
    <>
      {!blocked && <RevolutionaryWakeChoice />}
      {announcements.length > 0 && (
        <section className="card opening-announcements" aria-label="Read aloud before night 1">
          <h2 className="section-title">Read aloud before night 1</h2>
          {announcements.map(({ character, words, prompt, rules }) => (
            <div className="opening-announcement" key={character.id}>
              <div className="row">
                <CharacterToken character={character} size={32} tight />
                <strong className="grow">{character.name}</strong>
                <small className="muted">{character.team === 'loric' ? 'Loric' : 'Fabled'}</small>
              </div>
              <div>
                <NoteParts state={state} parts={words} roleIcons={false} />
              </div>
              {rules?.map((rule) => (
                <div key={rule} className={character.id === 'bootlegger' ? 'bl-rule' : undefined}>
                  {rule}
                </div>
              ))}
              {character.id === 'hindu' && (
                <details>
                  <summary>Optional rule for an early Demon death</summary>
                  <p>
                    Choose before play and read the rule above to everyone. If a Minion takes over,
                    you’ll choose which living Minion becomes the new Demon.
                  </p>
                  <div className="segmented">
                    <button
                      aria-pressed={!state.hinduSuccession}
                      onClick={() => dispatch({ type: 'HinduSuccessionSet', enabled: false })}
                    >
                      Good wins
                    </button>
                    <button
                      aria-pressed={state.hinduSuccession}
                      onClick={() => dispatch({ type: 'HinduSuccessionSet', enabled: true })}
                    >
                      Minion takes over
                    </button>
                  </div>
                </details>
              )}
              {prompt && (
                <small className="muted">
                  <em>{prompt}</em>
                </small>
              )}
            </div>
          ))}
        </section>
      )}
      <button
        className="primary"
        onClick={onStart}
        disabled={blocked || needsWakeChoice}
        style={{ opacity: blocked || needsWakeChoice ? 0.5 : 1, minHeight: 56 }}
      >
        {modern && !blocked && !needsWakeChoice && <Icon name="night" />}
        {blocked
          ? 'Fix the red items to start'
          : needsWakeChoice
            ? 'Choose how the pair wakes'
            : 'Start night 1'}
      </button>
    </>
  );
}
