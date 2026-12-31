import { useLayoutEffect, useRef } from 'react';
import { usePlayerPhotos } from '../../../app/friends';
import { getCharacter } from '../../../data/characters';
import type { GameState } from '../../../engine/model/state';
import { type NightStep, stepTitle } from '../../../engine/night/plan';
import { Avatar } from '../../components/Avatar';
import { Icon } from '../../components/LineIcon';
import { Drape } from '../../components/Drape';
import { Art } from '../../components/GuideControls';
import { appearsAlive, alignmentOf } from '../../../engine/selectors/players';
import type { StepEnv } from './stepEnv';

// This strip is a read-only view of the actual plan. Scrolling never changes the current turn.
export function NightOrder({
  plan,
  state,
  night,
  index,
}: {
  plan: NightStep[];
  state: GameState;
  night: number;
  index: number;
}) {
  const track = useRef<HTMLDivElement>(null);
  const photos = usePlayerPhotos(Object.values(state.players));
  const steps = state.completedSteps.filter((s) => s.night === night);
  const active = plan[index]?.id;
  useLayoutEffect(() => {
    const el = track.current;
    const now = el?.querySelector<HTMLElement>('[aria-current]');
    if (!el || !now) return;
    const center = () => {
      el.scrollLeft = now.offsetLeft - (el.clientWidth - now.offsetWidth) / 2;
    };
    center();
    const resize = new ResizeObserver(center);
    resize.observe(el);
    return () => resize.disconnect();
  }, [active, index]);
  const slide = (sign: number) =>
    track.current?.scrollBy({ left: sign * track.current.clientWidth * 0.75, behavior: 'smooth' });
  return (
    <div className="night-order" aria-label="Night order">
      <div className="order-rule" aria-hidden="true">
        {plan.map((s, i) => (
          <i
            key={s.id}
            data-state={
              i === index ? 'current' : steps.some((d) => d.stepId === s.id) ? 'done' : 'later'
            }
          />
        ))}
      </div>
      <button aria-label="Scroll to earlier steps" onClick={() => slide(-1)}>
        <Icon name="back" size={15} />
      </button>
      <div className="order-strip" ref={track}>
        {plan.map((s, i) => {
          const done = steps.find((d) => d.stepId === s.id);
          const p = s.actorIds.length === 1 ? state.players[s.actorIds[0]!] : null;
          const label = p?.name ?? stepTitle(s);
          const skipped =
            done &&
            s.kind === 'character' &&
            done.wokePlayerId === null &&
            done.result.kind === 'done';
          return (
            <div
              key={s.id}
              aria-current={i === index ? 'step' : undefined}
              data-done={!!done}
              aria-label={label + (done ? (skipped ? ' · skipped' : ' · complete') : '')}
            >
              <div className="order-face">
                {p ? (
                  <>
                    <Avatar
                      name={p.name}
                      {...(photos[p.id] && { photo: photos[p.id] })}
                      size={42}
                    />
                    {!appearsAlive(p) && <Drape />}
                  </>
                ) : s.characterId ? (
                  <Art id={s.characterId} />
                ) : (
                  <span>
                    {s.kind === 'dusk' ? '☾' : s.kind === 'dawn' ? '☀' : s.actorIds.length || '•'}
                  </span>
                )}
                {done && <b data-skipped={!!skipped}>{skipped ? '–' : '✓'}</b>}
              </div>
              <span>{label}</span>
            </div>
          );
        })}
      </div>
      <button aria-label="Scroll to later steps" onClick={() => slide(1)}>
        <Icon name="next" size={15} />
      </button>
    </div>
  );
}

export function WakeTitle({ env: { state, step, ctx, behaviour, runner } }: { env: StepEnv }) {
  const p = state.players[step.actorIds[0]!]!;
  const photos = usePlayerPhotos(Object.values(state.players));
  const role = getCharacter(step.characterId!);
  const neighbours =
    ctx && role.id === 'empath' && behaviour?.kind === 'number'
      ? (behaviour.highlights?.(ctx) ?? [])
      : [];
  return (
    <>
      <div className="current-wake">
        <Avatar name={p.name} {...(photos[p.id] && { photo: photos[p.id] })} size={54} />
        <div>
          <h1>
            {runner.stage === 'brief' ? 'Wake ' : ''}
            {p.name}
          </h1>
          <div>
            <Art id={role.id} />
            {stepTitle(step)}
          </div>
        </div>
      </div>
      <p className="wake-ability">{role.ability}</p>
      {neighbours.length > 0 && (
        <div className="wake-neighbours" role="group" aria-label="Alive neighbours">
          {neighbours.map(({ playerId: id }) => {
            const n = state.players[id]!;
            return (
              <div key={id}>
                <Avatar name={n.name} {...(photos[id] && { photo: photos[id] })} size={30} />
                <div>
                  <strong>{n.name}</strong>
                  {n.characterId && (
                    <small className={alignmentOf(n) ?? undefined}>
                      <Art id={n.characterId} />
                      {getCharacter(n.characterId).name}
                    </small>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
