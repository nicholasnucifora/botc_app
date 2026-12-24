import { findCharacter } from '../../data/characters';
import type { GameEvent } from '../model/events';
import type { Death, GameState, PersonRef } from '../model/state';
import type { Alignment, CharacterId, PlayerId } from '../model/types';
import { applyEvent } from '../reducer';
import { twoLeftReason } from '../resolution/wins';
import { samePhase } from '../selectors/life';
import {
  alignmentOf,
  appearsAlive,
  characterOf,
  isTraveller,
  participants,
  seatedPlayers,
} from '../selectors/players';

/**
 * Stats across finished games: who wins, who dies first, who makes the final three. Built from
 * each game's event log, so they always agree with the games themselves.
 */

/** How a game was won. */
export type Ending =
  | 'demon-executed'
  | 'demon-shot'
  | 'demon-died'
  | 'demon-left'
  | 'no-demon'
  | 'two-left'
  | 'saint'
  | 'mayor'
  | 'vortox'
  | 'klutz'
  | 'twin'
  | 'mastermind'
  | 'fiddler'
  | 'other';

export const ENDING_LABELS: Record<Ending, string> = {
  'demon-executed': 'The Demon was executed',
  'demon-shot': 'The Slayer shot the Demon',
  'demon-died': 'The Demon died another way',
  'demon-left': 'The Demon left the game',
  'no-demon': 'No Demon left in play',
  'two-left': 'Only 2 non-Travellers left alive',
  saint: 'The Saint was executed',
  mayor: "The Mayor's win",
  vortox: 'Nobody executed with the Vortox',
  klutz: 'The Klutz chose someone who counted as evil',
  twin: 'The good Twin was executed',
  mastermind: "The Mastermind's extra day",
  fiddler: 'The Fiddler contest',
  other: 'Something else',
};

/** One player in one finished game. */
export interface PlayerResult {
  /** Their friends-list entry, if they were seated from it. */
  rosterId: string | null;
  name: string;
  /** The character they were dealt: what they had when the first night began. */
  characterId: CharacterId | null;
  traveller: boolean;
  /** Their team when the game ended. Null: a Traveller whose side was never chosen. */
  alignment: Alignment | null;
  won: boolean;
  mvp: boolean;
  /** They were a Demon at some point. */
  demon: boolean;
  /** The first to die at night (or one of them, if more died that night). */
  killedFirst: boolean;
  /** The game's first execution. */
  executedFirst: boolean;
  /** Alive when only three players were left (Travellers don't count). */
  finalThree: boolean;
  aliveAtEnd: boolean;
  /** Times the Demon killed them. */
  killedByDemon: number;
  /** Times they were executed. */
  executed: number;
}

/** A finished game, summed up. */
export interface PlayedGame {
  id: string;
  scriptId: string;
  customName?: string;
  /** Taken from this game, never from today's signup. */
  storyteller: PersonRef | null;
  secondStoryteller?: PersonRef;
  /** Total time spent by all players at the table (ms), including Travellers. */
  playerTime: number | null;
  /** When it ended (ms since 1970). */
  endedAt: number;
  /** How long it took (ms), if known. */
  duration: number | null;
  winner: Alignment;
  ending: Ending;
  /** How many days it lasted. */
  days: number;
  /** How many played, not counting Travellers. */
  playerCount: number;
  /** The Demon(s) dealt. */
  demons: CharacterId[];
  players: PlayerResult[];
}

