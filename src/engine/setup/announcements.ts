import { ferrymanDay } from '../day/nominations';
import { canAddExtra, canEndExtra } from './storytellerChoices';
import { withSupplement, extraAbilities, publicJinxLines } from './bootlegger';
import { getCharacter } from '../../data/characters';
import { scriptExtras } from './jinxes';
import type { CharacterDef } from '../../data/schema';
import type { Script } from '../../data/scripts';
import { ivoryAnnouncement } from '../characters/storyteller/spiritOfIvory';
import { listOf, note, type NotePart } from '../day/note';
import type { GameState } from '../model/state';

interface Announcement {
  character: CharacterDef;
  words: NotePart[];
  /** Instructions for the Storyteller, separate from the words everyone hears. */
  prompt?: string;
  rules?: string[];
}

/** Spoken from the Storyteller's perspective. Never read the private night instructions aloud. */
const fiddlerAnnouncement = {
  words:
    'If we run out of time or get stuck, I can call a final contest. Abilities stop. The Demon secretly chooses someone on the other team. Everyone, even the dead, votes. The winner’s team wins the game. Evil wins a tie.',
  prompt: 'If there’s a time limit, tell everyone when the game must end.',
};

const explanations: Readonly<Record<string, string>> = {
  angel:
    'Something bad might happen to whoever is most responsible for a protected player’s death.',
  buddhist:
    'Veterans, please listen in silence for the first two minutes of each day. That includes private chats.',
  deusexfiasco:
    'At least once this game, I’ll make a mistake, fix it and tell everyone I’ve fixed it.',
  djinn:
    'Our character sheet has special rules called jinxes. I’ll read them all, even for characters nobody drew.',
  doomsayer:
    'During the day, while at least four players are alive, each living player can publicly call for a death once per game. I choose someone on their team to die.',
  duchess:
    'Each day, agree on exactly three volunteers and tell me before dusk. Dead players can join. With any other number, nobody visits. That night I’ll wake each visitor separately. Two learn how many of the three are evil. One gets a wrong number.',
  ferryman:
    'At the start of the final day, dead players who spent their vote get it back. Nobody gets a second token.',
  fibbin: 'Once this game, one good player might receive false information.',
  fiddler: fiddlerAnnouncement.words,
  hellslibrarian: 'If you speak when I’ve asked for silence, something bad might happen to you.',
  revolutionary:
    'Once this game, I can make one of them appear to be a different character or on a different team, or both, to one ability.',
  sentinel: 'There might be one more or one fewer Outsider than usual.',
  toymaker:
    'The Demon may choose not to attack and must skip at least once this game. Minions and Demon learn who each other are. The Demon also learns three characters out of play.',
  bigwig:
    'If you’re nominated, choose someone to defend you. Until voting, only they can speak. They must try to convince us you’re good or they might die.',
  bootlegger: 'We’re playing with custom characters or rules.',
  gardener: 'I assign everyone’s character.',
  godofug:
    'Whoever wears the Ug hat votes twice but can only use one-syllable words. Slip up and you pass the hat on.',
  hindu:
    'The first four players to die immediately return as Travellers I choose. I’ll announce each new character. Their team stays the same and remains secret.',
  knaves:
    'For each ability clue, point to one of us. Only that Storyteller answers. One tells the truth and the other lies. We may swap secretly at dusk once. Rules and starting evil information are always accurate.',
  pope: 'Some good characters are in play more than once. They may also be Demon bluffs.',
  stormcatcher:
    'I’ll name a good character. If they’re in play, only execution can kill them, and evil players learn who they are.',
  tor: 'You won’t draw a token. Your ability works as usual. I’ll tell you your character and team privately when you die.',
  ventriloquist:
    'While you’re nominated, try to convince us you’re a character you haven’t claimed before. If you do, you might survive execution today.',
  zenomancer:
    'I’ll give one or more players a private goal, by day or at night. If I judge you’ve achieved yours, I’ll give you one true clue about the game.',
};

const prompts: Readonly<Record<string, string>> = {
  buddhist: 'Name the veterans this applies to.',
  fiddler: fiddlerAnnouncement.prompt,
  bootlegger: 'Explain the custom rules and characters.',
  revolutionary: 'Keep their team secret.',
  stormcatcher: 'Name the character. Keep the player and whether the character is in play secret.',
};

