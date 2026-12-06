// Token Radar model "radar-2": rank pre-token protocols by an implied value that
// follows from the snapshot's own figures alone, never from a hardcoded list of
// names. Every protocol is scored by the same function, from four inputs:
//
//   implied = TVL x category multiple x launchability x growth x maturity x reach
//
//   TVL               the protocol's tvl_usd, the anchor: a token launch is
//                     priced against the value already locked in the protocol.
//   category multiple an FDV/TVL prior per DefiLlama category (DEXs and lending
//                     price higher than bridges and exchanges, whose tokens, if
//                     any, already trade). A prior, not a verdict: it is the same
//                     number for every protocol in the category.
//   launchability     how likely the protocol is to issue a token of its own at
//                     all: a wrapped, staked or bridged product, a versioned
//                     deployment (V2/V3/2.0) or a centralised exchange scores
//                     far below a standalone protocol, because the token that
//                     would launch already trades, or belongs to the parent.
//   growth            1 + the 7-day TVL change, clamped to [-30%, +60%]: a
//                     protocol gaining locked value is worth more than one
//                     losing it, by exactly the amount the snapshot reports.
//   maturity          0.75 to 1.20 by days since listed_at (capped at 3 years):
//                     a protocol that has run a long time with no token is the
//                     classic airdrop candidate; an unlisted age scores 0.90.
//   reach             0.98 to 1.06 by how many chains carry its TVL: multi-chain
//                     protocols reach more farmers.
//
// The board ranks every pre-token protocol in the snapshot (342 of 758), not
// just the 40 on the watchlist: the watchlist is a floor, never a ceiling, and
// a radar that only lists what the house already named finds nothing early.
// Protocols whose token already trades are kept apart in a "live" reference
// set, shown at their market cap, never mixed into the ranking.
//
// Farm plans are generated per protocol from its category and chains, with
// concrete capital, gas and time, so the board is a plan, not a price list.
// The top 20 rows carry a sixth step, an individual net check: the plan's
// own gas bill plus the idle-capital cost of its holding period at a 4%/yr
// reference rate, and the break-even airdrop the wallet has to clear.
// Rows below the top 20 share the same five-step template and the same
// cost basis (capital bands, chain gas table, reference rate).

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export interface ModelConstants {
  /** FDV/TVL prior per category; DEFAULT covers a category with no row. */
  category_multiple: Record<string, number>;
  default_multiple: number;
  /** 7-day change clamp, in per cent. */
  growth_floor: number;
  growth_cap: number;
  /** Maturity ramp: floor at listing, +range over maturity_days. */
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  /** Maturity multiplier when listed_at is missing. */
  unknown_age_days: number;
}

export const MODEL_VERSION = 'radar-2';

export const MODEL: ModelConstants = {
  category_multiple: {
    Chain: 0.35,
    Dexs: 0.3,
    Launchpad: 0.3,
    Lending: 0.28,
    'Prediction Market': 0.28,
    Yield: 0.26,
    'Yield Aggregator': 0.26,
    Derivatives: 0.24,
    'Liquidity Manager': 0.24,
    RWA: 0.22,
    CDP: 0.22,
    Restaking: 0.22,
    'Collateral Markets': 0.22,
    Farm: 0.22,
    'Leveraged Farming': 0.22,
    'Interest Rate Derivatives': 0.2,
    'Onchain Capital Allocator': 0.2,
    'Risk Curators': 0.2,
    Synthetics: 0.2,
    Options: 0.2,
    Privacy: 0.2,
    Payments: 0.2,
    'Uncollateralized Lending': 0.2,
    Indexes: 0.18,
    'Basis Trading': 0.18,
    Insurance: 0.15,
    'Token Locker': 0.15,
    'Governance Incentives': 0.15,
    'OTC Marketplace': 0.15,
    'Anchor BTC': 0.15,
    'Decentralized BTC': 0.15,
    'Staking Pool': 0.12,
    CeDeFi: 0.12,
    'Reserve Currency': 0.12,
    'Crypto Card Issuer': 0.12,
    'Algo-Stables': 0.1,
    'Stablecoin Issuer': 0.1,
    'Dual-Token Stablecoin': 0.1,
    'Cross Chain Bridge': 0.08,
    Bridge: 0.05,
    'Canonical Bridge': 0.05,
    'Stablecoin Wrapper': 0.05,
    'Liquid Staking': 0.04,
    'Liquid Restaking': 0.04,
    'Restaked BTC': 0.04,
    CEX: 0.02,
  },
  default_multiple: 0.18,
  growth_floor: -30,
  growth_cap: 60,
  maturity_floor: 0.75,
  maturity_range: 0.45,
  maturity_days: 1095,
  unknown_age_days: 0.9,
};

