# BOTC Storyteller

Phone-first PWA that runs Blood on the Clocktower games for the Storyteller. Plan and roadmap: `docs/PLAN.md`. Rules spec: `docs/RULES_TROUBLE_BREWING.md`.

## Commands

- `npm run dev`: dev server (`--host`, so a phone on the same Wi-Fi can open it)
- `npm run dev:api`: the API and a local copy of the database, which `npm run dev` passes `/api` to
- `npm run check`: typecheck + lint + tests. Run it before calling anything done.
- `npm run sync-data`: re-download official character data, night order and icons from The Pandemonium Institute
- `npm run build`: production build into `dist/`
- `npm run reset-host-password -- "<host>" "<new password>"`: for a host who's forgotten theirs

Hosting: Cloudflare Pages, connected to the private GitHub repo. Every push to `main` deploys to production, and every other branch gets a preview URL. GitHub Actions (`ci.yml`) runs the checks.

Database: Cloudflare D1 (`wrangler.toml`), with separate databases for production and for preview URLs. Change it with a new file in `migrations/`, applied before deploying: `npx wrangler d1 migrations apply botc-storyteller --remote`, and `npx wrangler d1 migrations apply botc-storyteller-preview --remote --env preview`.

## Rules for working in this repo

- **`src/engine/` is pure TypeScript.** No React, storage or browser APIs (ESLint enforces this). All game rules live here; UI code never decides rules.
- **The event log is the source of truth.** State is always `replay(events)`. Never persist derived state. Once released, event shapes must stay backward compatible (add new event types or write a migration).
- **A game never waits for the network.** Everything saves on the device first (`LocalStore` in `src/app/persistence/db.ts`) and backs up in the background. All writes go through `LocalStore`, so its outbox sees them. Each host's data stays separate, and switching host reloads the app. See PLAN §2f. The one exception is moving a game to another host (`src/app/moveGame.ts`): it's saved there on the server first, and only then deleted here.
- **Saved data can come from other devices, so treat it as untrusted.** Validate on the way out of storage, as `listFriends` and `readSavedGame` do.
- **A game's people are on its host's players list.** An event that notes someone (a `rosterId`, or a player's name in its text) needs a case in `withPeople` (`src/engine/history/people.ts`), or they'd be lost when the game is moved to another host.
- **Never invent Storyteller decisions.** Anything marked ★ in the rules doc (registration, Mayor bounce, starpass choice, false info for drunk or poisoned players) is asked in the UI, never auto-decided. Sober, healthy players get the true info suggested.
- **Night order comes from `src/data/official/nightsheet.json`**, never hand-written per script.
- **`src/data/official/` and `public/characters/` are generated** by `npm run sync-data`. Don't hand-edit them.
- **Rules changes need a source.** Update the rules doc with its source, then add a test. Every ⚠ in the doc should have a scenario test.
- Player mode (phone handed to a player) must never expose grimoire info or Storyteller navigation. See PLAN §2a. At night that includes who died tonight: show the circle as the player knows it (`asSeenBy`), not as it is.
- **The day comes in two parts: discussion, then nominations** (`state.nominationsOpen`), on every script. What only matters once nominations start (votes, nominating, executing, the Virgin, the Witch) stays out of the first part, and a character's day notes say which part they're for (`dayNoticesWhen`). Being able to do something at any time (the Slayer, breaking madness) means it's on offer in both.
- **With the grimoire hidden on the Day screen, show only what the whole table knows** (names, who's dead, nominations, votes, the Juggler's guesses), and nothing that differs depending on who's in play. Buttons for a script's characters show whoever's in play, so they give nothing away.
- **Someone looking at a host without its password only ever gets finished games and the players list**: never a game still being played (it shows who's who), a prepared bag or the settings. The only thing they can change is the players list's RSVPs and photos (who's coming, what someone looks like), for players already on it: never names, never adding or removing anyone, nothing else. The server decides all this (`viewHost` and `updatePlayers` in `server/api.ts`), not the app, and every other screen that changes something is out of reach (`viewingOnly()`).
- **What's in a prepared bag is only for whoever made it**, because seeing it spoils a game. Show what's in one only through `bagsOf`, and only once the person has said who they are and held to confirm it, every time. Anyone can see who has bags ready for how many players (`bagMakers`), never what's in them. Another Storyteller can use someone else's bag (`othersBags`) but never sees inside it before it's in their game, and if whoever made it is playing, they hold past a warning first.
- **Several people use this at once**, on their own phones or sharing one: someone hosting, others making bags or signing up for the next game. Making a bag always asks "Who are you?" (`useMeChoice` only points out who it was last time on that phone, and is never backed up) and never changes who's storytelling. A phone only tidies up after the games it's running itself (`settle`): another phone's game might not be here yet, or not as it is now.
- **Who each Traveller's for is always asked** (`TravellerPlanned`): someone in particular (they have to leave early, say) or someone at random. A missing answer means nobody's said yet, never "at random". One that's been given to someone is theirs wherever they sit, and nobody else can draw it (`travellerGivenTo`). Everyone's told who the Travellers are, but never which side they're on.
- **A choice that matters is asked outright**, never just left on show: something that's only displayed looks like it's already chosen. Whether to use a prepared bag is a Yes or No before the characters (`BagQuestion`).
- **Who's storytelling the next game is shared with the group** (`useStoryteller`, kept in the host's settings), and can be nobody yet ("Unknown: someone needs to sign up"). The players list is shared too: it's who's coming (an RSVP list), and it's only cleared when someone says they've finished playing, never after each game.
- **Each game notes who's storytelling it** (`StorytellerSet`, when it's created and again at Start night 1), and who made its prepared bag. From setup on, show those (`useGameStoryteller`, `useGameStorytellerName`), never whoever has signed up for the next game (`useStoryteller`).
- Never publish to an app store (the Community Created Content Policy forbids it). Keep the About screen attribution and CCC logo.
- **The Storyteller's guide (`src/data/guide/`) is in our own words**, never copied from the wiki or rulebook, and agrees with the rules docs. A character added to a script needs an entry in `characters/` (what it means, how to run it, the tricky cases: a test checks), and example bags must stay legal (a test checks). Add tricky cases there as they come up in play. No dotted or hover-to-explain words in the app: explanations live in the guide.
