import type { Tool } from './DayActions';
import type { Situations } from './sample';
import type { GameEvent } from '../engine/model/events';
import { dayTable } from './situations';

type DayExample = {
  label: string;
  role: string;
  scene: Situations['day'];
  tool: Tool | 'seat';
  detail: string;
  nominations?: boolean;
  guest?: string;
  events?: GameEvent[];
};

export type Special =
  | 'protection'
  | 'pair'
  | 'hosts'
  | 'favourite'
  | 'amigo'
  | 'angel'
  | 'registration'
  | 'librarian'
  | 'character';
type SpecialExample = {
  label: string;
  role: string;
  detail: string;
  tool: 'special';
  sample: Special;
  group: 'Before play' | 'During play';
};
export type Example = DayExample | SpecialExample;
const examples: Example[] = [
  {
    label: 'Broke silence',
    role: 'hellslibrarian',
    scene: 'busy',
    tool: 'silence',
    detail: 'Leave a private consequence for the next night.',
  },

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

  {
    label: 'Doomsayer call',
    role: 'doomsayer',
    scene: 'busy',
    tool: { kind: 'doomsayer' },
    events: [{ type: 'CharacterAssigned', playerId: 'sam', characterId: 'recluse' }],
    detail: 'Try Felix or Ella. Owen is the Spy and Sam is the Recluse.',
  },
  {
    label: 'Fiddler contest',
    role: 'fiddler',
    scene: 'busy',
    tool: 'contest',
    detail: 'Record Ella’s secret opponent and count both votes. Try a tie.',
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
    detail: 'Ivy is the Gnome. Maya is her amigo. Try recording a kill before voting.',
  },
  {
    label: 'Exile',
    role: 'voudon',
    scene: 'voudon',
    tool: { kind: 'exile' },
    detail: 'Check the support needed to exile Owen.',
  },
  {
    label: 'Scapegoat replacement',
    role: 'scapegoat',
    scene: 'current',
    guest: 'scapegoat',
    nominations: true,
    tool: { kind: 'execute', playerId: 'maya' },
    detail: 'Choose whether Ivy takes Maya’s place at the execution.',
  },
  {
    label: 'Fool survives execution',
    role: 'fool',
    scene: 'moon',
    nominations: true,
    tool: { kind: 'execute', playerId: 'felix' },
    detail: 'Felix still has his first save. Check what ends the day.',
  },
  {
    label: 'Mayor at final three',
    role: 'mayor',
    scene: 'final',
    nominations: true,
    tool: 'dusk',
    detail: 'End the day without an execution while Sam is alive.',
  },
  {
    tool: 'special',
    group: 'Before play',
    sample: 'protection',
    role: 'angel',
    label: 'Angel protection',
    detail: 'Choose the newcomers who agreed to protection.',
  },
  {
    tool: 'special',
    group: 'Before play',
    sample: 'pair',
    role: 'revolutionary',
    label: 'Revolutionary pair',
    detail: 'Pick two consenting neighbours before the draw.',
  },
  {
    tool: 'special',
    group: 'Before play',
    sample: 'hosts',
    role: 'knaves',
    label: 'Knaves setup',
    detail: 'Choose a second Storyteller and decide who lies.',
  },
  {
    tool: 'special',
    group: 'Before play',
    sample: 'favourite',
    role: 'stormcatcher',
    label: 'Storm Catcher',
    detail: 'Name a good character without revealing the deal.',
  },
  {
    tool: 'special',
    group: 'During play',
    sample: 'amigo',
    role: 'gnome',
    label: 'Gnome’s amigo',
    detail: 'Ivy just joined. Choose and announce the pair.',
  },
  {
    tool: 'special',
    group: 'During play',
    sample: 'angel',
    role: 'angel',
    label: 'Angel consequence',
    detail: 'Maya died under protection. Decide who was responsible.',
  },
  {
    tool: 'special',
    group: 'During play',
    sample: 'registration',
    role: 'revolutionary',
    label: 'False registration',
    detail: 'Change what one check sees for Felix or Jade.',
  },
  {
    tool: 'special',
    group: 'During play',
    sample: 'librarian',
    role: 'hellslibrarian',
    label: 'Hell’s Librarian death',
    detail: 'Check the result before confirming a death for breaking silence.',
  },
  {
    tool: 'special',
    group: 'During play',
    sample: 'character',
    role: 'cacklejack',
    label: 'New character',
    detail: 'Resolve the Cacklejack at night. Try the Drunk for a second choice.',
  },
];
// New examples stay in review until expressly cleared. Approve variants
// individually, even when they share a day action.
const approved = new Set([
  'Virgin nominated',
  'Add Traveller',
  'Doomsayer call',
  'Matron swaps',
  'Gnome kill',
  'Broke silence',
  'Savant visit',
  'Scapegoat replacement',
  'Fool survives execution',
  'Mayor at final three',
  'Virgin with Ventriloquist',
  'Execution',
  'Slayer shot',
  'Duchess visitors',
  'Player details',
  'Fabled & Loric',
  'Private goal',
  'Juggler guesses',
  'Fiddler contest',
  'Klutz choice',
  'Moonchild choice',
  'Someone died',
  'Someone left',
  'Beggar gift',
  'Cacklejack',
  'Gangster deal',
  'Judge ruling',
  'Gunslinger shot',
  'Exile',
]);
export const cleared = examples.filter((x) => approved.has(x.label));
export const reviewGroups = ['Updated', 'Before play', 'During play']
  .map((group) => ({
    group,
    examples: examples.filter(
      (x) => !approved.has(x.label) && (x.tool === 'special' ? x.group : 'Updated') === group,
    ),
  }))
  .filter((section) => section.examples.length);
export function popupTable(item: DayExample) {
  const changes: GameEvent[] = item.guest
    ? [
        { type: 'PlayerSeated', playerId: 'ivy', name: 'Ivy', seatIndex: 1 },
        { type: 'CharacterAssigned', playerId: 'ivy', characterId: item.guest },
        { type: 'TravellerAlignmentSet', playerId: 'ivy', alignment: 'good' },
      ]
    : [];
  return dayTable(item.scene, !!item.nominations, [...changes, ...(item.events ?? [])]);
}
