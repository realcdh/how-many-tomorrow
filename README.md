# How Many Tomorrow

A food-stall or small-bakery owner types how many are left at closing time, and the page says how many to make tomorrow.

Live: https://realcdh.github.io/how-many-tomorrow/

![First screen: make 26 on Sunday 8 November](screenshot.png)

## Try it in one minute

1. Open the page. It shows 26 for Sunday (an example built from a Stuttgart restaurant's koefte sales).
2. Under "how many are left?" type 0 and press "Save the day". 26 becomes 32 for Monday (with 9 left it would be 30).
3. Scroll to "Check it on recorded sales" and press "Replay". It compares the page with the two simple rules below, at the price and ingredient cost you entered.
4. Press "Run all series". The page runs its own code over all 122 recorded sales series and prints the table under "How it did" in front of you.

## Run it

    python3 -m http.server

Open the printed address. Nothing to install, no build step, no server of mine.

| What | Command |
|---|---|
| Unit tests, 114 cases | `node --test tests/core.test.mjs` |
| Every row of the table below, from the shipped records | `node --test tests/table.test.mjs` |
| The same replays printed, about a minute | `node tools/replay_all.mjs` |
| The page itself, phone and desktop size (Playwright with Chromium) | `python3 tests/browser.py` |

Every push runs all of these: [Actions](https://github.com/realcdh/how-many-tomorrow/actions/workflows/tests.yml).

## How it decides

1. Each day's demand is what you sold. A sold-out day is counted as 1.35 times sales, because more people may have come.
2. It learns how each weekday differs from the days around it.
3. It takes a usual day from your records, with recent days counting more (the weight halves every 7 records).
4. It adds a safety factor from how far off recent days were. A higher margin picks a higher factor, because running out costs you more.
5. Usual day × weekday × safety, rounded, at least 1.

It looks at the last 56 open days and answers from the first one. With no record it asks for your usual number. After one day of 40 made and none left, at price 10 and ingredients 7, it says 51: 40 × 1.35 = 54, no weekday pattern yet, safety 0.95. Until 28 days are saved it shows how many days the number rests on.

## How it did

The constants were chosen on two bakeries, frozen, and then run on three datasets not used for choosing. These are replays of recorded sales, not a trial in a shop.

The records are in `data/replay.json` and the replays are the page's own code: `node --test tests/table.test.mjs` re-derives every number below, and "Run all series" on the page does the same in a browser. The same 1,464 replays were also run by a separate Python implementation (kept with the write-up, outside this repo); all 7,320 totals — batches made, sold, left over, missed sales, sold-out days — came out equal.

Median change in the cost of mistakes (negative = this tool costs less) against two simple rules, and leftovers with the 7-day average as 100. Margin is price minus ingredients, as a share of the price.

- 7-day average: mean sales of the last seven open days, plus 20 % if the last one sold out.
- Same weekday, last 4: mean sales of the last four same weekdays, plus 20 % if the last of them sold out.

| Dataset (sales series) | Period | vs 7-day, 30 % / 50 % margin | vs same weekday, 30 % / 50 % | Leftovers, 30 % / 50 % |
|---|---|---|---|---|
| Bakery chain, 35 stores, ddop (102) | from day 29 | −20.5 % / −18.2 % | −10.2 % / −2.1 % | 64 / 122 |
| Restaurant, Stuttgart, ddop (7) | from day 29 | −13.1 % / −16.3 % | −7.2 % / −5.1 % | 85 / 164 |
| Fresh-food stores, China, FreshRetailNet-50K (13) | from day 29 | +0.3 % / −9.6 % | −4.5 % / −12.8 % | 103 / 228 |
| Bakery chain | days 3–28 | −9.5 % / −6.1 % | −7.4 % / −3.5 % | 74 / 127 |
| Restaurant | days 3–28 | −5.1 % / −7.2 % | −3.0 % / +3.0 % | 84 / 140 |
| Fresh-food stores | days 3–28 | +1.1 % / −1.7 % | −4.2 % / −7.1 % | 93 / 155 |

Missing a sale is not always the mistake to avoid. On the restaurant's koefte at price 10 and ingredients 7, this tool misses more sales than the same-weekday rule (3,266 pieces against 3,104) and leaves far less over (1,235 against 1,566), because at that margin a leftover costs more than a missed sale. The mistakes cost 18,443 against 20,274, 9 % less. Raise the price to 20 and the same code swings the other way: 1,917 missed against 3,104.

## Which days the records hold

A replay can only be as honest as the days it counts, so these are the rules used, the same for every method compared:

- Only days the shop was open and the item was on sale. The restaurant file marks closed days; the fresh-food file marks the hours an item was out of stock, and a day is kept only if it was in stock all day, 6 am to 10 pm. A day with no sales at all is not counted as a day of demand.
- A series is kept if it has enough days to replay: 300 days and 5 pieces a day on average for the bakery chain, 70 in-stock days and 1 piece a day for the fresh-food stores, every item for the restaurant.
- The first day of a replay has no history, so every method starts from the middle of the first seven days' sales. "Days 3 to 28" shows what that costs; "from day 29" leaves it out.

## When it was built

The first version was written on 25 December 2026, after I registered for the HackForTomorrow hackathon and before its Round 1 window opened. Later changes are in the commit history.

## Data and licences

- Code: MIT (`LICENSE`).
- `data/replay.json`, the 122 series the page replays:
  - Restaurant in Stuttgart (7) and bakery chain, 35 stores (102): [ddop](https://pypi.org/project/ddop/) 0.7.6, BSD 3-Clause, licence included (`data/LICENSE-ddop.txt`). The restaurant file lists demand by main ingredient; this page reads one unit as one piece.
  - Fresh-food stores in China (13): [FreshRetailNet-50K](https://huggingface.co/datasets/Dingdong-Inc/FreshRetailNet-50K), Dingdong Inc., CC BY 4.0. Its sales come in steps of 0.1, and one step is read here as one piece.
- Used for choosing the constants, not included:
  - [French bakery sales](https://raw.githubusercontent.com/anaya33/transaction-pattern-analysis/HEAD/Bakery%20sales.csv)
  - [Edinburgh bakery, BreadBasket](https://raw.githubusercontent.com/viktree/curly-octo-chainsaw/master/BreadBasket_DMS.csv)

## AI use

The code and tests were written with Claude Code. The app itself uses no AI model.
