import { withSupplement } from '../setup/bootlegger';
import { getCharacter } from '../../data/characters';
import type { Script } from '../../data/scripts';
import { named, note, playersIn, playersOf, strong, type NotePart } from '../day/note';
import type { LoggedEvent } from '../model/events';
import type { GameState, Phase } from '../model/state';
import type { PlayerId } from '../model/types';
import { buildNightPlan } from '../night/plan';
import { applyEvent } from '../reducer';
import { savedBy } from '../resolution/kill';
import { alignmentOf, seatedPlayers } from '../selectors/players';
import { abilityOf, abilityWorks } from '../selectors/status';
import { fibbinUse } from '../selectors/storyteller';
import { openingEffects, missedVisit, storytellerEffects, knaveLines } from './recapExtras';
import { tellStep } from './recapNight';
import {
  died,
  flawOf,
  info,
  negative,
  positive,
  sceneOf,
  seemedToDie,
  side,
  type RecapIcon,
  type Scene,
  type Told,
} from './recapScene';

export type { RecapIcon };

/**
 * A game told as a story, one beat per Storyteller action: who woke and what they chose or
 * learned, who died, what happened by day. For looking back over a finished game, and walking the
 * players through it. Built entirely from the event log.
 */
export interface RecapEntry extends Told {
  /** When it happened. */
  phase: Phase;
  /** Everyone it names, to point out on the grimoire. */
  playerIds: PlayerId[];
  /** The grimoire just after it happened. */
  state: GameState;
}

export function gameRecap(log: readonly LoggedEvent[], script: Script): RecapEntry[] {
  const beats: Array<{ phase: Phase; state: GameState; told: () => Told | null }> = [];
  const said = new Map<string, { beat: (typeof beats)[number]; told: Told | null }>();
  const nominated = new Map<string, NotePart[]>();
  let state: GameState | null = null;
  for (const action of groupByAction(log)) {
    const before: GameState | null = state;
    const events = action.map((e) => e.event);
    const after: GameState = events.reduce<GameState | null>(applyEvent, before)!;
    state = after;
    if (!before) continue;
    // Decisions made in review belong to the result.
    const last = beats.at(-1);
    if (
      before.result &&
      last &&
      events.every((e) => e.type === 'MvpSet' || e.type === 'StorytellerSet')
    ) {
      last.state = after;
      continue;
    }
    const scene = sceneOf(before, after, events);
    for (const [key, told] of publicly(scene, nominated)) {
      // Keep the original position but use the latest snapshot. A later nominee
      // or nominator may not even have joined when the first vote was taken.
      const previous = said.get(key);
      if (previous) {
        previous.beat.state = after;
        previous.told = told;
      } else {
        const beat = { phase: before.phase, state: after, told: () => said.get(key)?.told ?? null };
        beats.push(beat);
        said.set(key, { beat, told });
      }
    }
    for (const told of tell(scene, script)) {
      const phase: Phase = told.kind === 'start' ? { kind: 'setup' } : before.phase;
      beats.push({ phase, state: after, told: () => told });
    }
  }
  return beats.flatMap((beat) => {
    const told = beat.told();
    if (!told) return [];
    const playerIds = [...new Set(told.lines.flatMap(playersOf))];
    return [{ ...told, phase: beat.phase, state: beat.state, playerIds }];
  });
}

function groupByAction(log: readonly LoggedEvent[]): LoggedEvent[][] {
  const groups: LoggedEvent[][] = [];
  for (const logged of log) {
    const last = groups[groups.length - 1];
    if (last && last[0]!.action === logged.action) last.push(logged);
    else groups.push([logged]);
  }
  return groups;
}

/** What one Storyteller action did. Usually one beat, then "Game over" if it ended the game. */
function tell(scene: Scene, script: Script): Told[] {
  const { before, after, take, who } = scene;
  const [started] = take('NightStarted');
  if (started)
    return started.night === 1
      ? [startOf(after), ...openingEffects(scene, script)]
      : missedVisit(scene, started.night);
  const [ended] = take('GameEnded');
  const [step] = take('NightStepCompleted');
  const planned =
    step &&
    buildNightPlan(before, withSupplement(script, before.bootlegger), step.night).find(
      (s) => s.id === step.stepId,
    );
  // Take these before the regular narration consumes remaining consequences.
  const effects = storytellerEffects(scene, planned);
  const speakers = knaveLines(scene);
  const night = step && planned && tellStep(scene, planned, step.night, step.result);
  const beats = planned ? (night ? [night] : []) : tellMoment(scene, ended !== undefined);
  if (speakers.length) {
    if (beats[0]) beats[0].lines.push(...speakers);
    else beats.push({ title: 'Knaves', icon: { characterId: 'knaves' }, lines: speakers });
  }
  beats.push(...effects);
  if (ended) {
    const { winner, reason } = ended;
    beats.push({
      title: 'Game over',
      kind: 'over',
      winner,
      lines: [
        [{ em: [`${winner === 'good' ? 'Good' : 'Evil'} wins`], tone: winner }],
        playersIn(reason, before).map((part) =>
          typeof part === 'object' && 'player' in part ? who(part.player) : part,
        ),
      ],
    });
  }
  return beats;
}

