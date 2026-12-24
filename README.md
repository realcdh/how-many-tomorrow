# How Many Tomorrow

A food-stall or small-bakery owner types how many are left at closing time, and the page says how many to make tomorrow.

Live: https://realcdh.github.io/how-many-tomorrow/

![First screen: make 26 on Sunday 8 November](screenshot.png)

## Try it in one minute

1. Open the page. It shows 26 for Sunday (an example built from a Stuttgart restaurant's koefte sales).
2. Under "how many are left?" type 0 and press "Save the day". 26 becomes 32 for Monday (with 9 left it would be 30).
3. Scroll to "Check it on two years of real sales" and press "Replay". It compares the page with the two simple rules below, at the price and ingredient cost you entered.

## Run it

    python3 -m http.server

Open the printed address. Tests: `node --test tests/*.test.mjs`. Browser test (Playwright with Chromium): `python3 tests/browser.py`.

## How it decides

1. Each day's demand is what you sold. A sold-out day is counted as 1.35 times sales, because more people may have come.
2. It learns how each weekday differs from the days around it.
3. It takes a usual day from your records, with recent days counting more (the weight halves every 7 records).
4. It adds a safety factor from how far off recent days were. A higher margin picks a higher factor, because running out costs you more.
5. Usual day × weekday × safety, rounded, at least 1.

It looks at the last 56 open days and answers from the first one. With no record it asks for your usual number. After one day of 40 made and none left, at price 10 and ingredients 7, it says 51: 40 × 1.35 = 54, no weekday pattern yet, safety 0.95. Until 28 days are saved it shows how many days the number rests on.

## How it did

The constants were chosen on two bakeries, frozen, and then run on three datasets not used for choosing. These are replays of recorded sales, not a trial in a shop.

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

## When it was built

The first version was written on 25 December 2026, after I registered for the HackForTomorrow hackathon and before its Round 1 window opened. Later changes are in the commit history.

## Data and licences

- Code: MIT (`LICENSE`).
- YAZ restaurant sales: from [ddop](https://pypi.org/project/ddop/) 0.7.6, BSD 3-Clause, file included (`data/LICENSE-ddop.txt`). It lists demand by main ingredient; this page reads one unit as one piece.
- Used only for testing, not included:
  - [Bakery chain (ddop)](https://pypi.org/project/ddop/)
  - [FreshRetailNet-50K](https://huggingface.co/datasets/Dingdong-Inc/FreshRetailNet-50K)
  - [French bakery sales](https://raw.githubusercontent.com/anaya33/transaction-pattern-analysis/HEAD/Bakery%20sales.csv) (used to choose the constants)
  - [Edinburgh bakery, BreadBasket](https://raw.githubusercontent.com/viktree/curly-octo-chainsaw/master/BreadBasket_DMS.csv) (used to choose the constants)

## AI use

The code and tests were written with Claude Code. The app itself uses no AI model.
