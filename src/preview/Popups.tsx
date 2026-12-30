import { useState } from 'react';
import { DayTool, type Tool } from './DayActions';
import { SeatInfo } from './Day';
import { Panel } from './Controls';
import { Art } from './People';
import { Icon } from './Art';
import type { Situations } from './sample';
import { dayTable } from './situations';

type Example = {
  label: string;
  role: string;
  scene: Situations['day'];
  tool: Tool | 'seat';
  detail: string;
  nominations?: boolean;
};
const samples: { group: string; examples: Example[] }[] = [
  {
    group: 'Nominations',
    examples: [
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
        label: 'Record nomination',
        role: 'flowergirl',
        scene: 'violets',
        tool: 'vote',
        detail: 'Track who nominates and who raises a hand.',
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
    ],
  },
  {
    group: 'Day actions',
    examples: [
      {
        label: 'Slayer shot',
        role: 'slayer',
        scene: 'heir',
        tool: { kind: 'slayer', actorId: 'felix' },
        detail: 'Felix can shoot Ella with a Scarlet Woman alive.',
      },
      {
        label: 'Savant visit',
        role: 'savant',
        scene: 'violets',
        tool: 'savant',
        detail: 'Maya visits for clues. Theo visits to bluff.',
      },
      {
        label: 'Juggler guesses',
        role: 'juggler',
        scene: 'violets',
        tool: 'juggler',
        detail: 'Try recording one guess, then all five.',
      },
      {
        label: 'Duchess visitors',
        role: 'duchess',
        scene: 'busy',
        tool: 'duchess',
        detail: 'Collect volunteers and pick who gets a false clue.',
      },
    ],
  },
  {
    group: 'Around the table',
    examples: [
      {
        label: 'Player details',
        role: 'investigator',
        scene: 'current',
        tool: 'seat',
        detail: 'Leo is dead and has used his vote.',
      },
      {
        label: 'Add Traveller',
        role: 'judge',
        scene: 'current',
        tool: 'join',
        detail: 'Choose a Traveller, a seat and an alignment.',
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
    ],
  },
];

// Reuse the actual preview controls. Each opening gets its own fictional situation.
export function Popups({
  width,
  light,
  layout,
}: {
  width: number;
  light: boolean;
  layout: number;
}) {
  const [active, open] = useState<Example | null>(null);
  const close = () => open(null);
  const table = active && dayTable(active.scene, !!active.nominations);
  return (
    <div className="gallery">
      <h1>Pop-ups</h1>
      <p>Try a decision. Each example starts fresh and leaves your game alone.</p>
      {samples.map(({ group, examples }) => (
        <section key={group}>
          <h2 className="rule">{group}</h2>
          <div>
            {examples.map((item) => (
              <button key={item.label} onClick={() => open(item)}>
                <Art id={item.role} />
                <span>
                  <strong>{item.label}</strong>
                  <small>{item.detail}</small>
                </span>
                <Icon name="next" size={16} />
              </button>
            ))}
          </div>
        </section>
      ))}
      {active && table && (
        <Panel
          width={width}
          light={light}
          done={close}
          title={active.label}
          variant={layout}
          emblem={layout === 2 ? <Art id={active.role} /> : null}
          closeLabel="Cancel"
        >
          {active.tool === 'seat' ? (
            <SeatInfo
              table={table}
              privateView
              index={table.seats.findIndex((p) => p.id === 'leo')}
              record={close}
            />
          ) : (
            <DayTool table={table} tool={active.tool} record={close} />
          )}
        </Panel>
      )}
    </div>
  );
}
