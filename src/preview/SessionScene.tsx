import wick from './wick.webp';

// Both Vigil prints share the same crop. The next session starts with the candle out.
export function SessionScene({ next }: { next: boolean }) {
  return (
    <div className="scene-window" aria-hidden="true">
      <svg className="session-scene" viewBox="0 1 1024 382">
        <image href={wick} y={next ? -1152 : -768} width="1024" height="1536" />
      </svg>
    </div>
  );
}
