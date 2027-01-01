import { SeatMarks } from '../../components/SeatMarks';
import { hasFamilyMark } from '../../components/grimoireSeat';
import { Person } from '../game/ConsequenceForm';
import { Drape } from '../../components/Drape';
import { useRedesign } from '../../redesign';
import { fixedNominator } from '../../../engine/day/nominations';
import { ZenomancerAction } from '../game/Zenomancer';
import {
  daySpeaker,
  knavesPair,
  speakerRecord,
  type Knave,
} from '../../../engine/characters/storyteller/knaves';
import { KnavesChoice } from '../game/Knaves';
import { useState } from 'react';
import { AngelNotes } from '../game/AngelNotes';
import { FiddlerButton } from '../game/FiddlerButton';
import { LibrarianAction, LibrarianNotes } from '../game/LibrarianNotes';
import { FibbinReminder } from '../game/FibbinReminder';
import { canUseFibbin, spendFibbin } from '../../../engine/characters/storyteller/fibbin';
import { newId } from '../../../app/ids';
import { getCharacter } from '../../../data/characters';
import { dayActors } from '../../../engine/day/actions';
import { deadVoteToken, deadVoteChange, workingVoudon } from '../../../engine/day/nominations';
import type { PlayerId } from '../../../engine/model/types';
import { characterOf, characterSummary, playerLabel } from '../../../engine/selectors/players';
import { abilityUsed, impairment, remindersOn } from '../../../engine/selectors/status';
import { CharacterToken } from '../../components/CharacterToken';
import { useGame } from '../../useGame';
import { holders } from './dayAbilities';
import { outcomeHint, preview, type ActionStart } from './dayActions';
import { RichText } from '../../components/RichText';

/** Shared by the private grimoire and a public, vote-only sheet. No character details here. */
export function DeadVoteControl({
  playerId,
  onClose,
  publicView = false,
}: {
  playerId: PlayerId;
  onClose: () => void;
  publicView?: boolean;
}) {
  const { state, dispatch } = useGame();
  const token = deadVoteToken(state, playerId);
  if (!token) return null;
  const change = deadVoteChange(state, playerId);
  const available = token === 'available';
  const reason = workingVoudon(state)
    ? 'The dead can vote without spending a token.'
    : token === 'counted'
      ? 'Counted in a nomination. Correct the hand there.'
      : token === 'given'
        ? publicView
          ? 'This token was given away.'
          : 'Given to the Beggar.'
        : null;
  return (
    <div className="vote-control">
      <div className="row">
        <span className={available ? 'vote-token available' : 'vote-token'} aria-hidden="true" />
        <strong className="grow">{available ? 'Dead vote available' : 'Dead vote used'}</strong>
        {change && (
          <button
            className="chip"
            onClick={() => {
              dispatch(change);
              onClose();
            }}
          >
            {change.spent ? 'Mark used' : 'Restore vote'}
          </button>
        )}
      </div>
      {reason && <span className="muted">{reason}</span>}
    </div>
  );
}

/**
 * A player tapped on the Day screen (shown in a pop-up): who they are, and what could happen to
 * them today, each with a hint of what it would do. Choosing one shows the full outcome to
 * confirm.
 */
