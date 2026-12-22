import { useState } from 'react';
import { currentHostId } from '../../../app/hostSession';
import { canHaveGoal, zenomancerInPlay } from '../../../engine/characters/storyteller/zenomancer';
import { useGame } from '../../useGame';
import { PlayerMode } from '../night/PlayerMode';
import { ZenomancerCard, ZenomancerEditor, type ZenomancerMessage } from './Zenomancer';

/** Separate from the ordinary night runner so a note never advances a character's turn. */
export function useZenomancer() {
  const { state } = useGame();
  const enabled = zenomancerInPlay(state);
  const [editor, setEditor] = useState<{ id?: string } | null>(null);
  const key = JSON.stringify(['botc.zenomancer', currentHostId(), state.id, state.phase]);
  // Never put the note, recipient or a second copy of the game into session storage.
  const [message, setMessage] = useState<ZenomancerMessage | 'locked' | null>(() => {
    try {
      return enabled && sessionStorage.getItem(key) ? 'locked' : null;
    } catch {
      return null;
    }
  });
  const close = () => setEditor(null);
  const handoff = (next: ZenomancerMessage | null) => {
    try {
      if (next) sessionStorage.setItem(key, '1');
      else sessionStorage.removeItem(key);
    } catch {
      /* The current handoff still works offline without session storage. */
    }
    close();
    setMessage(next);
  };
  const unlock = () => handoff(null);
  const card =
    message === 'locked' ? (
      <PlayerMode message="Hand back to the Storyteller" onStorytellerUnlock={unlock} />
    ) : message ? (
      <ZenomancerCard player={state.players[message.playerId]!} message={message} onDone={unlock} />
    ) : null;
  return {
    enabled,
    card,
    close,
    open: (id?: string) => setEditor(id ? { id } : {}),
    sheet:
      enabled && editor && (!editor.id || canHaveGoal(state, editor.id)) ? (
        <ZenomancerEditor
          playerId={editor.id}
          pick={(id) => setEditor({ id })}
          close={close}
          show={handoff}
        />
      ) : null,
  };
}
