import { useState } from 'react';
import { currentHost, enterHost } from '../../../app/hosts';
import { useMovedTo } from '../../../app/otherHost';
import { Sheet } from '../../components/Sheet';

/** Over the previous games, once one's been moved from them: where it is now, and going there. */
export function MovedSheet() {
  const to = useMovedTo((s) => s.host);
  const [from] = useState(() => currentHost()?.name ?? 'this device');
  if (!to) return null;
  const stay = () => useMovedTo.setState({ host: null });
  return (
    <Sheet label={`Moved to ${to.name}`} onClose={stay}>
      <h2>
        <span className="good-text" aria-hidden="true">
          ✓
        </span>{' '}
        Moved to {to.name}
      </h2>
      <p style={{ margin: 0 }}>
        It's in the previous games and stats there now, and gone from {from}.
      </p>
      <button onClick={() => void enterHost(to, to.key)}>Go to {to.name}</button>
      <button onClick={stay}>Stay here</button>
    </Sheet>
  );
}