export function DaySeatSheet({
  playerId,
  onAction,
  onClose,
  onGoal,
}: {
  playerId: PlayerId;
  onGoal: (id?: string) => void;
  onAction: (start: ActionStart) => void;
  onClose: () => void;
}) {
  const { state, dispatch } = useGame();
  const [reviving, setReviving] = useState(false);
  const [speaker, setSpeaker] = useState<Knave | null>(null);
  const [fibbin, setFibbin] = useState(false);
  const modern = useRedesign();
  const player = state.players[playerId];
  if (!player) return null;
  const def = characterOf(player);
  const believed = player.believedCharacterId ? getCharacter(player.believedCharacterId) : def;
  const actors = dayActors(state);
  const token = deadVoteToken(state, playerId);
  const amigo = state.reminders.find(
    (r) => r.sourcePlayerId === player.id && r.sourceCharacterId === 'gnome' && r.label === 'Amigo',
  )?.playerId;
  const why = impairment(state, player.id);
  const reminders = remindersOn(state, player.id);
  const call = state.doomsayerCalls.find((c) => c.callerId === player.id);

  // Nominating, voting and executing wait for nominations (madness can be executed any time).
  const open = state.nominationsOpen;
  const candidates: Array<{ label: string; start: ActionStart }> = [
    ...(open || actors.mad.some((p) => p.id === player.id)
      ? [{ label: 'Executed', start: { kind: 'execute' } as ActionStart }]
      : []),
    { label: 'Exiled', start: { kind: 'exile' } },
    ...actors.slayers.map((actor) => ({
      label: `Chosen by the Slayer (${playerLabel(state, actor.id)})`,
      start: { kind: 'slayer', actorId: actor.id } as const,
    })),
    ...actors.virgins
      .filter((actor) => open && !fixedNominator(state, actor.id))
      .map((actor) => ({
        label: `Nominated the Virgin (${playerLabel(state, actor.id)})`,
        start: { kind: 'virgin', actorId: actor.id } as const,
      })),
    ...(open && actors.gunslinger
      ? [
          {
            label: `Shot by the Gunslinger (${actors.gunslinger.name})`,
            start: { kind: 'gunslinger', actorId: actors.gunslinger.id } as ActionStart,
          },
        ]
      : []),
    ...(open && actors.cursed.some((p) => p.id === player.id)
      ? [{ label: 'Nominated (cursed by the Witch)', start: { kind: 'witch' } as ActionStart }]
      : []),
    ...(actors.klutz
      ? [
          {
            label: `Chosen by the Klutz (${actors.klutz.name})`,
            start: { kind: 'klutz', actorId: actors.klutz.id } as ActionStart,
          },
        ]
      : []),
    ...(actors.moonchild
      ? [
          {
            label: `Chosen by the Moonchild (${actors.moonchild.name})`,
            start: { kind: 'moonchild', actorId: actors.moonchild.id } as ActionStart,
          },
        ]
      : []),
    { label: 'Called the Doomsayer', start: { kind: 'doomsayer' } },
    { label: 'Died (another way)', start: { kind: 'death' } },
    { label: 'Left the game', start: { kind: 'leave' } },
  ];
  // Only what's possible for this player right now, each with what it would do.
  const actions = candidates.flatMap((c) => {
    const proposal = preview(state, c.start, player.id);
    return proposal.blocked
      ? []
      : [
          {
            ...c,
            hint:
              c.start.kind === 'doomsayer'
                ? 'Choose a living player on their team'
                : outcomeHint(state, proposal),
          },
        ];
  });
  const hasQuestion =
    holders(state, 'artist').some((p) => p.id === player.id) &&
    !abilityUsed(state, player.id, 'artist');
  const knaves = hasQuestion && knavesPair(state);
  const instruction = daySpeaker(state, player, speaker);
  const offerFibbin =
    hasQuestion && (!knaves || instruction?.rule === 'truth') && canUseFibbin(state, player);
  const questionAsked = (answer?: 'yes' | 'no' | 'unknown') => {
    dispatch(
      ...speakerRecord(player.id, speaker, instruction),
      ...(fibbin && offerFibbin ? spendFibbin(state, player, newId) : []),
      ...(answer ? [{ type: 'ArtistAnswered' as const, artistId: player.id, answer }] : []),
      {
        type: 'ReminderAdded',
        reminderId: newId(),
        playerId: player.id,
        label: 'No Ability',
        sourceCharacterId: 'artist',
        sourcePlayerId: null,
        expires: 'never',
      },
    );
    onClose();
  };

  return (
    <>
      {modern && (
        <div className="popup-person">
          <strong>
            <Person id={player.id} />
          </strong>
          <span>
            {!player.alive && <Drape />}
            {player.alive ? 'Alive' : 'Dead'}
          </span>
        </div>
      )}
      <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
        {believed && <CharacterToken character={believed} size={56} />}
        <div className="grow" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {!modern && <strong>{playerLabel(state, player.id)}</strong>}
          <span>{characterSummary(player)}</span>
          {believed && (
            <span className="muted" style={{ fontSize: '0.85rem' }}>
              {believed.ability}
            </span>
          )}
        </div>
        {!modern && (
          <button className="icon-button" onClick={onClose} aria-label="Close">
            ✕
          </button>
        )}
      </div>
      <AngelNotes playerId={player.id} />
      <LibrarianNotes playerId={player.id} onDone={onClose} />
      {modern && amigo && state.players[amigo] && (
        <p>
          Amigo · <Person id={amigo} />. Killing the nominator does not cancel the vote.
        </p>
      )}
      {call && <p className="notice info">Doomsayer call used on day {call.day}.</p>}
      {token ? (
        <DeadVoteControl playerId={playerId} onClose={onClose} />
      ) : (
        !player.alive && <p className="notice info">Left the game. No dead vote.</p>
      )}
      {why && player.alive && (
        <p className="notice warning">{why.replace("they're", 'They are')}.</p>
      )}
      {modern || hasFamilyMark(state, player.id) ? (
        <SeatMarks state={state} player={player} />
      ) : (
        reminders.length > 0 && (
          <p className="notice info">
            Reminders:{' '}
            {reminders
              .map((r) =>
                r.sourceCharacterId === 'gnome' &&
                r.label === 'Amigo' &&
                r.sourcePlayerId &&
                state.players[r.sourcePlayerId]
                  ? 'Amigo of ' + playerLabel(state, r.sourcePlayerId)
                  : r.sourceCharacterId === 'fibbin'
                    ? 'Fibbin used here'
                    : `${r.label} (${getCharacter(r.sourceCharacterId).name})`,
              )
              .join(', ')}
          </p>
        )
      )}

      {modern && open && actors.virgins.some((p) => p.id === player.id) && (
        <button onClick={() => onAction({ kind: 'virgin', actorId: player.id })}>
          Virgin nominated
        </button>
      )}
      {modern && actors.slayers.some((p) => p.id === player.id) && (
        <button onClick={() => onAction({ kind: 'slayer', actorId: player.id })}>
          Slayer shot
        </button>
      )}
      {(actions.length > 0 || hasQuestion) && <div className="section-title">What happened?</div>}
      <div className="list">
        <FiddlerButton demonId={player.id} />
        <ZenomancerAction playerId={player.id} open={onGoal} />
        <LibrarianAction playerId={player.id} onDone={onClose} />
        {knaves && (
          <KnavesChoice
            player={player.name}
            speaker={speaker}
            instruction={instruction}
            fibbin={fibbin && offerFibbin}
            onPick={(key) => {
              setSpeaker(key);
              setFibbin(false);
            }}
          />
        )}
        {offerFibbin && (
          <FibbinReminder
            selected={fibbin}
            onChange={setFibbin}
            hint="Give the wrong answer, then mark the Artist’s question below."
          />
        )}
        {hasQuestion && (instruction || (fibbin && offerFibbin)) && (
          <section className="card">
            <strong>What did you tell the Artist?</strong>
            <div className="muted">Tap an answer to record it and spend the question.</div>
            <div className="row">
              {(['yes', 'no', 'unknown'] as const).map((answer) => (
                <button key={answer} className="grow" onClick={() => questionAsked(answer)}>
                  {answer === 'unknown' ? 'I don’t know' : answer === 'yes' ? 'Yes' : 'No'}
                </button>
              ))}
            </div>
          </section>
        )}
        {hasQuestion && (
          <button
            className="list-button"
            disabled={!!knaves && !instruction}
            onClick={() => questionAsked()}
          >
            <span className="action-text">
              {instruction || (fibbin && offerFibbin)
                ? 'Record without an answer'
                : 'Asked their question (Artist)'}
              <span className="action-hint">
                {fibbin && offerFibbin
                  ? 'Record both the Artist and Fibbin as used'
                  : "It's used up"}
              </span>
            </span>
          </button>
        )}
        {actions.map((a) => (
          <button
            key={'actorId' in a.start ? a.start.kind + '-' + a.start.actorId : a.label}
            className="list-button"
            onClick={() => onAction({ ...a.start, playerId: player.id })}
          >
            <span className="action-text">
              <RichText text={a.label} state={state} />
              <span className="action-hint">
                <RichText text={a.hint} state={state} />
              </span>
            </span>
            <span aria-hidden="true">›</span>
          </button>
        ))}
      </div>

      {!player.alive &&
        (reviving ? (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span>
              Mark {player.name} as alive again? Only for fixing a mistake: Undo is usually better.
            </span>
            <div className="row">
              <button className="grow" onClick={() => setReviving(false)}>
                Keep dead
              </button>
              <button
                className="grow primary"
                onClick={() => {
                  dispatch({ type: 'PlayerRevived', playerId: player.id });
                  onClose();
                }}
              >
                Alive again
              </button>
            </div>
          </div>
        ) : (
          <button className="danger-text" onClick={() => setReviving(true)}>
            Mark alive again (fix a mistake)
          </button>
        ))}
    </>
  );
}