/** Sums up a game from its event log. Null if it isn't over. */
export function playedGame({
  id,
  events,
  endedAt,
  duration,
  eventTime,
}: {
  id: string;
  events: readonly GameEvent[];
  endedAt: number;
  duration: number | null;
  /** For adjusting time at the table when somebody arrives late or leaves early. */
  eventTime?: (index: number) => number;
}): PlayedGame | null {
  let state: GameState | null = null;
  /** What each player was dealt. */
  const dealt = new Map<PlayerId, CharacterId>();
  /** Everyone who was a Demon at some point. */
  const demons = new Set<PlayerId>();
  let living = Infinity;
  let finalThree: PlayerId[] = [];
  let playerTime: number | null = null;
  for (const [index, event] of events.entries()) {
    const before: GameState | null = state;
    state = applyEvent(state, event);
    if (state.phase.kind === 'setup') continue;
    // Start with a full game per seat. A late join adds the remaining time, a departure
    // subtracts it. A normal death or exile leaves the player at the table.
    if (before?.phase.kind === 'setup') {
      playerTime = duration === null ? null : duration * state.seating.length;
    } else if (before && !before.result && playerTime !== null && duration !== null) {
      const change =
        event.type === 'PlayerDied' && event.cause === 'left'
          ? -1
          : state.seating.length - before.seating.length;
      if (change) {
        const at = eventTime?.(index);
        playerTime =
          at === undefined || !Number.isFinite(at)
            ? null
            : playerTime + change * Math.max(0, Math.min(endedAt - at, duration));
      }
    }
    if (before?.phase.kind !== 'setup' && before?.players === state.players) continue;
    // The first night has begun, or someone changed: died, came back, became someone else.
    const players = seatedPlayers(state);
    for (const p of players) {
      if (p.characterId && !dealt.has(p.id)) dealt.set(p.id, p.characterId);
      if (characterOf(p)?.team === 'demon') demons.add(p.id);
    }
    const alive = players.filter((p) => !isTraveller(p) && appearsAlive(p)).map((p) => p.id);
    // Down to three: they're the final three (the latest three, if someone came back to life).
    if (alive.length === 3 && living > 3) finalThree = alive;
    living = alive.length;
  }
  if (!state?.result) return null;

  const { result, deaths, executions, phase } = state;
  const seated = participants(state);
  const mvp = state.mvpId;
  const killedFirst = firstKilledAtNight(deaths);
  const players = seated.map((p): PlayerResult => {
    const alignment = alignmentOf(p);
    return {
      rosterId: p.rosterId,
      name: p.name,
      characterId: dealt.get(p.id) ?? p.characterId,
      traveller: isTraveller(p),
      alignment,
      won: alignment === result.winner,
      mvp: mvp === p.id,
      demon: demons.has(p.id),
      killedFirst: killedFirst.has(p.id),
      executedFirst: executions[0]?.playerId === p.id,
      finalThree: finalThree.includes(p.id),
      aliveAtEnd: appearsAlive(p),
      killedByDemon: deaths.filter((d) => d.playerId === p.id && d.cause === 'demon').length,
      executed: executions.filter((e) => e.playerId === p.id).length,
    };
  });
  return {
    id,
    scriptId: state.scriptId,
    ...(state.customScript && { customName: state.customScript.name }),
    endedAt,
    duration,
    storyteller: state.storyteller,
    ...(state.knaves && { secondStoryteller: state.knaves.second }),
    playerTime,
    winner: result.winner,
    ending: endingOf(state, result.reason),
    days: phase.kind === 'day' ? phase.day : phase.kind === 'night' ? phase.night - 1 : 0,
    playerCount: players.filter((p) => !p.traveller).length,
    demons: [
      ...new Set(
        players.flatMap((p) =>
          p.characterId && findCharacter(p.characterId)?.team === 'demon' ? [p.characterId] : [],
        ),
      ),
    ],
    players,
  };
}

/** Who died first at night: more than one if they died the same night. Leaving doesn't count. */
function firstKilledAtNight(deaths: readonly Death[]): Set<PlayerId> {
  const atNight = deaths.filter(
    (d) => d.phase.kind === 'night' && d.cause !== 'execution' && d.cause !== 'left',
  );
  const first = atNight[0]?.phase;
  return new Set(atNight.filter((d) => first && samePhase(d.phase, first)).map((d) => d.playerId));
}

