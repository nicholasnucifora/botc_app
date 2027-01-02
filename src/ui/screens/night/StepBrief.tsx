import { nightPicker } from '../../../engine/night/choice';
import { useRedesign } from '../../redesign';
import { ZenomancerGoals } from '../game/Zenomancer';
import { hiddenIdentities } from '../../../engine/selectors/storyteller';
import { playerLabel } from '../../../engine/selectors/players';
import { oneOfTwoRegistrationProblem } from '../../../engine/characters/storyteller/revolutionary';
import { NightRevolutionary } from '../game/Revolutionary';
import { useState } from 'react';
import { getCharacter } from '../../../data/characters';
import { evilInfoCard, officialReminder } from '../../../engine/night/brief';
import type { Notice } from '../../../engine/night/behaviour';
import { allAnswered, type Decision } from '../../../engine/resolution/decisions';
import { StartingInfoEditor } from '../setup/StartingInfoEditor';
import { PrepBluffs } from '../setup/Bluffs';
import { NoAttack } from './NoAttack';
import { useSetup } from '../setup/useSetup';
import { useGame } from '../../useGame';
import { DecisionList } from '../../components/DecisionList';
import { Sheet } from '../../components/Sheet';
import { NoteParts } from '../../components/NoteParts';
import { AnswerPicker } from './AnswerPicker';
import {
  completeShownStep,
  decideOutcome,
  familyClue,
  gainOutcome,
  sharedTwins,
  type StepEnv,
} from './stepEnv';
import { TwinPair } from './TwinPair';
import { MissingStormChoice } from '../game/StormCatcher';
import { StormCard, EvilInfoView, PeopleView, TokensView } from './PlayerCards';
import { FakeDemonInfo } from './FakeDemonInfo';
import { FiascoReminder } from './FiascoReminder';
import { NightFibbin } from '../game/FibbinReminder';
import { DuchessBrief } from '../game/Duchess';
import { Ferryman } from '../game/Ferryman';
import { ferrymanOffer } from '../../../engine/day/nominations';
import { hasBlockingIssues } from '../../../engine/setup/validate';
import { BriefGrimoire } from './BriefGrimoire';
import { infoKeyFor, oneOfTwoComplete } from '../../../engine/characters/tb/oneOfTwo';
import { CharacterGrid } from '../../components/CharacterGrid';
import { CharacterAnswerPicker } from './CharacterAnswerPicker';
import { TravellerCount } from '../game/TravellerCount';
import { WinCard } from '../game/WinCard';
import { GnomeAnnouncement } from '../game/GnomeAnnouncement';
import { amigoChoices, pendingGnome } from '../../../engine/day/gnome';
import { RichText } from '../../components/RichText';
import { AngelProtection } from '../game/AngelProtection';
import { angelAtDawn, angelDawnEvents } from '../../../engine/selectors/angel';

/**
 * The Storyteller's view before waking anyone: reminders about the current situation first,
 * then whatever needs deciding, then the action that hands the phone over.
 */
