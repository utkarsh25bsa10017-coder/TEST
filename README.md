# Paper Firm

The monitor of a trading bot that only practises. The bot trades SENSEX options at real prices, with practice money. Fixed
rules find each trade, and AI seats can shrink it or stop it. **The site cannot place an order, and nothing here is
investment advice.**

| Page | What it shows |
|---|---|
| Monitor | The next session's levels, and from the open on every check, trade and fault as it happens |
| Trades | Every signal, what each practice account did about it, and what the AI seats said |
| 30% test | Whether the rule could have made 30% a week in the tests |
| Ten algos | Ten day-trading methods tested on NIFTY futures. After costs, all ten lost money |
| Rules | How a trade happens, the fixed limits and the AI seats |

Anyone who has the address can see all of this. There is no sign-in yet.

## Run it

Use Node.js 24 or newer.

    npm install       # once
    npm run dev       # then open http://localhost:3000
    npm run check     # types, code style and tests

## How the live data gets here

The bot is not in this repository. It runs on its owner's Mac. Once a minute it sends its state to `/api/push`, signed with a
key that never leaves that Mac. `lib/signature.ts` holds the public half of the key, so the site takes messages from that Mac
and from nobody else. The newest state is kept in Vercel's Runtime Cache (`lib/shelf.ts`). There is no database and nothing to
set up. If the cache is ever emptied, the site shows `data/last.json` until the next message.

- `app/`: the pages, and in `app/api/` the answers behind the live data.
- `components/`: the tables and charts that the pages are made of.
- `lib/`: the code behind them: the clock, the checks, the log, the signature and the cache.
- `data/`: the test results, the practice run and the state at the time of publishing.
- `tests/`: the tests that `npm run check` runs.

## Where the data comes from

- The bot writes `data/evidence.json`, the test results, and `data/last.json` with `python -m firm.site --export web/data`.
- `data/rehearsal.json` holds the practice run. On 25 December 2026 the bot replayed 21 December, with that day's real prices
  and real AI answers. The option it would have bought had expired by then, so the next week's option stood in for it. That
  one was traded less, so one rule was eased: 10 lots in the last half hour were enough, instead of the usual 50. The file
  holds the index as distances from its open, and no option prices by the minute.
