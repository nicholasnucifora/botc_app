import type { ReactNode } from 'react';
import { Icon } from './LineIcon';
export function GameHeader({
  tools,
  backLabel,
  title,
  script = 'Trouble Brewing',
  back,
  info,
  undo,
}: {
  backLabel?: string | undefined;
  tools?: ReactNode;
  title: string;
  script?: ReactNode;
  back: () => void;
  info?: () => void;
  undo?: (() => void) | undefined;
}) {
  return (
    <div className="row game-header">
      <Heading backLabel={backLabel} title={title} sub={script} back={back} />
      <div>
        {tools}
        {info && (
          <button
            aria-label={tools ? 'Storyteller’s guide' : 'Info · Storyteller’s guide'}
            onClick={info}
          >
            <Icon name="info" size={21} />
          </button>
        )}
        {info && (
          <button disabled={!undo} onClick={undo}>
            <Icon name="undo" size={17} />
            Undo
          </button>
        )}
      </div>
    </div>
  );
}

export function Heading({
  title,
  sub,
  back,
  backLabel,
}: {
  backLabel?: string | undefined;
  title: string;
  sub: ReactNode;
  back: () => void;
}) {
  return (
    <div className="heading">
      <button className="back" aria-label={backLabel ?? 'Back to Home'} onClick={back}>
        <Icon name={backLabel ? 'back' : 'home'} size={21} />
      </button>
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
    </div>
  );
}