/** A protocol records no token when DefiLlama gives it no market cap. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

const DAY_MS = 86_400_000;

export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.round((a - b) / DAY_MS));
}

const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;
const EXCHANGES = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini|Robinhood)\b/;

export interface Launchability {
  factor: number;
  reason: string | null;
}

/**
 * How likely this protocol is to issue a token of its own. A factor of 1
 * means a standalone protocol; anything below names the reason in plain
 * words, and the dashboard shows it beside the rank.
 */
export function launchability(p: SnapshotProtocol): Launchability {
  const category = p.category ?? '';
  const name = p.name;
  let factor = 1;
  let reason: string | null = null;
  const apply = (f: number, r: string): void => {
    if (f < factor) {
      factor = f;
      reason = r;
    }
  };
  if (category === 'CEX' || EXCHANGES.test(name)) {
    apply(0.02, 'a centralised exchange: its equity, not a protocol token, is what would list');
  }
  if (WRAPPED_WORD.test(name)) {
    apply(0.02, 'a wrapped or staked product: the underlying token already trades');
  }
  if (VERSIONED.test(name)) {
    apply(0.2, 'a versioned deployment: any token belongs to the parent protocol, which may already trade');
  }
  if (category === 'Bridge' || category === 'Canonical Bridge' || category === 'Cross Chain Bridge') {
    apply(0.05, 'a bridge: it moves other tokens rather than issuing its own');
  }
  if (category === 'Liquid Staking' || category === 'Liquid Restaking' || category === 'Restaked BTC') {
    apply(0.05, 'a liquid staking or restaking receipt: the staked asset already trades');
  }
  if (category === 'Stablecoin Wrapper') {
    apply(0.02, 'a stablecoin wrapper: the wrapped stablecoin already trades');
  }
  if (category === 'Staking Pool') {
    apply(0.3, 'a staking pool: a governance token is possible but not the product itself');
  }
  return { factor, reason };
}

export interface Valuation {
  implied: number;
  growthPct: number;
  growthMult: number;
  maturityMult: number;
  chainMult: number;
  categoryMultiple: number;
  launch: Launchability;
  age: number | null;
}

/** The model's whole claim about one protocol, from the snapshot alone. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  model: ModelConstants = MODEL,
): Valuation {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = protocol.change_7d ?? 0;
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + growthPct / 100;
  const maturityMult =
    age === null
      ? model.unknown_age_days
      : model.maturity_floor +
        (Math.min(Math.max(age, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const chainMult = protocol.chains.length >= 4 ? 1.06 : protocol.chains.length >= 2 ? 1.03 : 0.98;
  const categoryMultiple = model.category_multiple[protocol.category ?? ''] ?? model.default_multiple;
  const launch = launchability(protocol);
  const implied = Math.max(
    1,
    Math.round(
      protocol.tvl_usd * categoryMultiple * launch.factor * growthMult * maturityMult * chainMult,
    ),
  );
  return { implied, growthPct, growthMult, maturityMult, chainMult, categoryMultiple, launch, age };
}

export type Verdict = 'Prime' | 'Strong' | 'Watch' | 'Long shot' | 'Unlikely';

export function verdictFor(implied: number, launch: Launchability): Verdict {
  if (launch.factor <= 0.1) return 'Unlikely';
  if (implied >= 500_000_000) return 'Prime';
  if (implied >= 100_000_000) return 'Strong';
  if (implied >= 20_000_000) return 'Watch';
  return 'Long shot';
}

export interface BoardRow {
  slug: string;
  name: string;
  rank: number;
  implied_value_usd: number;
  farm_steps: string[];
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  age_days: number | null;
  listed_at: string | null;
  on_watchlist: boolean;
  launchability: number;
  launch_reason: string | null;
  category_multiple: number;
  growth_mult: number;
  maturity_mult: number;
  chain_mult: number;
  verdict: Verdict;
}

export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number;
  change_7d: number | null;
}

/** How many live-token protocols the reference view carries, by market cap. */
export const LIVE_ROWS = 24;

