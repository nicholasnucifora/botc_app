import { useState } from 'react';
import { SpecialPopup } from './SpecialPopup';
import { DayTool } from './DayActions';
import { SeatInfo } from './Day';
import { Panel } from './Controls';
import { Art } from './People';
import { Icon } from './Art';
import type { NightControls } from './NightTools';
import { cleared, reviewGroups, popupTable, type Example } from './popupExamples';

export function Popups({
  width,
  light,
  share,
}: {
  width: number;
  light: boolean;
  share: NightControls['share'];
}) {
  const [archive, view] = useState(!reviewGroups.length);
  const samples = archive ? [{ group: 'Cleared', examples: cleared }] : reviewGroups;
  const [active, open] = useState<Example | null>(null);
  const close = () => open(null);
  const table = active && active.tool !== 'special' && popupTable(active);
  return (
    <div className="gallery">
      <h1>Pop-ups</h1>
      {reviewGroups.length > 0 && (
        <div className="gallery-filter">
          <button aria-pressed={!archive} onClick={() => view(false)}>
            To review · {reviewGroups.flatMap((g) => g.examples).length}
          </button>
          <button aria-pressed={archive} onClick={() => view(true)}>
            Cleared · {cleared.length}
          </button>
        </div>
      )}
      <p>Each example starts fresh. Nothing here changes a game.</p>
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
      {active && (
        <Panel width={width} light={light} done={close} title={active.label} closeLabel="Cancel">
          {active.tool === 'special' ? (
            <SpecialPopup sample={active.sample} done={close} />
          ) : (
            table &&
            (active.tool === 'seat' ? (
              <SeatInfo
                table={table}
                privateView
                index={table.seats.findIndex((p) => p.id === 'leo')}
                record={close}
              />
            ) : (
              <DayTool table={table} tool={active.tool} record={close} share={share} privateView />
            ))
          )}
        </Panel>
      )}
    </div>
  );
}
