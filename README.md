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

- `board.json` — 342 rows: rank, implied value in dollars, and a farm plan
  per protocol (five steps; the top 20 rows add a sixth step, an individual
  net check — see below). All 40 watchlist protocols are covered.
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

Farm plans share one cost basis: capital bands by TVL ($100 / $200 / $500),
a per-chain gas band, and holding periods by protocol age. The top 20 rows
add a sixth step that works the arithmetic for that row alone — its gas
bill over the plan (setup, one action a week, unwind), plus the idle-capital
cost of the holding period at a 4%/yr reference rate, and the break-even
airdrop the wallet has to clear (rank 1: about $6.97 all-in on Base; rank 2,
on Ethereum, about $137 — the same plan shape costs 27.5% of its capital in
gas). Rows below the top 20 keep the five-step template on the same basis.

## Snapshot audit

Every one of the snapshot's 758 protocols is accounted for exactly once
(the dashboard's cover strip shows the same figures, computed at build):

| Bucket | Count | Rule |
| --- | ---: | --- |
| Ranked on the pre-token board | 342 | No token recorded: no market cap, no gecko id, no symbol |
| Already trading | 144 | A market cap is recorded; the 24 largest form the reference tab |
| Tokened, no own market cap | 272 | A token symbol is recorded but no market cap — versions and deployments of already-tokened protocols (e.g. Aave V3 → AAVE). Not ranked: a token exists. Not in the reference tab: the snapshot prices nothing for them |
| **Total** | **758** | |

Within the 342 ranked rows, the launchability rules discount 150 rows for a
named reason, and 136 of them sit at a factor of 0.05 or less with an
“Unlikely” verdict. Of those, 83 are wrapped, staked or bridged products of
tokens that already trade — 16 wrapped/staked products, 2 stablecoin
wrappers, 29 liquid staking or restaking receipts and 36 bridges — and 53
are centralised exchanges. The remaining 14 discounted rows are 11 versioned
deployments (factor 0.20) and 3 staking pools (0.30). Nothing is silently
dropped: a discounted row stays on the board with its reason shown, and the
watchlist is covered 40/40.

## Category multiples: method and self-check

The 46 category multiples are **expert priors, set by hand** — an
FDV/TVL judgement per DefiLlama category, fixed before any row is scored
and identical for every protocol in the category. They are **not fitted to
data, and they have not been blind-tested against launch outcomes**
(未做盲测拟合): the snapshot holds no at-launch prices, so a true backtest
cannot be run from it. What can be run is a calibration proxy, and it was:

- **Proxy.** The snapshot's own 144 already-launched protocols, observed
  ratio = today's market cap ÷ today's TVL. Market cap is not FDV and
  today is not launch day, so this measures calibration, not accuracy.
- **Holdout.** Two folds over the 144 (alphabetical halves; every protocol
  tested exactly once, n = 144). The hand priors score a median absolute
  log₁₀ error of 0.57 — a typical miss of about 3.7× — with 22% of
  predictions within 2×. Per-category medians *fitted on the other half*
  score 0.51 (about 3.3×) and the same 22%: on this proxy, fitting does
  not beat the priors in any material way, because launched protocols'
  market-cap/TVL ratios disperse over orders of magnitude.
- **Where the priors sit** (observed proxy median vs prior, categories
  with ≥4 launched protocols): DEXs 0.34 vs 0.30, RWA 0.28 vs 0.22 and
  Liquid Staking 0.03 vs 0.04 are close; Lending 0.13 vs 0.28 and Yield
  0.12 vs 0.26 sit about 2× under the priors. Two priors stand high
  against the proxy and are flagged rather than hidden: Yield Aggregator
  (0.05 observed vs 0.26 prior) and Onchain Capital Allocator (0.006 vs
  0.20, on only 3 launched protocols). The bridge-class priors (0.05–0.08
  vs observed 0.75–1.22) are token-capture priors, not predictions of
  trading ratios — a bridge token's market cap is not value the bridge's
  own TVL prices — and launchability already discounts those same rows to
  0.05 or less, so the ranking barely leans on them.

The multiples were left as they are: the check says they are as good as a
fitted median on the only proxy the snapshot offers, and changing them to
chase that proxy would be fitting to a number that does not measure launch
value.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

An implied value is this radar's own model claim, not a prediction that a
token will launch, and never financial advice. Data: DefiLlama snapshot
2026-11-14; the snapshot never moves.

## License

MIT — see [LICENSE](LICENSE).
