import { useState } from 'react';
import { newId } from '../../../app/ids';
import { amigoChoices, announceAmigo, pendingGnome } from '../../../engine/day/gnome';
import { note, who } from '../../../engine/day/note';
import type { PlayerState } from '../../../engine/model/state';
import { alignmentOf } from '../../../engine/selectors/players';
import { GrimoireView } from '../../components/GrimoireView';
import { NoteParts } from '../../components/NoteParts';
import { Sheet } from '../../components/Sheet';
import { useGame } from '../../useGame';
import { fiascoAtStart } from '../../../engine/characters/storyteller/deusExFiasco';

/** Both ways into night one ask for the announcement after everyone has a character. */
export function StartNightOne({
  onStart,
  blocked = false,
}: {
  onStart: () => void;
  blocked?: boolean;
}) {
  const { state } = useGame();
  const actor = !blocked && pendingGnome(state);
  if (actor) return <GnomeAnnouncement key={actor.id} actor={actor} />;
  return (
    <>
      {!blocked && fiascoAtStart(state) && (
        <div className="notice info">
          <strong>Before everyone closes their eyes</strong>
          <div>
            Tell the group “Deus ex Fiasco is in play. At least once, I’ll make a mistake, fix it
            and let you know.”
          </div>
        </div>
      )}
      <button
        className="primary"
        onClick={onStart}
        disabled={blocked}
        style={{ opacity: blocked ? 0.5 : 1, minHeight: 56 }}
      >
        {blocked ? 'Fix the red items to start' : 'Start night 1'}
      </button>
    </>
  );
}

/** Private grimoire. Read just the quoted sentence aloud, then record the pair. */
export function GnomeAnnouncement({ actor }: { actor: PlayerState }) {
  const { state, dispatch } = useGame();
  const [open, setOpen] = useState(state.phase.kind === 'day');
  const [selected, setSelected] = useState<string | null>(null);
  const choices = amigoChoices(state, actor);
  const picked = choices.find((p) => p.id === selected);
  const side = alignmentOf(actor);
  const close = () => {
    setSelected(null);
    setOpen(false);
  };
  return (
    <>
      <button className="primary" onClick={() => setOpen(true)}>
        Choose and announce the Gnome’s amigo
      </button>
      {open && (
        <Sheet label="Gnome’s amigo" tall onClose={close}>
          <div className="row">
            <h2 className="grow" style={{ margin: 0 }}>
              Gnome’s amigo
            </h2>
            <button onClick={close}>Back</button>
          </div>
          <div>
            <NoteParts
              state={state}
              parts={note`Choose another ${side ?? ''} player for ${who(actor)} (Gnome).`}
            />{' '}
            Keep their team secret.
          </div>
          <GrimoireView
            state={state}
            bluffs="none"
            seat={(p) => ({
              disabled: !choices.some((c) => c.id === p.id),
              highlight: p.id === picked?.id,
            })}
            onPlayerTap={setSelected}
          />
          {choices.length === 0 && (
            <p className="notice warning">
              Nobody else can register as {side}. Check the Gnome’s alignment.
            </p>
          )}
          {picked && (
            <>
              {alignmentOf(picked) !== side && (
                <div className="notice warning">
                  <NoteParts
                    state={state}
                    parts={note`This counts ${who(picked)} as ${side ?? ''} for the Gnome.`}
                  />
                </div>
              )}
              <div className="notice info">
                <strong>Tell everyone</strong>
                <div style={{ marginTop: 6, lineHeight: 1.6 }}>
                  <NoteParts
                    state={state}
                    roleIcons={false}
                    parts={note`“${who(picked)} is ${who(actor)}’s amigo. They’re on the same team.”`}
                  />
                </div>
              </div>
              <button
                className="primary"
                onClick={() => dispatch(...announceAmigo(state, actor, picked.id, newId()))}
              >
                I’ve told everyone · Mark Amigo
              </button>
            </>
          )}
        </Sheet>
      )}
    </>
  );
}