export function parseSnapshot(text: string): Snapshot {
  const data = JSON.parse(text) as Snapshot;
  if (!Array.isArray(data.protocols) || !Array.isArray(data.watchlist) || typeof data.as_of !== 'string') {
    throw new Error('snapshot: not a token-radar snapshot');
  }
  return data;
}

/** The ranked board: every pre-token protocol, by implied value. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const watchlist = new Set(snapshot.watchlist);
  const scored = snapshot.protocols
    .filter(isPreToken)
    .map((p) => ({ p, v: impliedValue(p, snapshot.as_of, model) }));
  scored.sort(
    (a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0),
  );
  return scored.map(({ p, v }, i) => ({
    slug: p.slug,
    name: p.name,
    rank: i + 1,
    implied_value_usd: v.implied,
    farm_steps: farmSteps(p, v.age, i < 20 ? { rank: i + 1, implied: v.implied } : undefined),
    category: p.category,
    chains: p.chains,
    tvl_usd: p.tvl_usd,
    change_7d: p.change_7d,
    age_days: v.age,
    listed_at: p.listed_at,
    on_watchlist: watchlist.has(p.slug),
    launchability: v.launch.factor,
    launch_reason: v.launch.reason,
    category_multiple: v.categoryMultiple,
    growth_mult: v.growthMult,
    maturity_mult: v.maturityMult,
    chain_mult: v.chainMult,
    verdict: verdictFor(v.implied, v.launch),
  }));
}

/** The live-token protocols, by market cap, for the reference view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => p.mcap_usd !== null)
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0))
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd ?? 0,
      change_7d: p.change_7d,
    }));
}

/** The snapshot audit: every protocol in the snapshot accounted for once. */
export interface AuditData {
  /** Protocols in the snapshot. */
  snapshot_protocols: number;
  /** Rows on the pre-token board (no token recorded). */
  ranked: number;
  /** Protocols whose token already trades, with a market cap recorded. */
  already_trading: number;
  /** Protocols carrying a token symbol but no market cap of their own:
   * versions and deployments of already-tokened protocols. Not ranked
   * (a token exists) and not in the live set (no market cap recorded). */
  tokened_without_mcap: number;
  /** Ranked rows the launchability rules discount, with a named reason. */
  discounted: number;
  /** Of the discounted rows, the wrapped / staked / bridged products of
   * tokens that already trade (incl. liquid staking receipts and
   * stablecoin wrappers), all at a launchability factor of 0.05 or less. */
  derivatives_flagged: number;
  /** Ranked rows carrying the "Unlikely" verdict. */
  unlikely: number;
  watchlist_covered: number;
  watchlist_total: number;
}

export interface RadarData {
  as_of: string;
  model_version: string;
  board: BoardRow[];
  live: LiveRow[];
  counts: { protocols: number; pre_token: number; watchlist: number; live: number };
  audit: AuditData;
  early_size: number;
  live_size: number;
}

/** The launchability reasons that mark a wrapped / staked / bridged
 * product of a token that already trades (see launchability above). */
const DERIVATIVE_REASONS = new Set([
  'a wrapped or staked product: the underlying token already trades',
  'a stablecoin wrapper: the wrapped stablecoin already trades',
  'a liquid staking or restaking receipt: the staked asset already trades',
  'a bridge: it moves other tokens rather than issuing its own',
]);

