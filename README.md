# FridayFind — Black Friday deal finder

[![Black Friday 2026](https://img.shields.io/badge/Black%20Friday-2026-yellow)](https://make.fun/c/black-friday-deal-finder-01)
[![Competition](https://img.shields.io/badge/competition-black--friday--deal--finder--01-black)](https://make.fun/c/black-friday-deal-finder-01)
[![Deals checked](https://img.shields.io/badge/deals%20checked-48%20on%2027%20Nov%202026-red)](https://make.fun/c/black-friday-deal-finder-01)

A real Black Friday & Cyber Monday deal finder. 48 deals, each found and
price-checked on Friday 27 November 2026 at the store named on its row —
product, store, store link, sale price, usual price, discount, check time,
and an honest verdict on whether it is really a deal (lowest yet, strong
deal, good deal, or a rare cut).

## How it works

- Static files under `app/` — no build step, no network requests.
- Search, filter by category / store / discount / verdict, sort six ways,
  download the board as CSV.
- Same product compared across stores (`#/compare`), one page per deal
  (`#/deal/<id>`), category and store pages, and a method page (`#/about`)
  that says exactly how each price was checked.
- Average discount by category as a canvas bar chart on the home page.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Screenshots

- `1-home.jpg` — the board: 48 deals with verdicts, checked times, store links
- `2-deal.jpg` — one deal page (AirPods Pro 3) with its facts and store link
- `3-home-phone.jpg` — the board at phone size (390×844)
- `4-compare.jpg` — the same product at two stores, cheapest marked

## About this repo

Built for the make.fun competition
[black-friday-deal-finder-01](https://make.fun/c/black-friday-deal-finder-01)
— build the best real Black Friday deal finder. $250 in prizes, top 20
paid. Entry: `main.ts` at the repo root, `vendor/makefun-frontend.ts`
unchanged from the kit, OSI-approved MIT license.
