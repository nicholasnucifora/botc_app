import { useFriends } from '../../app/friends';
import { viewingOnly } from '../../app/hostSession';
import { usePlayerHighlight } from '../../app/playerHighlight';

export function useHighlightedPlayer() {
  const id = usePlayerHighlight((s) => s.id);
  const friends = useFriends((s) => s.friends);
  return viewingOnly() ? friends?.find((f) => f.id === id) : undefined;
}