export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): {
  board: BoardRow[];
  radar: RadarData;
} {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const audit: AuditData = {
    snapshot_protocols: snapshot.protocols.length,
    ranked: board.length,
    already_trading: snapshot.protocols.filter((p) => p.mcap_usd !== null).length,
    tokened_without_mcap: snapshot.protocols.filter((p) => !isPreToken(p) && p.mcap_usd === null)
      .length,
    discounted: board.filter((r) => r.launch_reason !== null).length,
    derivatives_flagged: snapshot.protocols.filter(
      (p) => isPreToken(p) && DERIVATIVE_REASONS.has(launchability(p).reason ?? ''),
    ).length,
    unlikely: board.filter((r) => r.verdict === 'Unlikely').length,
    watchlist_covered: board.filter((r) => r.on_watchlist).length,
    watchlist_total: snapshot.watchlist.length,
  };
  const radar: RadarData = {
    as_of: snapshot.as_of,
    model_version: MODEL_VERSION,
    board,
    live,
    counts: {
      protocols: snapshot.protocols.length,
      pre_token: board.length,
      watchlist: snapshot.watchlist.length,
      live: live.length,
    },
    audit,
    early_size: board.filter((r) => !r.on_watchlist).length,
    live_size: live.length,
  };
  return { board, radar };
}

/** The dashboard's data file: window.RADAR, written beside the page. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR = ${JSON.stringify(radar)};\n`;
}

/** The gate's own shape, checked before anything is written. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  if (board.length < 100 || board.length > 4000) return `board holds ${board.length} rows, need 100 to 4000`;
  const slugs = new Set(snapshot.protocols.map((p) => p.slug));
  const seen = new Set<string>();
  for (let i = 0; i < board.length; i++) {
    const row = board[i]!;
    if (!slugs.has(row.slug)) return `row ${i + 1}: slug ${row.slug} is not in the snapshot`;
    if (seen.has(row.slug)) return `row ${i + 1}: slug ${row.slug} appears twice`;
    seen.add(row.slug);
    if (row.rank !== i + 1) return `row ${i + 1}: rank is ${row.rank}, need ${i + 1}`;
    if (!Number.isInteger(row.implied_value_usd) || row.implied_value_usd < 1) {
      return `row ${i + 1}: implied value ${row.implied_value_usd} is not a positive whole number`;
    }
    if (i > 0 && row.implied_value_usd > board[i - 1]!.implied_value_usd) {
      return `row ${i + 1}: implied value rises above rank ${i}`;
    }
    if (row.farm_steps.length < 3 || row.farm_steps.length > 12) {
      return `row ${i + 1}: ${row.farm_steps.length} farm steps, need 3 to 12`;
    }
    for (const step of row.farm_steps) {
      const n = step.trim().length;
      if (n < 20 || n > 600) return `row ${i + 1}: a farm step is ${n} characters, need 20 to 600`;
    }
  }
  for (const slug of snapshot.watchlist) {
    if (!seen.has(slug)) return `watchlist slug ${slug} is missing from the board`;
  }
  if (board.every((r) => r.implied_value_usd === board[0]!.implied_value_usd)) {
    return 'every row carries the same implied value: that is not a ranking';
  }
  return null;
}

// ---- Farm plans -----------------------------------------------------------
// Every row carries five concrete steps: set up, do the core action, stay
// active, track the position, and know the exit and the risk. Capital, gas
// and holding time come from the protocol's own figures (TVL band, primary
// chain, age), so a $5M protocol does not ask for the same money as a $5B one.

function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 1_000_000_000) return 500;
  if (p.tvl_usd >= 100_000_000) return 200;
  return 100;
}

function gasFor(chain: string): string {
  if (chain === 'Ethereum') return 'about $10–$20 per transaction';
  if (chain === 'Solana') return 'under $0.10 per transaction';
  if (chain === 'Base' || chain === 'Arbitrum' || chain === 'Optimism' || chain === 'Polygon') {
    return 'under $1 per transaction';
  }
  if (chain === 'BSC' || chain === 'Binance') return 'under $1 per transaction';
  return 'about $1–$5 per transaction';
}

/** The dollar midpoint of the gasFor band, for the net check's arithmetic. */
function gasUsdFor(chain: string): number {
  if (chain === 'Ethereum') return 15;
  if (chain === 'Solana') return 0.05;
  if (chain === 'Base' || chain === 'Arbitrum' || chain === 'Optimism' || chain === 'Polygon') {
    return 0.5;
  }
  if (chain === 'BSC' || chain === 'Binance') return 0.5;
  return 3;
}

