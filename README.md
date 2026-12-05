![Token Radar](https://make.fun/badge/token-radar-01.svg)
![Rank](https://make.fun/badge/token-radar-01/r2184713087/token-radar-01/rank.svg)
![Reward](https://make.fun/badge/token-radar-01/r2184713087/token-radar-01/reward.svg)

# Token Radar — the best token launch radar

Which pre-token protocol is worth farming next, and what to do about it.
Built for [Build the best token launch radar](https://make.fun/bounty/token-radar-01)
($1,325, 10 paid places, ends 2026-12-14 18:00 CST).

## What it does

`main.ts` (Node 22, standard library only) reads the sealed DefiLlama snapshot
(`/input/snapshot.json`, 758 protocols as of 2026-11-14), ranks **all 342
pre-token protocols** by an implied value, and writes a static dashboard:

- `board.json` — 342 rows: rank, implied value in dollars, and a five-step farm
  plan per protocol. All 40 watchlist protocols are covered.
- `dashboard/` — a sortable, filterable board (search, category, chain,
  watchlist-only), a detail view per protocol with its model breakdown, and a
  reference tab of the 24 largest protocols whose token already trades, at
  their market cap. No network, no framework.
- `screenshots/` — the board, a detail view, and a filtered view, 1440×900.
- `dossier.json` — built with the kit's vendored `vendor/makefun-board.ts`.

## The model (radar-2)

```
implied = TVL × category multiple × launchability × growth × maturity × reach
```

TVL is the anchor. The category multiple is an FDV/TVL prior per category
(DEXs 0.30, lending 0.28, bridges 0.05, exchanges 0.02). Launchability
discounts wrapped, staked and bridged products, versioned deployments and
exchanges, whose token already trades or belongs to a parent. Growth is the
snapshot's own 7-day TVL change, clamped to −30%…+60%. Maturity rises with
days since listing (0.75–1.20 over three years). Reach nudges multi-chain
protocols up. No name is ever special-cased: the same function scores every
row, and every row's detail view shows its own breakdown.

Rank 1 is Steakhouse Financial ($555.7M implied), followed by Sentora Curator
and Gauntlet. Wrapped and exchange products (WBTC, Bybit, Binance staked ETH)
are ranked low and flagged “Unlikely”, with the reason shown.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

An implied value is this radar's own model claim, not a prediction that a
token will launch, and never financial advice. Data: DefiLlama snapshot
2026-11-14; the snapshot never moves.

## License

MIT — see [LICENSE](LICENSE).