export function StepBrief({
  env,
  notices,
  onGoal,
}: {
  env: StepEnv;
  notices: Notice[];
  onGoal: (id?: string) => void;
}) {
  const modern = useRedesign();
  const { dispatch } = useGame();
  const { step, behaviour, ctx, night, runner } = env;
  const { issues } = useSetup(
    ctx?.fibbin || ctx?.knavesLie ? ctx.actor.id : undefined,
    ctx?.revolutionary ? ctx.state : undefined,
  );
  const announceAngelRemoval = step.kind === 'dawn' && angelAtDawn(env.state) === 'announce';
  // The redesigned Empath header renders the same living neighbours as portraits.
  // Always retain warnings, including registration choices and impairment.
  const shownNotices =
    modern &&
    step.kind === 'character' &&
    step.characterId === 'empath' &&
    ctx &&
    behaviour?.kind === 'number' &&
    behaviour.highlights?.(ctx).length
      ? notices.filter(
          (n) =>
            !(n.tone === 'info' && n.text.startsWith('Alive neighbours: ')) &&
            !(n.tone === 'ok' && n.text.endsWith(' is sober and healthy.')),
        )
      : notices;
  const together = modern && sharedTwins(env);
  const actorName = ctx?.actor.name;
  const firstActor = env.state.players[step.actorIds[0] ?? '']?.name;
  if (step.kind === 'storyteller' && step.characterId === 'stormcatcher' && !env.state.stormCatcher)
    return <MissingStormChoice />;
  if (step.kind === 'storyteller' && step.characterId === 'duchess')
    return <DuchessBrief env={env} />;
  if (step.kind === 'character' && step.asleep && ctx) return <NoAttack env={env} />;
  if (
    step.kind === 'demoninfo' &&
    issues.some((i) => i.topic === 'bluffs' && i.severity === 'error')
  ) {
    return (
      <>
        <p className="notice warning">Before waking the Demon, choose three different bluffs.</p>
        <PrepBluffs />
      </>
    );
  }

  const returns =
    behaviour?.kind === 'choose' && ctx
      ? nightPicker(ctx, behaviour, runner.toldAbout).returns
      : [];
  let body = null;
  /** The brief's own grimoire, when the Storyteller picks players on it (the Sage). */
  let picking: {
    selected: string[];
    onTap: (id: string) => void;
    canPick?: (id: string) => boolean;
  } | null = null;
  let primary: { label: string; onClick: () => void; enabled?: boolean } | null = null;

  switch (step.kind) {
    case 'dusk':
      body = <ZenomancerGoals dusk open={onGoal} />;
      primary = { label: 'Eyes are closed: begin', onClick: () => env.complete({ kind: 'done' }) };
      break;
    case 'dawn': {
      // A Traveller can have become the Gnome overnight. Announce once everyone wakes.
      const actor = pendingGnome(env.state);
      body = (
        <>
          <WinCard />
          {actor && <GnomeAnnouncement key={actor.id} actor={actor} />}
        </>
      );
      if (actor && amigoChoices(env.state, actor).length) break;
      const ferryman = ferrymanOffer(env.state);
      if (ferryman?.prompt) break;
      primary = {
        label:
          announceAngelRemoval || ferryman?.returned
            ? 'Announced · Start the day'
            : `End night ${night}`,
        onClick: () => dispatch(...angelDawnEvents(env.state, night)),
      };
      break;
    }
    case 'storyteller':
      if (step.characterId === 'toymaker') {
        primary = { label: 'Continue', onClick: () => env.complete({ kind: 'done' }) };
        break;
      }
      if (step.characterId === 'angel') {
        primary = {
          label: 'Announced',
          enabled: env.state.angelProtected.length > 0,
          onClick: () => env.complete({ kind: 'done' }),
        };
        break;
      }
      body = <OfficialReminder text={officialReminder(step, night)} />;
      primary = { label: 'Done', onClick: () => env.complete({ kind: 'done' }) };
      break;
    case 'youare':
      primary = {
        label: `Show ${firstActor} who they are now`,
        onClick: () => env.set({ stage: 'player' }),
      };
      break;
    case 'told':
      if (step.storm)
        body = (
          <div className="card" style={{ textAlign: 'center' }}>
            <div className="section-title">They will see</div>
            <StormCard state={env.state} card={step.storm} />
          </div>
        );
      primary = { label: `Show ${firstActor}`, onClick: () => env.set({ stage: 'player' }) };
      break;
    case 'travellerinfo':
      primary = { label: 'Show who the Demon is', onClick: () => env.set({ stage: 'player' }) };
      break;
    case 'minioninfo':
    case 'demoninfo':
      body = (
        <div className="card" style={{ textAlign: 'center' }}>
          <div className="section-title">They will see</div>
          <EvilInfoView card={evilInfoCard(env.state, step)} />
        </div>
      );
      primary = {
        label:
          step.kind === 'minioninfo' ? 'Show the Minions' : 'Show team and bluffs to the Demon',
        onClick: () => env.set({ stage: 'player' }),
      };
      break;
    case 'character':
      if (!behaviour || !ctx) {
        body = <OfficialReminder text={officialReminder(step, night)} />;
        primary = { label: 'Done', onClick: () => env.complete({ kind: 'done' }) };
      } else if (behaviour.kind === 'choose') {
        if (returns.length) {
          body = (
            <section className="notice warning">
              <p>
                {actorName} needs another living choice. Privately point out one player who came
                back tonight, then tap their name.
              </p>
              <div className="chip-row">
                {returns.map((id) => (
                  <button
                    className="primary"
                    key={id}
                    onClick={() => env.set({ toldAbout: [...runner.toldAbout, id] })}
                  >
                    I pointed out {env.state.players[id]!.name}
                  </button>
                ))}
              </div>
            </section>
          );
          break;
        }
        body = <OfficialReminder key={step.id} text={officialReminder(step, night)} folded />;
        primary = {
          label: `Hand the phone to ${actorName}`,
          onClick: () =>
            env.set({
              stage: 'player',
              view: 'prompt',
              choices: [],
              decisions: {},
              picked: null,
              declined: false,
              answer: null,
            }),
        };
      } else if (behaviour.kind === 'number') {
        const answer = behaviour.answer(ctx);
        const value = (runner.answer as number | null) ?? answer.truth;
        const max = behaviour.max(ctx);
        const min = behaviour.min ?? 0;
        body = (
          <AnswerPicker
            registered={!!ctx.revolutionary}
            answer={answer}
            values={Array.from({ length: max - min + 1 }, (_, i) => i + min)}
            value={value}
            onChange={(v) => env.set({ answer: v })}
            format={String}
          />
        );
        primary = {
          label:
            modern && value !== null
              ? `Show ${actorName} ${value}`
              : `Show ${actorName} the number`,
          enabled: value !== null,
          onClick: () => env.set({ stage: 'player', answer: value }),
        };
      } else if (behaviour.kind === 'yesno') {
        const answer = behaviour.answer(ctx);
        const value = typeof runner.answer === 'boolean' ? runner.answer : answer.truth;
        body = (
          <AnswerPicker
            registered={!!ctx.revolutionary}
            answer={answer}
            values={[true, false]}
            value={value}
            onChange={(v) => env.set({ answer: v })}
            format={(v) => (v ? 'Yes' : 'No')}
          />
        );
        primary = {
          label: `Show ${actorName} the answer`,
          enabled: value !== null,
          onClick: () => env.set({ stage: 'player', answer: value }),
        };
      } else if (behaviour.kind === 'players') {
        const answer = behaviour.answer(ctx);
        const selected = Array.isArray(runner.answer) ? runner.answer : [];
        const avoid = answer.avoid ?? [];
        const canPick = (id: string) =>
          (!(ctx.fibbin || ctx.knavesLie) || !avoid.includes(id)) &&
          (behaviour.canPick?.(ctx, id) ?? true);
        const family = familyClue(env);
        picking = {
          selected,
          canPick,
          onTap: (id) =>
            canPick(id) &&
            env.set({
              answer: selected.includes(id)
                ? selected.filter((s) => s !== id)
                : [...selected, id].slice(-behaviour.count),
              subjectId: undefined,
              picked: null,
              revolutionary: null,
            }),
        };
        const name = (id: string) => playerLabel(env.state, id);
        body = (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {behaviour.showCharacters ? (
              family && (
                <p className="notice info">
                  Real grandchild · <strong>{name(family.real.id)}</strong>
                </p>
              )
            ) : (
              <p className="notice info">
                Tap {behaviour.count} player{behaviour.count === 1 ? '' : 's'} on the grimoire to
                show them.
              </p>
            )}
            {family?.choosePerson && (
              <section className="card">
                <strong>Player to show</strong>
                <p>You may show someone else. The real grandchild stays the same.</p>
                <div className="chip-row">
                  {env.state.seating.map((id) => (
                    <button
                      key={id}
                      type="button"
                      className={`chip${family.subject?.id === id ? ' selected' : ''}`}
                      aria-pressed={family.subject?.id === id}
                      onClick={() => env.set({ subjectId: id, picked: null })}
                    >
                      {name(id)}
                    </button>
                  ))}
                </div>
              </section>
            )}
            {family?.answer && (
              <CharacterAnswerPicker
                state={env.state}
                answer={family.answer}
                value={runner.picked}
                onChange={(picked) => env.set({ picked })}
              />
            )}
            {family?.result?.shownCharacterId && (
              <p className="notice info">
                Show {name(family.result.playerIds[0]!)} as the{' '}
                {getCharacter(family.result.shownCharacterId).name}
              </p>
            )}
            {answer.truth !== null && (
              <p className="notice ok">
                Include {name(answer.truth)}
                {answer.options.map((o) => (
                  <span key={o.value}>
                    {' '}
                    or {name(o.value)} {o.reason}
                  </span>
                ))}
                .
              </p>
            )}
            {answer.truth === null && answer.note && (
              <p className="notice warning">{answer.note}</p>
            )}
            {answer.reference && avoid.length > 0 && (
              <p className="notice reference">
                Don't include {name(answer.reference)}: neither player may be the true answer.
              </p>
            )}
            {answer.truth !== null &&
              selected.length === behaviour.count &&
              !selected.includes(answer.truth) &&
              !answer.options.some((o) => selected.includes(o.value)) && (
                <p className="notice warning">
                  This pair has no true answer for a sober, healthy player.
                </p>
              )}
            {selected.some((id) => avoid.includes(id)) && (
              <p className="notice warning">
                {name(selected.find((id) => avoid.includes(id))!)} is the true answer: it must be
                false.
              </p>
            )}
          </div>
        );
        primary = {
          label: `Show ${actorName} the player${behaviour.count === 1 ? '' : 's'}`,
          enabled:
            selected.length === behaviour.count && (!behaviour.showCharacters || !!family?.result),
          onClick: () => env.set({ stage: 'player' }),
        };
      } else if (behaviour.kind === 'decide') {
        const decisions = behaviour.decisions(ctx, runner.decisions);
        const outcome = decideOutcome(env);
        const answered = allAnswered(decisions, runner.decisions);
        body = (
          <>
            {behaviour.sequential ? (
              <DecisionSteps env={env} decisions={decisions} />
            ) : (
              <DecisionList
                state={env.state}
                decisions={decisions}
                answers={runner.decisions}
                onAnswer={(id, value) =>
                  env.set({ decisions: { ...runner.decisions, [id]: value } })
                }
              />
            )}
            {answered && outcome?.outcome.summary && (
              <p className="notice info">
                <RichText text={outcome.outcome.summary} />
              </p>
            )}
            {outcome?.win && (
              <p className="notice warning">
                The game ends and {outcome.win.winner} wins.{' '}
                <RichText text={outcome.win.reason} state={env.state} />
              </p>
            )}
          </>
        );
        primary = {
          label: outcome?.win
            ? `Confirm: ${outcome.win.winner} wins`
            : behaviour.sequential && decisions.length
              ? 'Confirm character change'
              : 'Confirm: next step',
          enabled: outcome !== null,
          onClick: () =>
            outcome &&
            env.complete(
              outcome.result,
              outcome.outcome.events,
              outcome.win ? [{ type: 'GameEnded', ...outcome.win }] : [],
            ),
        };
      } else if (behaviour.kind === 'gain') {
        const picked = runner.picked;
        const decisions = picked ? behaviour.questions(ctx, picked, runner.decisions) : [];
        const gained = gainOutcome(env);
        body = (
          <>
            <section className="card">
              <div className="section-title">Which ability do they gain?</div>
              <CharacterGrid
                choices={behaviour.choices(ctx).map((c) => ({
                  character: getCharacter(c.characterId),
                  selected: c.characterId === picked,
                  ...(c.note && { note: c.note }),
                  ...(c.disabled && { disabled: true }),
                }))}
                onPick={(c) => env.set({ picked: c.id, decisions: {} })}
              />
            </section>
            {decisions.length > 0 && (
              <DecisionList
                state={env.state}
                decisions={decisions}
                answers={runner.decisions}
                onAnswer={(id, value) =>
                  env.set({ decisions: { ...runner.decisions, [id]: value } })
                }
              />
            )}
            {gained?.outcome.summary && (
              <p className="notice info">
                <RichText text={gained.outcome.summary} />
              </p>
            )}
          </>
        );
        primary = hiddenIdentities(env.state)
          ? {
              label: 'Assign ability privately',
              enabled: gained !== null,
              onClick: () => completeShownStep(env),
            }
          : {
              label: `Show ${actorName} their ability`,
              enabled: gained !== null,
              onClick: () => env.set({ stage: 'player' }),
            };
      } else if (behaviour.kind === 'fakeDemonInfo') {
        const count = behaviour.minions(ctx);
        const picked = Array.isArray(runner.answer) ? runner.answer : [];
        const minions = picked.filter((id) => env.state.players[id]);
        const bluffs = picked.filter((id) => !env.state.players[id]);
        picking = {
          selected: minions,
          canPick: (id) => id !== ctx.actor.id,
          onTap: (id) =>
            id !== ctx.actor.id &&
            env.set({
              answer: [
                ...(minions.includes(id)
                  ? minions.filter((m) => m !== id)
                  : [...minions, id].slice(-count)),
                ...bluffs,
              ],
            }),
        };
        body = (
          <FakeDemonInfo
            count={count}
            minions={minions}
            bluffs={bluffs}
            onBluffs={(next) => env.set({ answer: [...minions, ...next] })}
          />
        );
        primary = {
          label: `Show ${actorName} their info`,
          enabled: minions.length === count && bluffs.length === 3,
          onClick: () => env.set({ stage: 'player' }),
        };
      } else if (behaviour.kind === 'show') {
        const picked = Array.isArray(runner.answer) ? runner.answer : undefined;
        const card = behaviour.card(ctx, picked);
        const choice = card.selection;
        const selected = picked ?? (ctx.sober ? choice?.truth : undefined) ?? [];
        body = choice ? (
          <div className="card form-stack">
            <strong>Which Outsiders will you show?</strong>
            <span>
              <RichText text={choice.hint} state={env.state} />
            </span>
            <span className="muted">
              In play · {choice.truth.map((id) => getCharacter(id).name).join(', ') || 'None'}
            </span>
            <CharacterGrid
              compact
              choices={choice.choices.map(({ id, disabled }) => ({
                character: getCharacter(id),
                selected: selected.includes(id),
                disabled,
                ...(disabled && selected.includes(id) && { note: 'Always show' }),
              }))}
              onPick={({ id }) =>
                env.set({
                  answer: selected.includes(id)
                    ? selected.filter((c) => c !== id)
                    : [...selected, id],
                })
              }
            />
            {choice.truth.length > 0 && (
              <button onClick={() => env.set({ answer: choice.truth })}>
                Use the actual Outsiders
              </button>
            )}
            {choice.allowNone && (
              <button onClick={() => env.set({ answer: [] })}>No Outsiders</button>
            )}
            {choice.ready && (
              <strong>
                Showing ·{' '}
                {card.characters?.map((id) => getCharacter(id).name).join(', ') || 'No Outsiders'}
              </strong>
            )}
          </div>
        ) : together ? (
          <TwinPair state={env.state} people={card.people} />
        ) : (
          <div className="card" style={{ textAlign: 'center' }}>
            <div className="section-title">They will see: {card.title}</div>
            <PeopleView state={env.state} people={card.people} />
            {card.characters && <TokensView characterIds={card.characters} />}
            {card.message && (
              <p>
                <RichText text={card.message} />
              </p>
            )}
          </div>
        );
        primary = {
          label: together ? 'Introduce the twins' : 'Show to them',
          enabled: !choice || choice.ready,
          onClick: () => env.set({ stage: 'player', view: 'prompt' }),
        };
      } else if (behaviour.kind === 'oneOfTwo') {
        const key = infoKeyFor(ctx.actor, behaviour.rules.holderId);
        body = <OneOfTwoBrief env={env} />;
        primary = {
          label: `Show ${actorName} their info`,
          onClick: () => env.set({ stage: 'player' }),
          enabled:
            oneOfTwoComplete(env.state.startingInfo[key], behaviour.rules) &&
            !oneOfTwoRegistrationProblem(ctx, behaviour.rules.holderId) &&
            !hasBlockingIssues(issues.filter((i) => i.topic === key)),
        };
      } else if (behaviour.kind === 'character') {
        const answer = behaviour.answer(ctx);
        const value = (runner.answer as string | null) ?? answer.truth;
        const ids = behaviour.subjects?.(ctx) ?? [];
        const subject = behaviour.subject(ctx);
        if (ids.length > 1) {
          picking = {
            selected: subject ? [subject] : [],
            canPick: (id) => ids.includes(id),
            onTap: (id) => env.set({ subjectId: id, answer: null, revolutionary: null }),
          };
          if (!subject) break;
        }
        body =
          ctx.revolutionary && answer.truth ? null : (
            <CharacterAnswerPicker
              state={env.state}
              answer={answer}
              value={value}
              onChange={(v) => env.set({ answer: v })}
            />
          );
        primary = {
          label: `Show ${actorName} the character`,
          enabled: value !== null,
          onClick: () => env.set({ stage: 'player', answer: value }),
        };
      } else if (behaviour.kind === 'grimoire') {
        primary = {
          label: `Show the grimoire to ${actorName}`,
          onClick: () => env.set({ stage: 'player' }),
        };
      }
      break;
  }

  const sequential =
    step.kind === 'character' && behaviour?.kind === 'decide' && behaviour.sequential;
  if (env.knaves?.manual) {
    body = (
      <div className="notice warning">
        {step.actorIds.length > 1
          ? 'Give each Twin their own answer in person. Keep the shared reveal hidden.'
          : 'Give a false version in person. Keep the real grimoire and tokens hidden.'}
      </div>
    );
    primary = {
      label: 'Information given in person',
      onClick: () => env.complete({ kind: 'done' }),
    };
  }
  const showActions = !sequential || primary?.enabled !== false;
  const contextCircle = (
    <BriefGrimoire
      state={env.state}
      step={step}
      night={night}
      {...(picking && {
        selected: picking.selected,
        onPlayerTap: picking.onTap,
        ...(picking.canPick && { canPick: picking.canPick }),
      })}
    />
  );
  return (
    <>
      {shownNotices.length > 0 && (!sequential || !Object.keys(runner.decisions).length) && (
        <ul className="issue-list">
          {shownNotices.map((n, i) => (
            <li key={i} className={`notice night-note ${n.tone}`}>
              {n.parts ? <NoteParts parts={n.parts} state={env.state} roleIcons={false} /> : n.text}
            </li>
          ))}
        </ul>
      )}
      {step.kind === 'character' && !step.asleep && behaviour?.kind !== 'choose' && (
        <NightRevolutionary env={env} />
      )}
      {step.kind === 'storyteller' && step.characterId === 'angel' && <AngelProtection announce />}
      {step.kind === 'dawn' && <FiascoReminder env={env} />}
      {step.kind === 'dawn' && <TravellerCount state={env.state} />}
      {step.kind === 'dawn' && <Ferryman />}
      {announceAngelRemoval && (
        <div className="notice warning angel-stack">
          <strong>Before discussion begins</strong>
          Tell everyone, “The Angel is out of play. Its protection has ended.”
        </div>
      )}
      {/* The 1-of-2 info editor has its own grimoire to pick on. */}
      {step.kind !== 'dusk' &&
        !returns.length &&
        !together &&
        behaviour?.kind !== 'oneOfTwo' &&
        !sequential &&
        // The same highlights are available in the private Grimoire at the foot of the page.
        !(
          modern &&
          !picking &&
          (behaviour?.kind === 'number' ||
            (behaviour?.kind === 'choose' && step.characterId === 'fortuneteller'))
        ) &&
        contextCircle}
      {step.kind === 'character' && !step.asleep && behaviour?.kind !== 'choose' && (
        <>
          <NightFibbin env={env} />
          {!ctx?.fibbin && !ctx?.knavesLie && <FiascoReminder env={env} />}
        </>
      )}
      {body}
      {showActions && (
        <div className="sticky-actions">
          {primary && (
            <button
              className="primary"
              onClick={primary.onClick}
              disabled={primary.enabled === false}
              style={{ opacity: primary.enabled === false ? 0.5 : 1 }}
            >
              {primary.label}
            </button>
          )}
          {step.toymaker?.mayPass && (
            <button
              onClick={() =>
                env.set({
                  stage: 'result',
                  declined: true,
                  choices: [],
                  picked: null,
                  decisions: {},
                  answer: null,
                })
              }
            >
              They signalled no attack
            </button>
          )}
          {(step.kind === 'told' ||
            (step.kind === 'character' &&
              behaviour &&
              !sequential &&
              !step.toymaker &&
              step.characterId !== 'moonchild')) && (
            <button
              onClick={() => env.complete({ kind: 'done' }, [], [], step.kind !== 'told')}
              style={{ fontSize: modern ? '1rem' : '0.9rem' }}
            >
              {step.tor ||
              step.otherTwin ||
              step.newTeam ||
              (step.kind === 'told' &&
                (step.characterId === 'lunatic' || step.characterId === 'exorcist'))
                ? 'I told them privately'
                : step.storm
                  ? 'I showed them by hand'
                  : step.duchess
                    ? `I signalled ${step.duchess.number} by hand`
                    : modern
                      ? 'Skip'
                      : 'Skip this step'}
            </button>
          )}
        </div>
      )}
    </>
  );
}

