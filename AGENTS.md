# BOTC Storyteller

Phone-first PWA that runs Blood on the Clocktower games for the Storyteller. Plan and roadmap: `docs/PLAN.md`. Rules specs: `docs/RULES_TROUBLE_BREWING.md`, `docs/RULES_SECTS_AND_VIOLETS.md` and `docs/RULES_BAD_MOON_RISING.md`.

These are the instructions for any AI agent working on this project. Codex reads this file, and Claude Code reads it through `CLAUDE.md`. When the owner settles something new (a preference, a rule), add it here.

## Automatically publish each completed change

After each completed change, including instruction updates, follow “Finishing a task” below. Run the checks, commit and push to this GitHub repo's `main` branch automatically, then verify the live deployment. The owner should be able to test without asking for a push or running Git themselves. A push to the test site alone is only an intermediate step.

## Who you're working for

- The owner is the Storyteller for a group of friends who play Blood on the Clocktower, and doesn't write code. You build; they test on an **Android** phone and direct.
- Explain things in plain words, without code terms: what changed for the people using the app, what you checked, and what you couldn't. Screenshots help.
- They often dictate long messages. Read them closely: the caveats are in there.
- A report can come from an older version, because a phone only updates when someone taps Update. If the current code already does the right thing, check the history (`git log`) and say so, rather than fixing it again.

## Commands

- `npm run dev`: dev server (`--host`, so a phone on the same Wi-Fi can open it)
- `npm run dev:api`: the API and a local copy of the database, which `npm run dev` passes `/api` to
- `npm run check`: typecheck + lint + tests. Run it before calling anything done.
- `npm run format:check`: the formatting check CI also runs. `npx prettier --write <files>` fixes it.
- `npm run sync-data`: re-download official character data, night order and icons from The Pandemonium Institute
- `npm run build`: production build into `dist/`
- `npm run reset-host-password -- "<host>" "<new password>"`: for a host who's forgotten theirs

## Sites and data

Hosting: Cloudflare Pages, connected to the private GitHub repo. Every push to `main` deploys to production, and every other branch gets a preview URL. GitHub Actions (`ci.yml`) runs the checks.

Database: Cloudflare D1 (`wrangler.toml`), with separate databases for production and for preview URLs. Change it with a new file in `migrations/`, applied before deploying: `npx wrangler d1 migrations apply botc-storyteller --remote`, and `npx wrangler d1 migrations apply botc-storyteller-preview --remote --env preview`.

- The live site, https://botc-storyteller.pages.dev, is the one the group uses, with their real players, games and stats. A push to `main` is live there within a few minutes: push once the checks pass, then confirm it's live (see "Finishing a task").
- The test site, https://cloud-hosts.botc-storyteller.pages.dev, follows the `cloud-hosts` branch. It and every other branch's preview link use the preview database, a copy of the group's data, so they're the place to try something out before it goes live.
- `wrangler` on the owner's PC is logged in to the right Cloudflare account. The production database (`botc-storyteller`) holds the group's real data: only ever change it by applying a migration, as above.

## Rules for working in this repo