/** The grimoire as the game began: who's who, the red herring and the bluffs. Who ran it, whose bag. */
function startOf({ storyteller, preparedBagBy }: GameState): Told {
  return {
    title: 'The grimoire',
    kind: 'start',
    lines: [
      ...(storyteller ? [note`Storyteller: ${storyteller.name}`] : []),
      ...(preparedBagBy
        ? [note`The characters came from ${preparedBagBy.name}'s prepared bag`]
        : []),
    ],
  };
}

/** Something by day, or at night without being anyone's step (someone leaving, a madness execution). */
function tellMoment(scene: Scene, ended: boolean): Told[] {
  const { before, after, take } = scene;
  const beats: Told[] = [];
  let latest = scene;
  /** A beat led by a token: whose ability it was, or who it happened to. */
  const add = (
    title: string,
    icon: RecapIcon | undefined,
    player: PlayerId | null,
    line: (s: Scene) => NotePart[],
    extra: { note?: NotePart[] | undefined; kind?: Told['kind'] } = {},
  ) => {
    latest = icon ? scene.ledBy(icon.characterId, player) : scene;
    const { note: flaw, kind } = extra;
    beats.push({
      title,
      ...(icon && { icon }),
      lines: [line(latest)],
      ...(flaw && { note: flaw }),
      ...(kind && { kind }),
    });
  };
  /** A player's own token, for what happened to them (under a shroud if they died). */
  const tokenOf = (id: PlayerId, dead: boolean): RecapIcon | undefined => {
    const player = before.players[id] ?? after.players[id];
    return player?.characterId
      ? {
          characterId: player.characterId,
          alignment: alignmentOf(player),
          ...(dead && { dead }),
        }
      : undefined;
  };

  if (take('FiddlerRevealed').length && after.fiddler?.playerId) {
    const { demonId, playerId } = after.fiddler;
    add(
      'Fiddler',
      { characterId: 'fiddler' },
      null,
      ({ who }) => note`${who(demonId)} challenged ${who(playerId)} to the final contest.`,
    );
  }

  for (const { matronId, pairs, worked } of take('MatronChose')) {
    add(
      'Matron',
      { characterId: 'matron' },
      matronId,
      ({ who }) =>
        note`${who(matronId)} ${worked ? 'swapped seats' : 'tried to swap seats'}${pairs.flatMap(([a, b], i) => note` ${i + 1}. ${who(a)} ↔ ${who(b)}`)}`,
      { note: worked ? undefined : flawOf(before, matronId, 'effect') },
    );
  }
  const [virgin] = take('VirginNominated');
  const [shot] = take('SlayerShot');
  const [executed] = take('Executed');
  for (const { playerId, beggarId, alignment } of take('VoteTokenGiven'))
    add(
      'Beggar',
      { characterId: 'beggar' },
      beggarId,
      ({ who }) =>
        note`${who(playerId)} gave ${who(beggarId)} a vote token and registered as ${alignment}`,
    );
  for (const { beggarId } of take('BeggarVoted'))
    add(
      'Beggar',
      { characterId: 'beggar' },
      beggarId,
      ({ who }) => note`${who(beggarId)} spent a vote token`,
    );
  for (const { playerId } of take('TravellerLeft'))
    add(
      'Left',
      tokenOf(playerId, false),
      playerId,
      ({ who }) => note`${who(playerId)} left the game`,
    );
  for (const { playerId } of take('ExileFailed'))
    add(
      'Exile',
      tokenOf(playerId, false),
      playerId,
      ({ who }) => note`Too few players supported exiling ${who(playerId)}`,
    );
  for (const { playerId, characterId, heirId } of take('HinduReincarnated')) {
    add('Hindu', { characterId: 'hindu' }, null, ({ who }) => {
      const team = alignmentOf(after.players[playerId]!);
      return note`${who(playerId)} returned as the ${named(characterId)}${team ? note`, still ${side(team)}` : []}`;
    });
    if (heirId)
      add(
        'Hindu',
        { characterId: 'hindu' },
        null,
        ({ who }) => note`${who(heirId)} became the Demon`,
      );
  }
  const [exiled] = take('Exiled');
  const [call] = take('DoomsayerCalled');
  for (const { judgeId, nomineeId, verdict, worked } of take('JudgeRuled')) {
    add(
      'Judge',
      { characterId: 'judge' },
      judgeId,
      ({ who }) =>
        note`${who(judgeId)} ${worked ? 'made' : 'tried to make'} the vote on ${who(nomineeId)} ${info(verdict)}`,
      { note: worked ? undefined : flawOf(before, judgeId, 'effect') },
    );
  }
  if (call) {
    const { callerId, targetId, alignment } = call;
    const hit = take('PlayerDied', (e) => e.playerId === targetId).length > 0;
    const seemed = take('PlayerSeemedToDie', (e) => e.playerId === targetId).length > 0;
    add(
      'Doomsayer',
      { characterId: 'doomsayer' },
      null,
      ({ who }) =>
        note`${who(callerId)} called as ${side(alignment)}. ${who(targetId)} ${hit ? died : seemed ? seemedToDie : positive('survived')}`,
    );
  } else if (virgin) {
    const { nominatorId, virginId } = virgin;
    add(
      'Virgin',
      { characterId: 'virgin' },
      virginId,
      ({ who, because }) =>
        note`${virgin.byStoryteller ? 'The Storyteller' : who(nominatorId)} nominated ${who(virginId)}${
          !executed
            ? ': nothing happened'
            : executed.playerId !== nominatorId
              ? note` and ${who(executed.playerId)} was ${negative('executed')} instead (Scapegoat)`
              : note` and was ${negative('executed')}${executed.survived ? survived(before, nominatorId, because, executed.savedBy) : []}`
        }`,
      { note: executed ? undefined : flawOf(before, virginId, 'effect') },
    );
  } else if (shot) {
    const { slayerId, targetId } = shot;
    const hit = take('PlayerDied', (e) => e.playerId === targetId).length > 0;
    const seemed = take('PlayerSeemedToDie', (e) => e.playerId === targetId).length > 0;
    add(
      'Slayer',
      { characterId: 'slayer' },
      slayerId,
      ({ who }) =>
        note`${who(slayerId)} shot ${who(targetId)}${
          hit ? note`, who ${died}` : seemed ? note`, who ${seemedToDie}` : ': nothing happened'
        }`,
      { note: hit || seemed ? undefined : flawOf(before, slayerId, 'effect') },
    );
  } else if (executed) {
    const { playerId } = executed;
    const alreadyDead = before.players[playerId]?.alive === false;
    const seemed = take('PlayerSeemedToDie').length > 0;
    add(
      'Execution',
      tokenOf(playerId, !executed.survived || seemed),
      playerId,
      ({ who, because }) =>
        note`${who(playerId)} was ${negative('executed')}${
          alreadyDead
            ? ', but was already dead'
            : seemed
              ? note` and ${seemedToDie}`
              : executed.survived
                ? survived(before, playerId, because, executed.savedBy)
                : []
        }`,
    );
  } else if (exiled) {
    const { playerId } = exiled;
    add('Exile', tokenOf(playerId, !exiled.survived), playerId, ({ who }) =>
      exiled.survived
        ? note`${who(playerId)} survived exile`
        : note`${who(playerId)} was ${negative('exiled')}`,
    );
  } else {
    const [death, ...more] = take('PlayerDied');
    const [seemed] = take('PlayerSeemedToDie');
    if (death) {
      const { playerId, cause } = death;
      const shooter = seatedPlayers(before).find((p) => p.alive && p.characterId === 'gunslinger');
      if (cause === 'hellslibrarian') {
        add(
          'Hell’s Librarian',
          { characterId: cause },
          null,
          ({ who }) => note`${who(playerId)} broke silence and ${died}`,
        );
      } else if (cause === 'witch') {
        add(
          'Witch',
          { characterId: 'witch' },
          null,
          ({ who }) => note`${who(playerId)} nominated while cursed and ${died}`,
        );
      } else if (cause === 'gangster') {
        add(
          'Gangster',
          { characterId: 'gangster' },
          null,
          ({ who }) => note`${who(playerId)} ${died} in a Gangster deal`,
        );
      } else if (cause === 'gnome') {
        add(
          'Gnome',
          { characterId: 'gnome' },
          null,
          ({ who }) => note`${who(playerId)} nominated the Gnome’s amigo and ${died}`,
        );
      } else if (cause === 'gunslinger') {
        add('Gunslinger', { characterId: 'gunslinger' }, shooter?.id ?? null, ({ who }) =>
          shooter
            ? note`${who(shooter.id)} shot ${who(playerId)}, who ${died}`
            : note`${who(playerId)} was shot and ${died}`,
        );
      } else {
        const left = cause === 'left';
        add(
          left ? 'Left' : 'Death',
          tokenOf(playerId, true),
          playerId,
          ({ who }) => note`${who(playerId)} ${left ? strong('left the game') : died}`,
        );
      }
    } else if (seemed) {
      const librarian = seemed.cause === 'hellslibrarian';
      add(
        librarian ? 'Hell’s Librarian' : 'Death',
        librarian ? { characterId: 'hellslibrarian' } : tokenOf(seemed.playerId, true),
        seemed.playerId,
        ({ who }) =>
          note`${who(seemed.playerId)} ${librarian ? 'broke silence and ' : ''}${seemedToDie}`,
      );
    }
    for (const also of more) {
      beats.at(-1)?.lines.push(note`${latest.who(also.playerId)} ${died} too`);
    }
  }

  for (const { moonchildId, chosenId } of take('MoonchildChose')) {
    add(
      'Moonchild',
      { characterId: 'moonchild' },
      moonchildId,
      ({ who }) => note`${who(moonchildId)} chose ${who(chosenId)}`,
    );
  }
  for (const { klutzId, chosenId, good } of take('KlutzChose')) {
    add(
      'Klutz',
      { characterId: 'klutz' },
      klutzId,
      ({ who }) =>
        note`${who(klutzId)} chose ${who(chosenId)}${good === undefined ? '' : good ? ' (counted as good)' : ' (counted as evil)'}${ended ? [] : note`: ${positive('the game went on')}`}`,
      { note: flawOf(before, klutzId, 'effect') },
    );
  }
  // An answer is optional. Using the Artist and saving their answer share one entry.
  const answered = take('ArtistAnswered');
  for (const { artistId, answer } of answered) {
    const said = {
      yes: positive('yes'),
      no: negative('no'),
      unknown: info("I don't know"),
    }[answer];
    add(
      'Artist',
      { characterId: 'artist' },
      artistId,
      ({ who }) => note`${who(artistId)} asked a question: ${said}`,
      { note: flawOf(before, artistId, 'info') },
    );
  }
  for (const { playerId } of take(
    'ReminderAdded',
    (e) => e.sourceCharacterId === 'artist' && e.label === 'No Ability',
  )) {
    if (answered.some((e) => e.artistId === playerId)) continue;
    add(
      'Artist',
      { characterId: 'artist' },
      playerId,
      ({ who }) => note`${who(playerId)} ${info('asked their question')}`,
      { note: flawOf(before, playerId, 'info') },
    );
  }
  for (const { linkedMinionId, playerId } of take(
    'ReminderAdded',
    (e) => !!e.linkedMinionId && e.sourceCharacterId === 'vigormortis',
  )) {
    if (linkedMinionId)
      add(
        'Vigormortis',
        { characterId: 'vigormortis' },
        null,
        ({ who }) =>
          note`${who(playerId)} became ${strong('poisoned')} as a new Townsfolk neighbour of ${who(linkedMinionId)}.`,
      );
  }
  for (const { playerId } of take('PlayerRevived')) {
    add(
      'Correction',
      tokenOf(playerId, false),
      playerId,
      ({ who }) => note`${who(playerId)} was marked ${info('alive')} again`,
    );
  }
  if (before.phase.kind !== 'setup') {
    for (const { playerId } of take('PlayerSeated')) {
      const player = after.players[playerId];
      if (!player?.characterId) continue;
      const { name } = getCharacter(player.characterId);
      const alignment = alignmentOf(player);
      add(
        'Joined',
        tokenOf(playerId, false),
        playerId,
        ({ who }) =>
          note`${who(playerId)} joined as the ${info(name)}${alignment ? note`, ${side(alignment)}` : []}`,
        { kind: 'joined' },
      );
    }
    for (const { characterId } of take('StorytellerCharacterAdded')) {
      const { name } = getCharacter(characterId);
      add(name, { characterId }, null, () => note`The ${info(name)} joined the game`);
    }
    for (const { characterId } of take('StorytellerCharacterRemoved')) {
      const { name } = getCharacter(characterId);
      add(name, { characterId }, null, () => note`The ${info(name)} left the game`);
    }
  }
  // What came of it: a new Demon, someone drunk from now on.
  beats.at(-1)?.lines.push(...latest.rest());
  return beats;
}

