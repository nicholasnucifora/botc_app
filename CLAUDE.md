# BOTC Storyteller

Phone-first PWA that runs Blood on the Clocktower games for the Storyteller. Plan and roadmap: `docs/PLAN.md`. Rules spec: `docs/RULES_TROUBLE_BREWING.md`.

## Commands

- `npm run dev`: dev server (`--host`, so a phone on the same Wi-Fi can open it)
- `npm run check`: typecheck + lint + tests. Run it before calling anything done.
- `npm run sync-data`: re-download official character data, night order and icons from The Pandemonium Institute
- `npm run build`: production build into `dist/`

Hosting: Cloudflare Pages, connected to the private GitHub repo. Every push to `main` deploys to production, and every other branch gets a preview URL. GitHub Actions (`ci.yml`) runs the checks.

## Rules for working in this repo

- **`src/engine/` is pure TypeScript.** No React, storage or browser APIs (ESLint enforces this). All game rules live here; UI code never decides rules.
- **The event log is the source of truth.** State is always `replay(events)`. Never persist derived state. Once released, event shapes must stay backward compatible (add new event types or write a migration).
- **Never invent Storyteller decisions.** Anything marked ★ in the rules doc (registration, Mayor bounce, starpass choice, false info for drunk or poisoned players) is asked in the UI, never auto-decided. Sober, healthy players get the true info suggested.
- **Night order comes from `src/data/official/nightsheet.json`**, never hand-written per script.
- **`src/data/official/` and `public/characters/` are generated** by `npm run sync-data`. Don't hand-edit them.
- **Rules changes need a source.** Update the rules doc with its source, then add a test. Every ⚠ in the doc should have a scenario test.
- Player mode (phone handed to a player) must never expose grimoire info or Storyteller navigation. See PLAN §2a.
- Never publish to an app store (the Community Created Content Policy forbids it). Keep the About screen attribution and CCC logo.