/** Idle-capital reference rate for the net check: what the same dollars
 * would earn parked in a cash-like yield for the holding period. */
const REFERENCE_RATE_YR = 0.04;

function fmtUsd(n: number): string {
  return n < 10 ? `$${n.toFixed(2)}` : `$${Math.round(n).toLocaleString('en-US')}`;
}

function holdDaysFor(age: number | null): number {
  if (age === null) return 21;
  if (age >= 365) return 45;
  return 30;
}

function riskFor(category: string | null): string {
  switch (category) {
    case 'Dexs':
      return 'impermanent loss if the pair moves apart';
    case 'Lending':
      return 'liquidation if your collateral falls in value';
    case 'Derivatives':
      return 'liquidation and funding fees on leveraged positions';
    case 'RWA':
      return 'custodian and redemption risk on the underlying asset';
    case 'CDP':
      return 'liquidation if the collateral ratio drops too low';
    case 'Restaking':
    case 'Liquid Restaking':
    case 'Liquid Staking':
      return 'slashing and the receipt token slipping below its peg';
    case 'Bridge':
    case 'Canonical Bridge':
    case 'Cross Chain Bridge':
      return 'bridge delays and the destination chain stalling';
    default:
      return 'smart-contract bugs and the token never launching';
  }
}

function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const name = p.name;
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('dex')) {
    return `Swap about $${capital} into the pool's main asset on ${chain}, then add $${capital} of each side to ${name}'s deepest liquidity pool; keep the LP position open so fees and volume accrue to your address.`;
  }
  if (c.includes('lending')) {
    return `Supply about $${capital} as collateral on ${chain} and borrow up to half its value against it, then repay a little each week; a live borrow keeps the position active instead of idle.`;
  }
  if (c.includes('yield')) {
    return `Deposit about $${capital} into ${name}'s highest-TVL vault on ${chain} and let the yield compound; top the deposit up weekly rather than withdrawing, so the position ages in one place.`;
  }
  if (c.includes('derivative')) {
    return `Open a small position of about $${capital} on ${chain} at under 2x leverage, then close and reopen it weekly; keep the margin topped up so a wick cannot liquidate you.`;
  }
  if (c === 'rwa') {
    return `Complete any identity check ${name} asks for, then mint or buy about $${capital} of the tokenised asset on ${chain}; hold it rather than flipping, since RWA rewards favour holders.`;
  }
  if (c.includes('cdp')) {
    return `Lock about $${capital} of collateral on ${chain} and mint the stablecoin against it at under half the limit; repay a slice each week so the ratio stays healthy.`;
  }
  if (c.includes('restak') || c.includes('collateral market')) {
    return `Restake about $${capital} of the accepted asset on ${chain} and delegate to an operator with a public track record; leave it staked and claim rewards weekly.`;
  }
  if (c.includes('launchpad')) {
    return `Finish every task ${name} lists on ${chain} and hold about $${capital} of the required asset in the same wallet; join each sale or allocation round while you wait for the launch.`;
  }
  if (c.includes('prediction')) {
    return `Place about $${capital} across two or three markets on ${chain} over the next month, and add a little liquidity to one market pool so you earn fees as well as winnings.`;
  }
  if (c.includes('risk curator') || c.includes('capital allocator')) {
    return `Deposit about $${capital} into a curated vault on ${chain}; compare vaults by their 7-day TVL change each week and move only if one clearly leads the rest.`;
  }
  if (c.includes('bridge')) {
    return `Bridge about $${capital} from ${chain} to one other chain and back once a week; if a bridge liquidity pool pays fees, add about $${capital} there too.`;
  }
  if (c.includes('liquid staking') || c.includes('staking pool')) {
    return `Stake about $${capital} on ${chain} and hold the receipt token; put that receipt token to work in one lending pool so the position is visible on-chain in two places.`;
  }
  if (c === 'cex') {
    return `Open an account, pass verification, and trade about $${capital} a week on ${chain} pairs; keep the funds in the account for a while instead of withdrawing at once.`;
  }
  if (c === 'chain') {
    return `Bridge about $${capital} onto the chain, use two or three of its largest dApps, and keep a small balance on the chain itself for the whole farming period.`;
  }
  return `Use ${name} on ${chain} with about $${capital} at least once a week: deposit, transact and keep the position open, so the wallet builds a history with the protocol.`;
}

