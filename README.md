# BOTC Storyteller

An unofficial Storyteller companion for [Blood on the Clocktower](https://bloodontheclocktower.com): set up the grimoire on your phone, then get stepped through every night in the official order. Before each step it reminds you who's poisoned, drunk or protected. You can hand the phone to the woken player so they make their own choice.

- **Plan & roadmap:** [docs/PLAN.md](docs/PLAN.md)
- **Rules spec:** [docs/RULES_TROUBLE_BREWING.md](docs/RULES_TROUBLE_BREWING.md)

## Development

Requires Node 22+.

```bash
npm install
npm run dev      # open the printed Network URL on your phone (same Wi-Fi)
npm run dev:api  # the API and a local database, for anything to do with hosts or backing up
npm run check    # typecheck, lint, tests
```

## Credits

Character names, abilities, night order and artwork © The Pandemonium Institute, used under the [Community Created Content Policy](https://bloodontheclocktower.com/pages/community-created-content-policy). Blood on the Clocktower is a trademark of Steven Medway and The Pandemonium Institute. This project is not affiliated with or endorsed by them.
