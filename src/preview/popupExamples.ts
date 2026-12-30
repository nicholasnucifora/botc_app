import type { Tool } from './DayActions';
import type { Situations } from './sample';
import type { GameEvent } from '../engine/model/events';
import { dayTable } from './situations';

export type Example = {
  label: string;
  role: string;
  scene: Situations['day'];
  tool: Tool | 'seat';
  detail: string;
  nominations?: boolean;
  guest?: string;
  events?: GameEvent[];
};

export const cleared: Example[] = [
  {
    label: 'Virgin nominated',
    role: 'virgin',
    scene: 'virgin',
    tool: { kind: 'virgin', actorId: 'isla' },
    detail: 'Maya is a Townsfolk, Jade is an Outsider. Try Owen for a Spy ruling.',
    nominations: true,
  },
  {
    label: 'Virgin with Ventriloquist',
    role: 'ventriloquist',
    scene: 'busy',
    tool: { kind: 'virgin', actorId: 'isla', playerId: 'maya' },
    detail: 'Maya faces execution. Decide whether to spare her.',
    nominations: true,
  },
  {
    label: 'Execution',
    role: 'saint',
    scene: 'virgin',
    tool: { kind: 'execute' },
    detail: 'Choose Sam to check the Saint outcome.',
    nominations: true,
  },
  {
    label: 'Slayer shot',
    role: 'slayer',
    scene: 'heir',
    tool: { kind: 'slayer', actorId: 'felix' },
    detail: 'Felix can shoot Ella with a Scarlet Woman alive.',
  },
  {
    label: 'Duchess visitors',
    role: 'duchess',
    scene: 'busy',
    tool: 'duchess',
    detail: 'Collect volunteers and pick who gets a false clue.',
  },
  {
    label: 'Player details',
    role: 'investigator',
    scene: 'current',
    tool: 'seat',
    detail: 'Leo is dead and has used his vote.',
  },
  {
    label: 'Fabled & Loric',
    role: 'buddhist',
    scene: 'busy',
    tool: 'rules',
    detail: 'Review a change and its announcement.',
  },
  {
    label: 'Private goal',
    role: 'zenomancer',
    scene: 'busy',
    tool: 'goal',
    detail: 'Pick a player and write a secret goal.',
  },
];
export const reviewGroups: { group: string; examples: Example[] }[] = [
  {
    group: 'Updated',
    examples: [
      {
        label: 'Record nomination',
        role: 'flowergirl',
        scene: 'violets',
        tool: 'vote',
        detail: 'Have Theo nominate Sam and Ella vote. Check Town Crier and Flowergirl.',
        nominations: true,
      },
      {
        label: 'Savant visit',
        role: 'savant',
        scene: 'violets',
        tool: 'savant',
        detail: 'Try Maya for clues and anyone else for invented bluff ideas.',
      },
      {
        label: 'Juggler guesses',
        role: 'juggler',
        scene: 'violets',
        tool: 'juggler',
        detail: 'Try recording one guess, then all five.',
      },
      {
        label: 'Add Traveller',
        role: 'judge',
        scene: 'current',
        tool: 'join',
        detail: 'Choose a seat and a team. Try the private evil introduction.',
      },
    ],
  },
  {
    group: 'At the table',
    examples: [
      {
        label: 'Doomsayer call',
        role: 'doomsayer',
        scene: 'busy',
        tool: { kind: 'doomsayer' },
        detail: 'Pick a caller, then decide who dies. Try Owen for a registration choice.',
      },
      {
        label: 'Broke silence',
        role: 'hellslibrarian',
        scene: 'busy',
        tool: 'silence',
        detail: 'Leave a private consequence for the next night.',
      },
      {
        label: 'Fiddler contest',
        role: 'fiddler',
        scene: 'busy',
        tool: 'contest',
        detail: 'Record Ella’s secret opponent and count both votes. Try a tie.',
      },
      {
        label: 'Cursed nomination',
        role: 'witch',
        scene: 'violets',
        nominations: true,
        tool: { kind: 'witch', playerId: 'sam' },
        events: [
          {
            type: 'ReminderAdded',
            reminderId: 'curse',
            playerId: 'sam',
            sourcePlayerId: 'theo',
            sourceCharacterId: 'witch',
            label: 'Cursed',
            expires: 'dusk',
          },
        ],
        detail: 'Sam nominates while cursed by Theo.',
      },
      {
        label: 'Butcher nomination',
        role: 'butcher',
        scene: 'butcher',
        nominations: true,
        tool: 'vote',
        detail: 'After the first execution only Owen may nominate.',
      },
      {
        label: 'Final three',
        role: 'mayor',
        scene: 'final',
        nominations: true,
        tool: 'dusk',
        detail: 'End the day with Sam alive and nobody executed.',
      },
      {
        label: 'Klutz choice',
        role: 'klutz',
        scene: 'violets',
        tool: { kind: 'klutz', actorId: 'sam' },
        events: [
          { type: 'CharacterAssigned', playerId: 'sam', characterId: 'klutz' },
          { type: 'PlayerDied', playerId: 'sam', cause: 'other' },
        ],
        detail: 'Sam just died. Try choosing Ella or Jade.',
      },
      {
        label: 'Moonchild choice',
        role: 'moonchild',
        scene: 'moon',
        tool: { kind: 'moonchild', actorId: 'sam' },
        events: [
          { type: 'CharacterAssigned', playerId: 'sam', characterId: 'moonchild' },
          { type: 'PlayerDied', playerId: 'sam', cause: 'other' },
        ],
        detail: 'Sam just died. Choose a living player for tonight.',
      },
      {
        label: 'Someone died',
        role: 'scarletwoman',
        scene: 'heir',
        tool: { kind: 'death' },
        detail: 'Try Ella to see who takes over as Demon.',
      },
      {
        label: 'Someone left',
        role: 'imp',
        scene: 'current',
        tool: { kind: 'leave' },
        detail: 'Compare an ordinary departure with the Demon leaving.',
      },
    ],
  },
  {
    group: 'Travellers',
    examples: [
      {
        label: 'Matron swaps',
        role: 'matron',
        scene: 'current',
        guest: 'matron',
        tool: { kind: 'matron', actorId: 'ivy' },
        detail: 'Hand Ivy the phone to preview up to three swaps.',
      },
      {
        label: 'Beggar gift',
        role: 'beggar',
        scene: 'current',
        guest: 'beggar',
        tool: { kind: 'beggar', actorId: 'ivy' },
        detail: 'Compare Nina’s spare vote with Leo’s spent one.',
      },
      {
        label: 'Cacklejack',
        role: 'cacklejack',
        scene: 'current',
        guest: 'cacklejack',
        tool: { kind: 'cacklejack', actorId: 'ivy' },
        detail: 'Mark Ivy’s “Not Me” choice before dusk.',
      },
      {
        label: 'Gangster deal',
        role: 'gangster',
        scene: 'current',
        guest: 'gangster',
        tool: { kind: 'gangster', actorId: 'ivy', playerId: 'ivy' },
        detail: 'Which living neighbour agreed to the deal?',
      },
      {
        label: 'Judge ruling',
        role: 'judge',
        scene: 'current',
        nominations: true,
        guest: 'judge',
        tool: { kind: 'judge', actorId: 'ivy' },
        detail: 'Pick the nominee, then decide if the vote passes or fails.',
      },
      {
        label: 'Gunslinger shot',
        role: 'gunslinger',
        scene: 'current',
        nominations: true,
        guest: 'gunslinger',
        tool: { kind: 'gunslinger', actorId: 'ivy' },
        detail: 'After the first vote, choose someone who voted.',
      },
      {
        label: 'Gnome kill',
        role: 'gnome',
        scene: 'current',
        nominations: true,
        guest: 'gnome',
        tool: { kind: 'gnome', actorId: 'ivy' },
        events: [
          {
            type: 'ReminderAdded',
            reminderId: 'amigo',
            playerId: 'maya',
            sourcePlayerId: 'ivy',
            sourceCharacterId: 'gnome',
            label: 'Amigo',
            expires: 'never',
          },
        ],
        detail: 'Ivy spoke up before voting. Who nominated Maya?',
      },
      {
        label: 'Exile',
        role: 'voudon',
        scene: 'voudon',
        tool: { kind: 'exile' },
        detail: 'Check the support needed to exile Owen.',
      },
    ],
  },
];
export function popupTable(item: Example) {
  const changes: GameEvent[] = item.guest
    ? [
        { type: 'PlayerSeated', playerId: 'ivy', name: 'Ivy', seatIndex: 1 },
        { type: 'CharacterAssigned', playerId: 'ivy', characterId: item.guest },
        { type: 'TravellerAlignmentSet', playerId: 'ivy', alignment: 'good' },
      ]
    : [];
  return dayTable(item.scene, !!item.nominations, [...changes, ...(item.events ?? [])]);
}
