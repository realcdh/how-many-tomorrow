# How Many Tomorrow

A food-stall or small-bakery owner types how many are left at closing time, and the page says how many to make tomorrow.

Live: https://realcdh.github.io/how-many-tomorrow/

![First screen: make 26 on Sunday 8 November](screenshot.png)

## Try it in one minute

1. Open the page. It shows 26 for Sunday (an example built from a Stuttgart restaurant's koefte sales).
2. Under "how many are left?" type 0 and press "Save the day". 26 becomes 32 for Monday (with 9 left it would be 30).
3. Scroll to "Check it on two years of real sales" and press "Replay".

## Run it

    python3 -m http.server

Open the printed address. Tests: `node --test tests/*.test.mjs`. Browser test (Playwright with Chromium): `python3 tests/browser.py`.

## How it decides

1. Each day's demand is what you sold. A sold-out day is counted as 1.35 times sales, because more people may have come.
2. It learns how each weekday differs from the days around it.
3. It takes a usual day from your records, with recent days counting more (the weight halves every 7 records).
4. It adds a safety factor from how far off recent days were. A higher margin picks a higher factor, because running out costs you more.
5. Usual day × weekday × safety, rounded, at least 1.

It looks at the last 56 open days and answers from the first one.

## How it did

The constants were chosen on two bakeries, frozen, and then run on three datasets not used for choosing. These are replays of recorded sales, not a trial in a shop.

Median change in the cost of mistakes against the 7-day average, from day 29 (positive = lower cost), and leftovers with the 7-day average as 100:

| Dataset | Sales series | Margin 30 % | Leftovers | Margin 50 % | Leftovers | First four weeks, 30 % / 50 % |
|---|---|---|---|---|---|---|
| Bakery chain, 35 stores (ddop) | 102 | 20.5 % | 64 | 18.2 % | 122 | 9.5 % / 6.1 % |
| Restaurant, Stuttgart (ddop) | 7 | 13.1 % | 85 | 16.3 % | 164 | 5.1 % / 7.2 % |
| Fresh-food stores, China (FreshRetailNet-50K) | 13 | −0.3 % | 103 | 9.6 % | 228 | −1.1 % / 1.7 % |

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