/** ", but didn't die (the Devil's Advocate)": what saved them from execution, if it's known. */
function survived(
  state: GameState,
  playerId: PlayerId,
  because: Scene['because'],
  save?: 'ventriloquist' | 'pacifist' | 'tealady',
): NotePart[] {
  // The Pacifist's is the Storyteller's choice, so it only shows in how it turned out.
  const pacifist = seatedPlayers(state).some(
    (p) => p.alive && abilityOf(state, p) === 'pacifist' && abilityWorks(state, p.id),
  );
  const by = save ?? savedBy(state, playerId, 'execution') ?? (pacifist ? 'pacifist' : null);
  // Their own icon says it already (the Fool, the Sailor).
  const own = state.players[playerId]?.characterId;
  return note`, but ${positive("didn't die")}${by && by !== own ? because(by) : []}`;
}

/**
 * What's said in public by day: nominations, what the Savant was told, the Juggler's guesses. Each
 * has a key, because recording it again replaces it: votes come in after the nomination, and a
 * slip is put right.
 */
function publicly(
  scene: Scene,
  /** Who nominated whom, by nomination, as they were then. */
  nominated: Map<string, NotePart[]>,
): Array<[key: string, told: Told | null]> {
  const { before, after, take, who } = scene;
  if (before.phase.kind !== 'day') return [];
  const { day } = before.phase;
  const said: Array<[key: string, told: Told | null]> = [];

  const made = take('NominationMade');
  for (const e of made) {
    const byStoryteller = after.nominations.find((n) => n.id === e.nominationId)?.byStoryteller;
    nominated.set(
      e.nominationId,
      note`${byStoryteller ? 'The Storyteller' : who(e.nominatorId)} nominated ${who(e.nomineeId)}`,
    );
  }
  if (made.length + take('VoteRecorded').length + take('NominationRemoved').length > 0) {
    const lines = after.nominations
      .filter((n) => n.day === day)
      .map((n) => {
        const votes = n.voterIds.length;
        return note`${nominated.get(n.id) ?? []}: ${info(`${votes} ${votes === 1 ? 'vote' : 'votes'}`)}`;
      });
    said.push([`nominations ${day}`, lines.length > 0 ? { title: 'Nominations', lines } : null]);
  }

  for (const e of take('SavantTold')) {
    const told = scene.ledBy('savant', e.savantId);
    const lines = e.statements.map((text, i) => {
      const truth = e.truths?.[i];
      const words = playersIn(text, before).map((part) =>
        typeof part === 'object' && 'player' in part ? told.who(part.player) : part,
      );
      return truth === undefined
        ? words
        : note`${truth ? positive('True') : negative('False')}: ${words}`;
    });
    const fibbin = fibbinUse(after);
    if (
      fibbin?.playerId === e.savantId &&
      fibbin.phase.kind === 'day' &&
      fibbin.phase.day === day
    ) {
      lines.push(
        note`The ${named('fibbin')} gave ${told.who(e.savantId)} ${strong('incorrect information')}.`,
      );
      scene.take('ReminderAdded', (r) => r.sourceCharacterId === 'fibbin');
    }
    lines.push(...knaveLines(scene));
    said.push([
      `savant ${day} ${e.savantId}`,
      {
        title: 'Savant',
        icon: { characterId: 'savant' },
        lines: [note`${told.who(e.savantId)} was told:`, ...lines],
      },
    ]);
  }

  for (const e of take('JugglerGuessed')) {
    const record = after.jugglerGuesses.find((g) => g.day === day && g.jugglerId === e.jugglerId);
    const told = scene.ledBy('juggler', e.jugglerId);
    const me = told.who(e.jugglerId);
    const lines = e.guesses.map((g) => {
      const right = before.players[g.playerId]?.characterId === g.characterId;
      return note`${told.who(g.playerId)} as the ${named(g.characterId)}: ${right ? positive('right') : negative('wrong')}`;
    });
    said.push([
      `juggler ${day} ${e.jugglerId}`,
      record && lines.length > 0
        ? {
            title: 'Juggler',
            icon: { characterId: 'juggler' },
            lines: [
              record.real
                ? note`${me} guessed ${info(`${record.correct} of ${lines.length}`)} right:`
                : record.whileDead
                  ? note`${me} guessed while dead. A Bone Collector visit tonight can restore the clue.`
                  : before.players[e.jugglerId]?.characterId === 'juggler'
                    ? note`${me} guessed, but only their ${strong('1st day')} counts:`
                    : note`${me} ${strong('pretended')} to be the Juggler:`,
              ...lines,
            ],
          }
        : null,
    ]);
  }
  return said;
}