/** Review only net changes. A cancelled edit must never clear a reminder or start a contest. */
export function liveChanges(state: GameState, chosen: readonly string[]) {
  if (state.phase.kind === 'setup') return [];
  const night = state.phase.kind === 'night';
  const offer = !night && chosen.includes('ferryman') && ferrymanDay(state);
  const guidance: Record<string, string> = {
    fiddler: `${fiddlerAnnouncement.prompt} Choose Fiddler contest ${night ? 'in the grimoire' : 'under What happened today?'} only when you’re ready to end the game.`,
    doomsayer: `${night ? 'By day, use' : 'Use'} Doomsayer call. Pick the caller first, then choose who dies.`,
    hellslibrarian:
      'Ask for silence and say for how long. If someone speaks, tap their seat and choose Broke silence.',
    ferryman: night
      ? 'At dawn, decide if it’s the final day before returning any votes.'
      : offer
        ? 'If today is the final day, open Ferryman before voting. Votes spent today stay spent.'
        : 'No votes to return yet. Check again at dawn.',
  };
  const added = [...new Set(chosen)]
    .filter((id) => canAddExtra(state, id))
    .map((id) => ({
      character: getCharacter(id),
      event: { type: 'StorytellerCharacterAdded', characterId: id } as const,
      words: explanations[id] ?? getCharacter(id).ability,
      prompt: guidance[id],
      showDayNotes: !night && (id === 'doomsayer' || (id === 'ferryman' && !!offer)),
    }));
  const removed = state.storytellerCharacters
    .filter((id) => !chosen.includes(id) && canEndExtra(state, id))
    .map((id) => ({
      character: getCharacter(id),
      event: { type: 'StorytellerCharacterRemoved', characterId: id } as const,
      words: `${getCharacter(id).name} is no longer in play.`,
      showDayNotes: false,
      prompt:
        id === 'hellslibrarian' && state.librarianCases.length
          ? 'This clears the remaining silence reminders.'
          : id === 'duchess' && state.duchess?.visitorIds.length
            ? 'This clears the recorded volunteers.'
            : undefined,
    }));
  return [...removed, ...added];
}

export function openingAnnouncements(state: GameState, script: Script): Announcement[] {
  if (state.phase.kind !== 'setup') return [];
  script = withSupplement(script, state.bootlegger);
  return scriptExtras(script, state.storytellerCharacters).map((id) => {
    const character = getCharacter(id);
    let explanation = explanations[id] ?? character.ability;
    if (id === 'knaves' && state.knaves && state.storyteller)
      explanation = `${state.storyteller.name} and ${state.knaves.second.name} are your Storytellers. ${explanation}`;
    if (id === 'hindu' && state.storytellerCharacters.includes('tor'))
      explanation =
        'The first four players to die return immediately as Travellers on the same team. I’ll announce each return and keep the new character secret.';
    if (id === 'hindu')
      explanation += state.hinduSuccession
        ? ' If the Demon dies in those four, a living Minion takes over if possible. Otherwise good wins.'
        : ' If the Demon dies in those four, good wins.';
    if (id === 'stormcatcher' && state.stormCatcher)
      explanation = `The Storm Catcher favours the ${getCharacter(state.stormCatcher).name}. If in play, they can only die by execution. On the first night, evil players learn who they are or that they’re absent.`;
    if (id === 'spiritofivory') explanation = ivoryAnnouncement(state);
    if (id === 'toymaker' && state.storytellerCharacters.includes('pope'))
      explanation =
        'The Demon must skip at least one attack. Minions and Demon learn who each other are. The Demon also learns three bluffs.';
    if (id === 'toymaker' && state.storytellerCharacters.includes('tor'))
      explanation =
        'The Demon must skip at least one attack. Tor keeps everyone’s identity secret, so there are no introductions or bluffs.';
    const words =
      id === 'revolutionary' && state.revolutionaries
        ? note`${listOf(state.revolutionaries)} are on the same team. ${explanation}`
        : id === 'angel' && state.angelProtected.length
          ? note`I’m protecting ${listOf(state.angelProtected)}. ${explanation}`
          : [explanation];
    const announcement: Announcement = { character, words };
    if (prompts[id]) announcement.prompt = prompts[id];
    if (id === 'stormcatcher' && state.stormCatcher)
      announcement.prompt = 'Keep who holds it and whether it’s in play secret.';
    if (
      id === 'bootlegger' &&
      state.bootlegger &&
      (state.bootlegger.characterIds.length || state.bootlegger.rules.length)
    ) {
      const { characterIds, rules } = state.bootlegger;
      announcement.words = [
        characterIds.length
          ? 'These extra characters are possible. Anyone can bluff as one.' +
            (rules.length ? ' We also have house rules tonight.' : '')
          : 'Here are the house rules for this game.',
      ];
      announcement.rules = [...extraAbilities(state.bootlegger), ...rules];
      delete announcement.prompt;
    }
    if (id === 'djinn') {
      announcement.rules = publicJinxLines(script);
    }
    return announcement;
  });
}