/** A dependent sequence, with one circle or token grid visible at a time. Back clears later answers. */
function DecisionSteps({ env, decisions }: { env: StepEnv; decisions: Decision[] }) {
  const { runner, state } = env;
  const next = decisions.findIndex((d) => !allAnswered([d], runner.decisions));
  const index = next < 0 ? decisions.length : next;
  const current = decisions[index];
  const previous = decisions[index - 1];
  const answer = (id?: string, value?: string) => {
    const kept = decisions
      .slice(0, id ? index : index - 1)
      .map((d) => [d.id, runner.decisions[d.id]!]);
    env.set({ decisions: { ...Object.fromEntries(kept), ...(id && value && { [id]: value }) } });
    window.scrollTo(0, 0);
  };
  const back = previous && (
    <button className="link-button" onClick={() => answer()}>
      ‹ Back to previous choice
    </button>
  );
  if (current?.pick === 'character')
    return (
      <Sheet key={current.id} label="New character" tall onClose={() => answer()}>
        <section className="night-role-choice">
          {back}
          <strong>
            <RichText text={current.question} state={state} />
          </strong>
          <CharacterGrid
            key={current.id}
            compact
            choices={current.options.map((o) => ({ character: getCharacter(o.value) }))}
            onPick={(c) => answer(current.id, c.id)}
          />
        </section>
      </Sheet>
    );
  return (
    <>
      {back}
      {current && (
        <DecisionList
          state={state}
          decisions={[current]}
          advanceOnPick
          answers={runner.decisions}
          onAnswer={answer}
        />
      )}
    </>
  );
}

