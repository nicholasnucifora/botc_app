import { TimedNomination } from '../../components/NominationClock';
import { useRedesign } from '../../redesign';
import { useEffect, useState } from 'react';
import { timeUpAlert } from '../../../app/alerts';
import { countdown, extend, remaining, speechDay, useDayTimer } from '../../../app/dayTimer';
import { useSettings } from '../../../app/settings';
import { formatClock } from '../../../app/timing';

const MIN = 60_000;

/**
 * For the occasional nomination that needs to be kept fair: the accuser gets a set time to make
 * their case, then the nominee the same time to defend. Separate from the day timer. One still
 * running when the day ended doesn't carry over to the next day.
 */
export function SpeechTimerPanel({ gameId, dawnSeq }: { gameId: string; dawnSeq: number }) {
  const modern = useRedesign();
  const settings = useSettings((s) => s.timer);
  const day = speechDay(gameId, dawnSeq);
  const stored = useDayTimer((s) => s.speech);
  const speech = stored?.day === day ? stored : null;
  const setSpeech = useDayTimer((s) => s.setSpeech);
  const [now, setNow] = useState(() => Date.now());
  const length = settings.speechMinutes * MIN;

  useEffect(() => {
    if (!speech) return;
    const tick = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(tick);
  }, [speech]);

  useEffect(() => {
    if (speech && !speech.alarmed && remaining(speech, now) <= 0) {
      timeUpAlert(settings);
      setSpeech({ ...speech, alarmed: true });
    }
  }, [speech, now, settings, setSpeech]);

  function start(stage: 'accusation' | 'defence') {
    const at = Date.now();
    setNow(at);
    setSpeech({ stage, day, ...countdown(length, at) });
  }

  if (modern)
    return (
      <TimedNomination
        stage={!speech ? '' : speech.stage === 'accusation' ? 'Accusation' : 'Defence'}
        left={speech ? remaining(speech, now) : length}
        close={() => setSpeech(null)}
        extend={() => {
          if (speech) {
            const at = Date.now();
            setNow(at);
            setSpeech(extend(speech, MIN / 2, at));
          }
        }}
        advance={() =>
          !speech
            ? start('accusation')
            : speech.stage === 'accusation'
              ? start('defence')
              : setSpeech(null)
        }
      />
    );

  if (!speech) {
    return (
      <button
        className="chip"
        style={{ alignSelf: 'flex-start' }}
        onClick={() => start('accusation')}
      >
        Timed nomination ({settings.speechMinutes} min each side)
      </button>
    );
  }

  const left = remaining(speech, now);
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="row">
        <span className="grow muted">
          {speech.stage === 'accusation' ? 'Accusation' : 'Defence'}
        </span>
        <button className="chip" onClick={() => setSpeech(null)}>
          Close
        </button>
      </div>
      <div
        className="timer-clock"
        style={{ fontSize: '2.4rem', color: left <= 0 ? 'var(--evil)' : undefined }}
      >
        {formatClock(left)}
      </div>
      <div className="row">
        <button className="grow" onClick={() => setSpeech(extend(speech, MIN, Date.now()))}>
          +1 min
        </button>
        {speech.stage === 'accusation' ? (
          <button className="grow primary" onClick={() => start('defence')}>
            Defence
          </button>
        ) : (
          <button className="grow primary" onClick={() => setSpeech(null)}>
            Done
          </button>
        )}
      </div>
    </div>
  );
}