- **`src/engine/` is pure TypeScript.** No React, storage or browser APIs (ESLint enforces this). All game rules live here; UI code never decides rules.
- **The event log is the source of truth.** State is always `replay(events)`. Never persist derived state. Once released, event shapes must stay backward compatible (add new event types or write a migration).
- **A game never waits for the network.** Everything saves on the device first (`LocalStore` in `src/app/persistence/db.ts`) and backs up in the background. All writes go through `LocalStore`, so its outbox sees them. Each host's data stays separate, and switching host reloads the app. See PLAN §2f. The one exception is moving a game to another host (`src/app/moveGame.ts`): it's saved there on the server first, and only then deleted here.
- **Locations stay separate.** Never offer or automatically copy players, photos, games, bags or settings when opening or creating a host. Keep device-only data separate too. The only transfer is an explicit Move on one finished game in Previous games.
- **Saved data can come from other devices, so treat it as untrusted.** Validate on the way out of storage, as `listFriends` and `readSavedGame` do.
- **A game's people are on its host's players list.** An event that notes someone (a `rosterId`, or a player's name in its text) needs a case in `withPeople` (`src/engine/history/people.ts`), or they'd be lost when the game is moved to another host.
- **Never invent Storyteller decisions.** Anything marked ★ in the rules doc (registration, Mayor bounce, starpass choice, false info for drunk or poisoned players) is asked in the UI, never auto-decided. Sober, healthy players get the true info suggested.
- **Night order comes from `src/data/official/nightsheet.json`**, never hand-written per script.
- **`src/data/official/` and `public/characters/` are generated** by `npm run sync-data`. Don't hand-edit them.
- **Rules changes need a source.** Update the rules doc with its source, then add a test. Every ⚠ in the doc should have a scenario test.
- Player mode (phone handed to a player) must never expose grimoire info or Storyteller navigation. See PLAN §2a. At night that includes who died tonight: show the circle as the player knows it (`asSeenBy`), not as it is.
- **Evil Travellers learn who the Demon is individually.** Only the Storyteller sees the list of Travellers. The player screen shows just the Demon, even after a reload. With several evil Travellers, show the Storyteller the list again afterward and offer Show again or confirmation before advancing.
- **The day comes in two parts: discussion, then nominations** (`state.nominationsOpen`), on every script. What only matters once nominations start (votes, nominating, executing, the Virgin, the Witch) stays out of the first part, and a character's day notes say which part they're for (`dayNoticesWhen`). Being able to do something at any time (the Slayer, breaking madness) means it's on offer in both.
- **The Bishop's private nominations reminder** says that only the Storyteller nominates and spells out which team they must nominate from today (evil for a good Bishop, good for an evil Bishop).
- **Fibbin** is optional once for the whole game. Prompt privately at eligible good players’ information steps, including daytime visits. Record the use with the answer, show who received it in the private grimoire, and stop prompting across all phases. Never disable the recipient’s ability.
- **Duchess** volunteers agree by day. Record everyone, including dead players and extra volunteers, and explain why only exactly three get a visit that night. Keep the Storyteller’s false recipient private. Wake each visitor separately, even if dead, drunk or poisoned.
- **Doomsayer** starts with the public caller in Things to watch or on their seat. Let the Storyteller choose a living player on the same team. Mark the caller’s one use for the game and show the day on their seat. Keep unrelated deaths separate.
- **Buddhist** counts the first two minutes inside each day's discussion. Show when veterans must listen, then cue them to speak and show the remaining time for everyone. Pausing or editing the total must never restart the two minutes.
- **Toymaker** needs a Do not attack choice on the Demon’s phone and a way to record a head shake. Track one required pass for the whole game across Demon changes. A failed attack never counts. Keep the record private to the Storyteller. Explain the two separate introductions and show all three bluffs to the Demon even in small games.
- **Spirit of Ivory** needs a concrete example of how someone can turn evil. Explain “extra” using the normal Demon and Minion count for this group. Announce the limit and keep the actual count in the private grimoire.
- **Before night one**, give the Storyteller one read-aloud section naming every Fabled and Loric in play and explaining its effect. Show it after handout and in setup review. Include public details only. For Deus ex Fiasco, correct private information privately and tell everyone a mistake was made and corrected without identifying the cause.
- **Deus ex Fiasco** is announced before play. Keep one private reminder in Things to watch during discussion and nominations and beside night information. Remind at dawn can defer the public admission. Hiding the reminder clears it for the rest of this game without removing the Fabled or changing any answers.
- **Angel** requires consenting protected players on the seated grimoire before night one. A bag carries only the Angel. No symbols on seats. When someone protected dies, let the Storyteller choose responsibility and a custom or suggested consequence, defer it or dismiss it. Keep notes private, editable and dismissible. Ask before changing any attack. Announce the end of protection before the final day's discussion only if a protected player is still alive.
- **Fabled & Loric** are grouped by when they help. During discussion, nominations and in the private night grimoire, offer only Fabled that can still be introduced and used. Omit setup choices entirely from the options. Keep existing rules available for reference. Before applying a change, show just the new announcements with the same public explanations as setup and separate, timely Storyteller instructions. Bring the relevant reminders into view. When preparing a bag or setting up a game, offer the full range by purpose. Give each optional character a short practical reason to choose it, with the exact ability behind Show abilities. Keep the Djinn automatic.
- **Zenomancer** needs a private note editor at dusk and from the private day and night grimoire. Choose a player on the circle, including dead players and Travellers. Let the Storyteller show a written goal or give it in person, judge success and give one true clue. Keep each handoff separate, preserve the current turn and hide all private notes on the public timer.
- **Tor** means private assignments in the grimoire, with no handout or re-roll even alongside Gardener. The Storyteller sees the full instructions. Player screens show only choices and clues, never the recipient’s character, alignment or an explanation that gives the ability away. Keep role changes private. Reveal the true character and team individually on a real death, even when drunk or poisoned.
- **Storm Catcher** requires a named good character from the public script under Fabled & Loric in both bag builders. Announce the character without revealing the deal. Give every evil player a separate first-night handoff showing all actual holders or that the character is absent. Keep protection on the current character, including duplicates, and mark it privately in the grimoire.
- **Pope** adds quantity controls to good tokens in both bag builders and a link back to them under Fabled & Loric. Keep copies through Random, dealing and night information. Mark eligible duplicate bluffs privately and never reveal which bluffs are repeated to the Demon.
- **Knaves** requires two different Storytellers for this game before the deal. Keep who lies and the optional once-only switch by mutual agreement at dusk private. Each player picks one Storyteller afresh for each ability clue, including daytime visits. Show the named instructions only to the hosts. Give both full credit for time and outcomes in Storyteller stats, counting the group game once.
- **Traveller counts** should make the final three obvious in the private grimoire and at dawn. Count the Demon and exclude both good and evil Travellers for the two-player win. Include living Travellers in the public execution minimum. Keep the true living count private if someone only appears dead. Explain the remaining numbers when evil wins.
- **God of Ug** only needs the opening explanation. Keep it out of Things to watch. **Hindu** interrupts play immediately for the first four actual deaths in order. The Storyteller chooses an available recommended Traveller. Keep the player’s seat and team. Show their new role privately and show only evil Travellers the Demon. Announce the new Traveller and ability publicly by day or at dawn, never the old role or team. Use living Traveller voting and win counts. Announce any optional early Demon succession rule before night one.
- **Bootlegger** lets the Storyteller extend a playable sheet for one game or prepared bag. Keep every base character. Choosing an additional character makes it a possible draw or bluff. Announce all additions, abilities, house rules and automatic jinxes regardless of the deal. Keep the public changes available in the guide. Save reusable house rules only at their own location. The Storyteller applies them at the table.
- **Gardener** uses the seated grimoire to assign characters by dragging tokens, then passes the phone clockwise from the Storyteller for private reveals. Preserve the exact assignments across reloads. No draw, spin, re-roll or individual draw preferences. Reserved Travellers stay with their owners. A Revolutionary pair still needs the same team and sees their assigned tokens in seat order. Keep an in-person option.
- **Revolutionary** needs two consenting neighbours chosen on the setup circle and announced before dealing. Keep their actual team private. Before either kind of deal, ask the Storyteller for Random, Good or Evil for the pair, with no default. Random follows the first eligible token. The pair’s choice overrides individual draw preferences and holds through re-rolls. Deal them first. Before handing over the phone, offer a separate Random or I’ll choose for the second matching character. With Random and Pass it on, the first partner passes straight to the second. Keep reserved Travellers with their owners. Ask privately before night one if they want to wake together or separately, remember it and let them change it in the private grimoire. Name the helper only for the Storyteller. They can see each other’s clues and decide together or separately. Waking solely to help never counts for the Chambermaid. The marks follow the people through seat changes. Show the pair’s one optional false registration beside relevant night notices until spent, then keep the record in the private grimoire. It applies to one check and never changes their actual team.
- **Fiddler** is called by the Storyteller at any time. Keep adding and announcing it separate from stopping play. Offer the contest during discussion and nominations, from the Demon’s private seat and throughout the night, including the first Demon briefing. Keep the choice secret until handback, then show just the two names in seat order. Everyone at the table can vote, even with a spent dead vote. Ignore abilities. Evil wins ties.
- **Hell’s Librarian** gets the usual opening announcement. Keep the public timer unchanged and omit standing daily reminders. The Storyteller can tap a player in the private day or night grimoire and choose Broke silence. Share Angel’s suggestions, custom notes, timing and dismissal. Allow separate decisions, including no consequence or deciding later. Confirm any death or change to a Demon attack.
- **Cacklejack** needs a private “Not Me” action throughout the day. If the mark was missed, check for the daytime choice at the night step before the Storyteller changes someone else's character.
- **Butcher** gets a named reminder right above End the day as well as Things to watch, only after the first execution while the extra nomination is possible. Keep the execution button usable for that second vote.
- **Judge** gets a separate action for blocking an execution in the bottom day controls. Ask whether the Judge forced a pass when recording an eligible execution.
- **Voudon** replaces the usual vote targets with who can vote throughout nominations, including while counting hands. Keep this out of Things to watch. Actual tallies and ties stay visible.
- **Gnome** needs an explicit amigo choice and public announcement before night one or when the Gnome joins. Keep their team private. Things to watch in nominations names both players and lets the Storyteller record a kill only if the Gnome speaks up before voting. Never prompt the Gnome.
- **Matron** keeps a reminder in both parts of the day. Let the player choose up to three consecutive swaps on the public circle. Preview each swap in order, then have the Storyteller hold to confirm the whole turn and update the grimoire.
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
- **Every character needs a full in-app guide**, including future additions, experimental characters, Travellers, Fabled and Loric. Keep the current script first. Search, pictures, scripts and example bags open the short summary first. Only a second, explicit tap opens the full page with practical instructions, a worked example, tricky cases and the character's official wiki link. Keep the guide usable offline. Test coverage against the whole official roster.
- **Djinn is automatic for a whole script.** Derive every jinx from both names appearing on the public sheet, never from the deal or a per-game toggle. Announce all applicable rules even when nobody drew the pair. Skip the announcement if none apply. Keep previews separate from the game. Implement supported interactions in the engine and leave registration and discretionary calls to the Storyteller.

## The Storyteller's info: suggest, never pick

- The app never decides for the Storyteller. Anything that's the Storyteller's choice in the rules (★ in the rules docs: registration, the Mayor's bounce, which Minion becomes the Demon, the Sweetheart's drunk, and so on) is asked, never decided for them.
- A sober, healthy player: the true info is suggested, and the Storyteller can change it. Spy and Recluse cases show every answer the rules allow, for the Storyteller to pick.
- A drunk or poisoned player: a clear warning, the truth shown "for reference only", and a few believable false answers suggested. Never pre-selected: the Storyteller always picks.
- Where the rules require false info (the Vortox, the Savant's false half, the Dreamer's wrong token): the true answer is greyed out, and the allowed false answers are suggested.
- Deaths: the app works them out, and the Storyteller confirms.
- Why: the owner wants new Storytellers to run a good game, and the app can't afford to get the rules wrong or quietly make things up.

## How the app should look and feel

Use the separate `/preview/` page to try visual changes on a few core screens before applying them across the app. Keep it isolated from real games, locations and preferences. Check light and dark side by side on desktop and individually on narrow phones. Let the owner try independent presets for Home, Bag, Day and Night, mix the artwork with any Home layout and see phone widths at actual size on desktop. Keep sample interactions usable, with shrouds for deaths and private reminders only inside the grimoire.

It's used at the table, on a phone, mid-game: every extra tap, list or bit of reading slows the game down.

- **Fewest taps.** Setup mirrors the table: deal at random, then drag people and characters into place. Dragging beats picking from a list. No rotate or ± seat buttons, and no ✕ buttons (hold to edit instead).
- **Players are picked on the circle**, never from a list of names, with anyone who can't be picked greyed out.
- **Show the grimoire wherever it helps a decision**, with the players who matter outlined in colour (the woken player, neighbours, the Demon, the red herring).
- **Pop-ups (bottom sheets), not new pages**, so the grimoire stays in view.
- **No screens that only confirm the obvious**: Undo is there for mistakes. The exceptions: permanently deleting something (a pop-up showing what goes, "Yes, delete it", then a 2-second hold), and anything that could spoil a game for whoever's holding the phone, which checks who they are first.
- **A choice that matters is asked outright** (Yes / No), never just left on show: something that's only on show looks already chosen.
- **Whoever's holding the phone may not be the Storyteller.** Ask "Who are you?" with nobody pre-picked, then a hold to confirm.
- **Characters to pick from are always tokens**, with a "Show abilities" button that's off by default, never a list of names in text. A choice fits on one screen with no scrolling, options and buttons together.
- **A name always has the player's photo to its left.** No "(seat 9)" unless two people share a name.
- **Spell out consequences**, worked out by the rules engine, never hand-written per character: "If Luca shoots Josh, **the game continues and Ed becomes the Imp**", one sentence per case. Only mention what's possible in this game (no Slayer in play, no Slayer line).
- **Key outcomes are bold and coloured**, so they can be skimmed: "the game continues" green, "the game ends and … wins" dark red, other big consequences amber.
- **Something rarely needed is a small text link** that says why it's there, not a button. Secondary things go out of the way. Two equally good options look equal (no coloured-in favourite). A recommendation is a small pill on the option, not a sentence of advice.
- **No button for the obvious, and no dotted, tap-to-explain or hover words** (hover means nothing on a phone). Explanations live in the Storyteller's guide (the ⓘ by Undo). Don't explain the obvious.
- **Only show what matters right now.** What's for nominations stays out of the discussion part of the day. Don't front-load reading: a drunk player's note comes at their step, not at dusk.
- **Steps go in the order things happen at the table**: a player is told what they are before they're given info for it.
- **By day the phone sits on the table as the timer**, in view of the players: anything that could give a character away stays hidden until asked for.
- **A detected win ends the game straight away** (Undo to go back).
- **To check one thing against another, put them side by side**, so a mistake stands out.
- **Stats uses the full desktop width.** Keep the script and date filters pinned. Follow player rankings with a separate Fun facts section. The win rate graph at the bottom uses one shared timeline of all filtered group games. Include players with at least three appearances, starting at their first appearance. Hold the rate flat across absences. Default to each player's last ten appearances, with an overall option. Tap a line or name to hide, tap a name to restore, or show all.
- **App updates** check while the app is visible, on return and when reconnecting. Keep a manual check and the running build on Home and About. An update must never reload a game automatically or appear during a player handoff. Check for newer releases when Update is tapped, even with a download waiting.
- **Stats opens on Players.** Keep Storytellers one tap away beside the page title with the same time and script filters. Compare games, hosting time, player-hours, average duration and size, good and evil wins, and games reaching the final three. Use the game's recorded Storyteller and flag games with nobody recorded.
- **A missing Storyteller on a finished game can be filled in once.** Show the choice in Game review only when missing. Ask who ran it and require a hold after showing their name and the permanent consequence. Keep the next game's Storyteller unchanged.
- **MVP is optional and can be decided later in Previous games.** Put it below the winner and reason. Leaving the question unanswered keeps both choices available. Only an explicit No MVP closes it without an award. The Storyteller can correct a decision. Guests only see the result. Include MVP counts and tied leaders in Stats.
- **Fabled and Loric in Game review** show who was affected and what happened in both the summary and the step-by-step replay. Record the actual answer, assignment or outcome where the app knows it. Keep drafts out and distinguish an assigned consequence from confirmed actions. Never invent a missing detail in an older game or a decision made away from the app.
- **Looking back is for skimming**: the picture first (who was who), then short lines with icons, and what matters in colour. The detailed way is optional, at the end.
- **"Random" fills in everything it can** (a random bag picks the Demon's bluffs too), keeping whatever was picked by hand.
- **Fortune Teller** offers Random first when picking a red herring for a bag or on the setup circle. Draw from the same good choices as a manual pick and leave the rest of the bag alone.
- **Give private, optional bag tips in both builders.** Flag combinations worth reconsidering and suggest a practical change using the current sheet. Keep a legal bag playable and leave all picks alone.
- **Show adjusted counts in both bag builders.** Mark Townsfolk and Outsider changes with signed numbers. Tapping either count (or hovering on desktop) explains the starting numbers, each character’s effect and the target. Keep the Sentinel choice private, respect it on Random and explain when the script runs out of distinct Outsiders.

## What's in scope

- Live: Trouble Brewing, Sects & Violets, Bad Moon Rising, every Traveller, the Fabled and Loric, and named custom sheets built only from the three editions. Leave experimental and homemade characters for later. Each location keeps its own sheets. Games and prepared bags keep their public character list. Use the official night order. Player sheets and printouts show the name, pictures, abilities and applicable jinxes without revealing the deal.
- **Keep the three existing scripts reliable as custom scripts expand.** Check each Fabled and Loric on all three in `src/engine/testing/scriptAudit.test.ts`. Pair game simulations with focused tests for the actual ruling. Flag table decisions and untested combinations in the overview.
- **Appearance** defaults to dark. Offer light in Settings on this device at this location. Private player handoffs stay dark. Use illustrated, ruled team sections on sheets, with two columns on wide screens and one on phones. Tap the team heading to choose tokens. Show over-target counts in red without blocking legal sheets.
- **Import and export** the public name, optional author and ordered role IDs. Accept Script Tool strings and BOTC Scripts objects. Save unsupported IDs in the location's library with a visible unplayable warning. Never silently drop them, run imported code or allow an incomplete sheet into bags, games or player links. Recheck against supported roles as the app grows.
- **Custom scripts** need real mixed lists as well as the full roster. Keep the [mixed sheet checks](docs/CUSTOM_SCRIPTS.md#mixed-sheet-checks) current. Run `npx tsx scripts/audit-sheets.ts` and `npx tsx scripts/audit-custom.ts` alongside focused interaction tests. Keep test sheets out of the group's locations.
- **Bad Moon Rising** has a [character-by-character checklist](docs/BAD_MOON_RISING_AUDIT.md). Keep it current when refining a ruling. Pair the affected scenario with the longer game checks in `npx tsx scripts/audit-bmr.ts` and report what changed as each group is checked.
- **Test every Traveller on every script.** Keep the full list available across scripts. Check mid-game arrivals, departures and role changes as well as setup. Exercise mixed character lists in the rules tests ahead of custom scripts.
- Day tracking is deliberately small. Record full nominations and hands only for scripts with the Flowergirl or Town Crier. Keep dead votes visible and correctable throughout the day on both circles. A gold token is available and a crossed token is spent. One click or tap shows the status and manual controls, with no roles on the public circle. Double-click or double-tap to toggle a manual vote. Counted hands and donations already spend the token.
- **Ferryman** asks the Storyteller to declare the final day, usually at dawn with three living players. Allow another day if appropriate. Name each recipient in a prominent read-aloud announcement and return the missing votes together once. No extra tokens or refunds of final-day votes.
- House rules the owner asked for, knowing they aren't official (don't argue them): Travellers drawn at random from the bag, and, set per player when seating, re-rolls (1 by default, at most 3) and making someone good or evil (they draw from that side while any is left).
- Players leaving early happens in this group: making them Travellers is how it's handled.
- The rules docs record each decision with its source, including the cases the wiki leaves open. Check there before changing how a character works.

## Testing tips

- `npm run check` is the typecheck, lint and tests. CI also checks formatting (`npm run format:check`), so run `npx prettier --write` on the files you change.
- To test a screen without clicking through setup, save a game straight into the browser's storage and reload. In the page, import modules by the URL found in `performance.getEntriesByType('resource')` (a plain `import('/src/...')` can load a second copy of a store), save the game with `putGame` from `src/app/persistence/db.ts`, set `localStorage['botc.navigation']` to `[{"name":"home"},{"name":"game","gameId":"<id>"}]`, remove `localStorage['botc.nightRunner']`, then reload. To start mid-night, replay the events, build the plan with `buildNightPlan(state, script, night)`, and add a `NightStepCompleted` for each step before the one you want.
- To fake a hold ("hold to continue"): `pointerdown` on the button, wait about 1.6 s, then `pointerup` on the button itself (or on `document.body` if the screen changed and it's gone). After a faked tap, wait 500 ms before a plain `.click()`: the app ignores the first click after a tap.
- Events faked from JavaScript miss real phone behaviour. For anything dragged, held, or that changes under a finger, drive headless Chrome with real touch events (DevTools protocol `Input.dispatchTouchEvent`, with touch emulation and mobile sizes on), scrolling the target into view first.
- Check narrow phones: after changing a header or a row in a card, look at it 360 px wide.
- Two phones on one computer: `http://localhost:5173` and `http://127.0.0.1:5173` keep separate storage (run `npm run dev:api` too).
- An automated browser can flip `document.hidden`, which hides the grimoire again: override it in test scripts.
- The dev server sometimes serves a half-written file ("does not provide an export named ..."): touch the file, or restart it. A new port is a new origin, so saved games start empty there.
- Gotchas: the BOTC wiki refuses `curl` (HTTP 418), so read it through a browser. Port 5173 may be taken by another program on the owner's PC. On Windows, Python writes CRLF line endings unless files are opened with `newline=''`. In Git Bash, set `MSYS_NO_PATHCONV=1` when passing `BASE_PATH=/x/`.

## Finishing a task: take it all the way

Before reporting success, verify that `git ls-remote origin refs/heads/main` matches the commit you pushed and that Cloudflare serves it. Include the GitHub commit link and live status in your reply. If a step is blocked, say which changes reached GitHub and which are live.

1. **Fix the cause, everywhere it applies.** Reproduce it first (with a test, or in the browser). Then fix it for every case it covers (every script, every character it could apply to), not just the one reported, with a test that fails without the fix.
2. **Check it.** `npm run check` passes, and the files you changed are formatted (`npx prettier --write`). A rules change has its source in the rules doc and a scenario test. A character added to a script has its guide entry. Anything you can see in the app has been tried in a browser at phone size, and in player mode too where it applies (which must never show grimoire info). Take screenshots of what changed.
3. **Commit it**, with a message that says in plain words what changed for the people using the app, then a few short points. Never commit passwords, keys or tokens.
4. **Push it to `main` as soon as the checks pass**: there's no need to ask. If the push is refused because `main` has moved on, pull with rebase, run the checks again, then push. Never force-push. If the change needs a database migration, apply it to both databases first (see "Sites and data"); if you can't, stop and tell the owner instead of pushing. For something risky (a database change, how saving or backups work), try it on the test site first: push to `cloud-hosts`, check it there, then push to `main`. If you can't push from where you're running, say so plainly, and what the owner needs to do (merge the pull request, say).
5. **Confirm it's live.** Cloudflare takes a couple of minutes. Then check that https://botc-storyteller.pages.dev serves the new version (the page's main `assets/index-*.js` file changes: look in it for some new text from your change), and that https://botc-storyteller.pages.dev/api/hosts still answers. If you can see GitHub Actions, check its run passed, and if it failed, fix it straight away.
6. **Tell the owner**, in plain words: what was wrong, what changed, what you checked and what you couldn't, with the screenshots. Say it's live, and that a phone gets it when someone taps Update.
7. **Write down anything new** the owner settled (a preference, a rule) in this file, and push that too.

## Reporting an issue

The owner reports issues like this. If something that matters is missing, ask rather than guess.

- **What I did:** the steps, e.g. "Bad Moon Rising, night 2, I gave the Apprentice the Grandmother's ability"
- **What happened:**
- **What I expected:**
- **Where:** which script and screen (setup, a night step, the day, the review), and the live or test site
- **Screenshot:** if possible

Then take it all the way, as in "Finishing a task".