/**
 * The official night sheet's reminder. Where the app runs the step itself (hand the phone over,
 * then it says what happens), it's folded away behind a link, for reference.
 */
function OfficialReminder({
  text,
  folded = false,
}: {
  text: string | undefined;
  folded?: boolean;
}) {
  const [open, setOpen] = useState(!folded);
  if (!text) return null;
  if (!open) {
    return (
      <button
        className="link-button"
        style={{ alignSelf: 'flex-start' }}
        onClick={() => setOpen(true)}
      >
        Official reminder
      </button>
    );
  }
  return <p className="reminder-text">{text.replace(/:reminder:/g, '').replace(/\*/g, '')}</p>;
}

/** Washerwoman / Librarian / Investigator: the info prepared at setup, editable here. */
function OneOfTwoBrief({ env }: { env: StepEnv }) {
  const { behaviour, ctx } = env;
  const { issues } = useSetup(
    ctx?.fibbin || ctx?.knavesLie ? ctx.actor.id : undefined,
    ctx?.revolutionary ? ctx.state : undefined,
  );
  if (behaviour?.kind !== 'oneOfTwo' || !ctx) return null;
  const key = infoKeyFor(ctx.actor, behaviour.rules.holderId);
  const topicIssues = issues.filter((i) => i.topic === key);
  const problem = oneOfTwoRegistrationProblem(ctx, behaviour.rules.holderId);
  return (
    <>
      <StartingInfoEditor
        rules={behaviour.rules}
        holder={ctx.actor}
        forceFalse={!!ctx.fibbin || !!ctx.knavesLie || ctx.falseInfo}
        check={ctx.state}
      />
      {problem ? (
        <p className="notice warning">{problem}</p>
      ) : (
        hasBlockingIssues(topicIssues) && (
          <p className="notice warning">Fix the info above before showing it.</p>
        )
      )}
    </>
  );
}
