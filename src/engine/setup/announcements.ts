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
export const fiddlerAnnouncement = {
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
    'While at least four players are alive, each living player can publicly call for a death once per game. I choose someone on their team to die.',
  duchess:
    'Each day, agree on exactly three volunteers and tell me before dusk. Dead players can join. With any other number, nobody visits. That night I’ll wake each visitor separately. Two learn how many of the three are evil. One gets a wrong number.',
  ferryman: 'On the final day, everyone who’s dead gets their vote back.',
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