/** How the game was won, from the reason the app gave (see resolution/wins.ts). */
function endingOf(state: GameState, reason: string): Ending {
  if (state.fiddler) return 'fiddler';
  if (reason.includes("Mastermind's extra day")) return 'mastermind';
  if (reason.endsWith('is the Mayor.')) return 'mayor';
  if (reason.endsWith('the Vortox is in play.')) return 'vortox';
  if (reason.startsWith('The Saint (')) return 'saint';
  if (reason.startsWith('The Klutz (')) return 'klutz';
  if (reason.endsWith(', the good Twin, was executed.')) return 'twin';
  // Earlier games didn't give the living Traveller total in their explanation.
  if (/^Only \d+ players are alive \(/.test(reason) || reason === twoLeftReason(state))
    return 'two-left';
  if (reason === 'There is no Demon in play.') return 'no-demon';
  if (reason === 'The Demon is dead.' || reason === 'Every Demon is dead.') {
    const death = state.deaths.findLast(
      (d) => !d.seeming && characterOf(state.players[d.playerId]!)?.team === 'demon',
    );
    switch (death?.cause) {
      case 'execution':
        return 'demon-executed';
      case 'slayer':
        return 'demon-shot';
      case 'left':
        return 'demon-left';
      default:
        return 'demon-died';
    }
  }
  return 'other';
}

/** One person's games, added up. */
export interface PlayerStats {
  /** Who they are across games: their friends-list id, or their name. */
  key: string;
  rosterId: string | null;
  /** The name they last played under. */
  name: string;
  games: number;
  wins: number;
  mvps: number;
  good: { games: number; wins: number };
  evil: { games: number; wins: number };
  killedFirst: number;
  executedFirst: number;
  finalThree: number;
  aliveAtEnd: number;
  /** Games they were a Demon in. */
  demon: number;
  killedByDemon: number;
  executed: number;
  /** Most wins in a row. */
  bestStreak: number;
  /** How their latest games went: won (or lost) the last `length` in a row. */
  streak: { won: boolean; length: number };
  /** The characters they were dealt, most often first. */
  characters: Array<{ characterId: CharacterId; count: number }>;
  /** Each of their games, oldest first. */
  results: Array<{ gameId: string; alignment: Alignment | null; won: boolean; mvp: boolean }>;
}

export interface Stats {
  /** Oldest first. */
  games: PlayedGame[];
  goodWins: number;
  evilWins: number;
  /** Total time played, for the games whose length is known. */
  timePlayed: number;
  averageDuration: number | null;
  longest: PlayedGame | null;
  shortest: PlayedGame | null;
  mostDays: PlayedGame | null;
  biggest: PlayedGame | null;
  /** How games were won, most common first. */
  endings: Array<{ ending: Ending; winner: Alignment; count: number }>;
  /** Each Demon dealt and how its games went, most played first. */
  demons: Array<{ characterId: CharacterId; games: number; evilWins: number }>;
  /** Characters dealt (not Travellers), most often first. */
  characters: Array<{ characterId: CharacterId; count: number }>;
  /** Most games first. */
  players: PlayerStats[];
}

/** Adds up a set of finished games. */
export function gameStats(played: readonly PlayedGame[]): Stats {
  const games = [...played].sort((a, b) => a.endedAt - b.endedAt);
  const who = identify(games.flatMap((g) => g.players));
  const players = new Map<string, PlayerStats & { dealt: Map<CharacterId, number> }>();
  const characters = new Map<CharacterId, number>();
  const endings = new Map<string, { ending: Ending; winner: Alignment; count: number }>();
  const demons = new Map<
    CharacterId,
    { characterId: CharacterId; games: number; evilWins: number }
  >();

  for (const game of games) {
    const endingKey = `${game.ending} ${game.winner}`;
    const ending = endings.get(endingKey) ?? { ending: game.ending, winner: game.winner, count: 0 };
    endings.set(endingKey, { ...ending, count: ending.count + 1 });
    for (const characterId of game.demons) {
      const demon = demons.get(characterId) ?? { characterId, games: 0, evilWins: 0 };
      demons.set(characterId, {
        ...demon,
        games: demon.games + 1,
        evilWins: demon.evilWins + (game.winner === 'evil' ? 1 : 0),
      });
    }
    for (const r of game.players) {
      const { key, rosterId } = who(r);
      const p = players.get(key) ?? newPlayer(key, rosterId);
      players.set(key, p);
      p.name = r.name;
      p.games++;
      if (r.won) p.wins++;
      if (r.mvp) p.mvps++;
      if (r.alignment) {
        p[r.alignment].games++;
        if (r.won) p[r.alignment].wins++;
      }
      if (r.killedFirst) p.killedFirst++;
      if (r.executedFirst) p.executedFirst++;
      if (r.finalThree) p.finalThree++;
      if (r.aliveAtEnd) p.aliveAtEnd++;
      if (r.demon) p.demon++;
      p.killedByDemon += r.killedByDemon;
      p.executed += r.executed;
      p.results.push({ gameId: game.id, alignment: r.alignment, won: r.won, mvp: r.mvp });
      if (r.characterId) {
        p.dealt.set(r.characterId, (p.dealt.get(r.characterId) ?? 0) + 1);
        if (!r.traveller) characters.set(r.characterId, (characters.get(r.characterId) ?? 0) + 1);
      }
    }
  }

  const timed = games.filter((g) => g.duration !== null);
  const timePlayed = timed.reduce((sum, g) => sum + g.duration!, 0);
  const most = (score: (g: PlayedGame) => number, list = games) =>
    list.reduce<PlayedGame | null>((best, g) => (!best || score(g) > score(best) ? g : best), null);

  return {
    games,
    goodWins: games.filter((g) => g.winner === 'good').length,
    evilWins: games.filter((g) => g.winner === 'evil').length,
    timePlayed,
    averageDuration: timed.length > 0 ? timePlayed / timed.length : null,
    longest: most((g) => g.duration!, timed),
    shortest: most((g) => -g.duration!, timed),
    mostDays: most((g) => g.days),
    biggest: most((g) => g.playerCount),
    endings: [...endings.values()].sort((a, b) => b.count - a.count),
    demons: [...demons.values()].sort((a, b) => b.games - a.games),
    characters: counted(characters),
    players: [...players.values()]
      .map(({ dealt, ...p }) => ({ ...p, ...streaks(p.results), characters: counted(dealt) }))
      .sort((a, b) => b.games - a.games || a.name.localeCompare(b.name)),
  };
}

function newPlayer(
  key: string,
  rosterId: string | null,
): PlayerStats & { dealt: Map<CharacterId, number> } {
  return {
    key,
    rosterId,
    name: '',
    games: 0,
    wins: 0,
    mvps: 0,
    good: { games: 0, wins: 0 },
    evil: { games: 0, wins: 0 },
    killedFirst: 0,
    executedFirst: 0,
    finalThree: 0,
    aliveAtEnd: 0,
    demon: 0,
    killedByDemon: 0,
    executed: 0,
    bestStreak: 0,
    streak: { won: false, length: 0 },
    characters: [],
    results: [],
    dealt: new Map(),
  };
}

/**
 * Who's who across games: their friends-list id, or else their name. Someone typed in by name
 * counts as the friend who played under that name, if there's exactly one.
 */
function identify(
  people: readonly PersonRef[],
): (r: PersonRef) => { key: string; rosterId: string | null } {
  const plain = (name: string) => name.trim().toLowerCase();
  const friendsByName = new Map<string, Set<string>>();
  for (const r of people) {
    if (!r.rosterId) continue;
    const ids = friendsByName.get(plain(r.name)) ?? new Set<string>();
    friendsByName.set(plain(r.name), ids.add(r.rosterId));
  }
  return (r) => {
    const named = friendsByName.get(plain(r.name));
    const rosterId = r.rosterId ?? (named?.size === 1 ? [...named][0]! : null);
    return { key: rosterId ?? `name:${plain(r.name)}`, rosterId };
  };
}

export interface StorytellerStats extends PersonRef {
  key: string;
  games: number;
  timed: number;
  hosting: number | null;
  averageDuration: number | null;
  playerTime: number | null;
  averageSize: number;
  largest: number;
  finalThree: number;
  goodFromThree: number;
  good: number;
  evil: number;
  averageDays: number;
  scripts: Array<{ id: string; count: number; customName?: string | undefined }>;
}

/** Attribute games to the Storyteller recorded at play. Resolve older typed names
 * against the whole history so filtering cannot merge two people with the same name. */
export function storytellerStats(
  games: readonly PlayedGame[],
  history: readonly PlayedGame[] = games,
) {
  const hosts = (game: PlayedGame) =>
    [game.storyteller, game.secondStoryteller].filter(
      (p): p is PersonRef => !!(p?.name.trim() || p?.rosterId),
    );
  const who = identify(history.flatMap(hosts));
  const groups = new Map<string, { person: PersonRef; hosted: PlayedGame[] }>();
  const knownGames = games.filter((g) => hosts(g).length > 0);
  for (const game of knownGames.sort((a, b) => a.endedAt - b.endedAt)) {
    const credited = new Set<string>();
    for (const person of hosts(game)) {
      const { key, rosterId } = who(person);
      if (credited.has(key)) continue;
      credited.add(key);
      const hosted = groups.get(key)?.hosted ?? [];
      hosted.push(game);
      groups.set(key, { person: { rosterId, name: person.name.trim() || 'Storyteller' }, hosted });
    }
  }
  const rows = Array.from(groups, ([key, { person, hosted }]): StorytellerStats => {
    const finalThree = hosted.filter((g) => g.players.some((p) => p.finalThree));
    const timed = hosted.filter((g) => Number.isFinite(g.duration));
    const hosting = timed.reduce((sum, g) => sum + g.duration!, 0);
    const good = hosted.filter((g) => g.winner === 'good').length;
    const sizes = hosted.map((g) => g.players.length);
    const scripts = new Map<string, number>();
    for (const game of hosted) scripts.set(game.scriptId, (scripts.get(game.scriptId) ?? 0) + 1);
    return {
      ...person,
      key,
      games: hosted.length,
      timed: timed.length,
      hosting: timed.length ? hosting : null,
      averageDuration: timed.length ? hosting / timed.length : null,
      playerTime:
        timed.length && timed.every((g) => g.playerTime !== null)
          ? timed.reduce((sum, g) => sum + g.playerTime!, 0)
          : null,
      averageSize: sizes.reduce((a, b) => a + b, 0) / hosted.length,
      largest: Math.max(...sizes),
      averageDays: hosted.reduce((sum, g) => sum + g.days, 0) / hosted.length,
      finalThree: finalThree.length,
      goodFromThree: finalThree.filter((g) => g.winner === 'good').length,
      good,
      evil: hosted.length - good,
      scripts: Array.from(scripts, ([id, count]) => ({
        id,
        count,
        ...(id.startsWith('custom-') && {
          customName: hosted.find((g) => g.scriptId === id)?.customName,
        }),
      })).sort((a, b) => b.count - a.count),
    };
  });
  // A shared session counts once in the overview, and in full on each host's row.
  const timed = knownGames.filter((g) => Number.isFinite(g.duration));
  return {
    rows,
    unknown: games.length - knownGames.length,
    known: knownGames.length,
    timed: timed.length,
    hosting: timed.length ? timed.reduce((sum, g) => sum + g.duration!, 0) : null,
    playerTime:
      !timed.length || timed.some((g) => g.playerTime === null)
        ? null
        : timed.reduce((sum, g) => sum + g.playerTime!, 0),
  };
}

/** Most wins in a row, and how the latest games went. */
function streaks(results: PlayerStats['results']): Pick<PlayerStats, 'bestStreak' | 'streak'> {
  let run = 0;
  let bestStreak = 0;
  for (const r of results) {
    run = r.won ? run + 1 : 0;
    bestStreak = Math.max(bestStreak, run);
  }
  const won = results[results.length - 1]?.won ?? false;
  let length = 0;
  for (let i = results.length - 1; i >= 0 && results[i]!.won === won; i--) length++;
  return { bestStreak, streak: { won, length } };
}

function counted(counts: ReadonlyMap<CharacterId, number>) {
  return [...counts]
    .map(([characterId, count]) => ({ characterId, count }))
    .sort((a, b) => b.count - a.count || a.characterId.localeCompare(b.characterId));
}

/** A gap this long between games starts a new game night. */
const NEW_NIGHT_GAP = 6 * 60 * 60 * 1000;

export const MIN_TREND_GAMES = 3;
export const ROLLING_GAMES = 10;
export type RateMode = 'rolling' | 'overall';

/** Each column is a group game in the filtered period. Only appearances advance
 * the player's window. A null rate leaves the chart blank before their first game. */
export function winRateHistory(stats: Stats, mode: RateMode) {
  if (stats.games.length < MIN_TREND_GAMES) return [];
  return stats.players
    .filter((p) => p.games >= MIN_TREND_GAMES)
    .map((player) => {
      let wins = 0;
      let played = 0;
      const missed = new Set<number>();
      const points = stats.games.map((game, index) => {
        if (player.results[played]?.gameId !== game.id) missed.add(index);
        while (player.results[played]?.gameId === game.id) {
          if (player.results[played]!.won) wins++;
          if (
            mode === 'rolling' &&
            played >= ROLLING_GAMES &&
            player.results[played - ROLLING_GAMES]!.won
          )
            wins--;
          played++;
        }
        if (!played) return null;
        return wins / (mode === 'rolling' ? Math.min(played, ROLLING_GAMES) : played);
      });
      return { player, points, missed };
    });
}

/** Games grouped into game nights, oldest first. */
export function gameNights(games: readonly PlayedGame[]): PlayedGame[][] {
  const nights: PlayedGame[][] = [];
  for (const game of [...games].sort((a, b) => a.endedAt - b.endedAt)) {
    const night = nights[nights.length - 1];
    const last = night?.[night.length - 1];
    if (night && last && game.endedAt - last.endedAt < NEW_NIGHT_GAP) night.push(game);
    else nights.push([game]);
  }
  return nights;
}
