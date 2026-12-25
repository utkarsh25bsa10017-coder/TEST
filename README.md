# Paper Firm

This is the website of a trading bot that only practises. The bot trades SENSEX options at real prices, with practice money.
It is set up like a small firm: fixed rules find each trade, and AI seats, each with one job, can shrink it or stop it.
**The site cannot place an order, and nothing here is investment advice.**

| Page | What it shows |
|---|---|
| Today | One trading day, minute by minute: the index, what the firm did and its three practice accounts |
| Trades | Every signal, what each account did about it, and what the AI seats said |
| The firm | The 12 AI seats and 13 fixed rules, who reports to whom, and what each last said |
| 30% test | Whether the rule could have made 30% a week in the tests, with a slider for the size of the bets |
| Ten algos | Ten day-trading methods tested on NIFTY futures. After costs, all ten lost money |
| Sign in | The way to the live accounts. Until the bot is connected, it lists the steps for that |

## Who sees what

Visitors see the test results and one practice run, marked "Rehearsal". Live data needs the owner's password. SEBI, India's
market regulator, does not let exchanges and brokers pass live prices on to practice-trading sites
([circular of 24 May 2024](https://nsearchives.nseindia.com/content/circulars/COMP62283.pdf)), so this site does not show them
to the public.

## Run it

Use Node.js 24 or newer.

    npm install       # once
    npm run dev       # then open http://localhost:3000
    npm run check     # types, code style and tests

This works without a database. The site then shows what visitors see.

## How the pieces fit

The bot is not in this repository. It runs on its owner's Mac. While it runs, it sends its state to a small Redis database at
Upstash about once a minute. Vercel hosts this site, which reads the database and shows the live state only to someone who
has signed in.

- `app/`: the pages, and in `app/api/` the answers behind signing in and the live data.
- `components/`: the charts, tables and forms that the pages are made of.
- `lib/`: the code behind them: the wording, the sums, the password check and the database.
- `data/`: the test results and the practice run.
- `fonts/` and `public/`: the typeface with its licence, and the pattern under the header.
- `tests/`: the tests that `npm run check` runs.

## Connect the bot

The owner does this once:

1. In Vercel, open this project, choose Storage, and add Upstash Redis on the free plan. Connect it to this project.
2. Under Deployments, redeploy the newest one, so that the site gets the database's keys.
3. Under Storage, open the database, go to the `.env.local` tab, choose Show secret and then Copy Snippet.
4. On the Mac, in the bot's folder, run `./firm.sh --site` and choose a password of at least 8 characters.
5. Open the site and sign in with it.

The site reads two settings, `KV_REST_API_URL` and `KV_REST_API_TOKEN`. Vercel adds both in step 1. With them anyone can read
and change the database, so never put them in this repository.

For a new password, do steps 3 to 5 again. That also signs out every browser.

## Where the data comes from

- `data/evidence.json` holds the test results. The bot writes it from its saved tests, with
  `python -m firm.site --export web/data`.
- `data/rehearsal.json` holds the practice run. On 25 December 2026 the bot replayed 21 December, with that day's real prices
  and real AI answers. The option it would have bought had expired by then, so the next week's option stood in for it. That
  one was traded less, so one rule was eased: 10 lots in the last half hour were enough, instead of the usual 50. The file
  holds the index as distances from its open, the firm's own trades and what the AI seats said, but no option prices by the
  minute.

The typeface is Anek, used under the SIL Open Font License (`fonts/OFL.txt`).