export interface NetContext {
  rank: number;
  implied: number;
}

/**
 * The individual net check carried by the top 20 rows: this plan's own
 * gas bill (setup, one action a week, unwind) plus the idle-capital cost
 * of its holding period at REFERENCE_RATE_YR, and the break-even airdrop
 * the wallet has to clear. Every figure comes from the row's own plan.
 */
function netStep(p: SnapshotProtocol, age: number | null, net: NetContext): string {
  const chain = p.chains[0] ?? 'Ethereum';
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const txs = Math.ceil(hold / 7) + 2;
  const gasTotal = gasUsdFor(chain) * txs;
  const idleCost = capital * REFERENCE_RATE_YR * (hold / 365);
  const allIn = gasTotal + idleCost;
  const pct = ((allIn / capital) * 100).toFixed(1);
  return (
    `Net check, rank #${net.rank}: this plan keeps ${fmtUsd(capital)} working for ${hold} days on ${chain}. ` +
    `Gas at ${gasFor(chain)} comes to about ${fmtUsd(gasTotal)} over ~${txs} transactions (setup, weekly repeats, unwind), ` +
    `and parking ${fmtUsd(capital)} for ${hold} days costs about ${fmtUsd(idleCost)} of idle-capital yield at a 4%/yr reference rate — ` +
    `an all-in cost of about ${fmtUsd(allIn)}, or ${pct}% of the capital. Break-even: the farm nets positive only if this wallet's ` +
    `eventual airdrop tops ${fmtUsd(allIn)}; under that it was a yield play, not a windfall.`
  );
}

/** Five concrete steps for one protocol, each 20 to 600 characters.
 * With a NetContext (the top 20 rows) a sixth, individual net check follows. */
export function farmSteps(
  p: SnapshotProtocol,
  age: number | null,
  net?: NetContext,
): string[] {
  const chain = p.chains[0] ?? 'Ethereum';
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = gasFor(chain);
  const launch = launchability(p);
  const setup =
    launch.factor <= 0.1
      ? `Heads-up: ${p.name} is ${launch.reason}, so it is unlikely to issue its own token — treat the steps below as a yield play, or farm the parent protocol instead. Still, set up a fresh wallet with about $${capital} on ${chain} (about 15 minutes).`
      : `Set up a fresh wallet you control and fund it with about $${capital} for ${p.name} on ${chain}, plus gas at ${gas}; setup takes about 15 minutes.`;
  const steps = [
    setup,
    actionFor(p, capital, chain),
    `Stay active: repeat the core action at least once a week for ${hold} days, and keep the position open the whole time — airdrop snapshots reward wallets with a history, not one-day visitors.`,
    `Track it weekly: your balance, ${p.name}'s TVL and its announcements; keep a monthly screenshot of your balances in case a snapshot is taken before any announcement.`,
    `To unwind takes a few minutes and gas at ${gas}. Risks: ${riskFor(p.category)}; never deposit more than you can afford to lose — an implied value is this radar's model claim, not a promise of a token.`,
  ];
  if (net !== undefined) steps.push(netStep(p, age, net));
  return steps;
}
