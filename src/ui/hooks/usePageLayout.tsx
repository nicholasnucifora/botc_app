import { useState } from 'react';
import { useRedesign } from '../redesign';

const names = {
  locations: ['Vigil', 'Ledger', 'Rose'],
  join: ['Vigil', 'Ledger', 'Rose'],
  players: ['Register', 'Portraits', 'Roll call'],
  stats: ['Overview', 'Standings', 'Trends', 'Records'],
};
type Page = keyof typeof names;

// Keep comparison preferences separate from shared settings and game data.
export function usePageLayout(page: Page) {
  const modern = useRedesign();
  const key = 'grim-hour-layout.' + page;
  const [layout, set] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved && names[page].includes(saved)) return saved;
    } catch {
      /* Session only. */
    }
    return names[page][0]!;
  });
  return {
    modern,
    layout: modern ? layout : undefined,
    picker: modern && (
      <div className="layout-choices" role="group" aria-label="Layout">
        {names[page].map((name, i) => (
          <button
            type="button"
            key={name}
            aria-label={name}
            aria-pressed={layout === name}
            onClick={() => {
              set(name);
              try {
                localStorage.setItem(key, name);
              } catch {
                /* Session only. */
              }
            }}
          >
            <span aria-hidden="true">{'ABCD'[i]}</span>
            {name}
          </button>
        ))}
      </div>
    ),
  };
}
