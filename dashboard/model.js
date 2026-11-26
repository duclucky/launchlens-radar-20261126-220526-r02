(function (g) {
  'use strict';
  const DAY = 86400000;
  const MAX_VALUE = 100_000_000_000_000;
  const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const nonempty = v => typeof v === 'string' && v.trim().length > 0;
  const textOrNull = v => v === null || nonempty(v);
  const whole = v => Number.isSafeInteger(v) && v >= 0;
  const day = v => {
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return NaN;
    const ms = Date.parse(v + 'T00:00:00Z');
    return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === v ? ms : NaN;
  };

  function validate(s) {
    const invalid = reason => { throw new Error('Invalid snapshot: ' + reason); };
    if (!s || !Number.isFinite(day(s.as_of)) || !nonempty(s.source) || !whole(s.floor_usd) || s.floor_usd === 0 ||
        !Array.isArray(s.protocols) || !Array.isArray(s.watchlist) || s.protocols.length === 0) {
      invalid('expected as_of, source, floor_usd, protocols and watchlist');
    }
    const slugs = new Set();
    for (const p of s.protocols) {
      if (!p || typeof p.slug !== 'string' || !/^[^\s]{1,128}$/.test(p.slug) || !nonempty(p.name) || slugs.has(p.slug)) {
        invalid('invalid or duplicate protocol slug/name');
      }
      if (!whole(p.tvl_usd) || !(p.mcap_usd === null || p.mcap_usd === -1 || whole(p.mcap_usd)) ||
          !(p.change_7d === null || Number.isFinite(p.change_7d)) ||
          !(p.listed_at === null || Number.isFinite(day(p.listed_at))) ||
          ![p.category, p.gecko_id, p.symbol].every(textOrNull) ||
          !Array.isArray(p.chains) || !p.chains.every(nonempty)) {
        invalid('malformed fields for ' + p.slug);
      }
      slugs.add(p.slug);
    }
    const seen = new Set();
    for (const slug of s.watchlist) {
      if (!slugs.has(slug) || seen.has(slug)) invalid('unknown or duplicate watchlist slug');
      seen.add(slug);
    }
    return s;
  }

  const infrastructure = new Set([
    'CEX', 'Bridge', 'Canonical Bridge', 'Cross Chain Bridge', 'Liquid Staking', 'Liquid Restaking',
    'Restaked BTC', 'Staking Pool', 'Restaking', 'Stablecoin Wrapper', 'Stablecoin Issuer',
    'Decentralized BTC', 'Anchor BTC', 'Chain', 'Risk Curators', 'Payments', 'CeDeFi'
  ]);
  const groupByCategory = new Map(Object.entries({
    'Dexs': 'Exchange', 'Liquidity Manager': 'Exchange', 'Lending': 'Credit', 'CDP': 'Credit',
    'Collateral Markets': 'Credit', 'Uncollateralized Lending': 'Credit', 'CDP Manager': 'Credit',
    'Yield': 'Vaults', 'Yield Aggregator': 'Vaults', 'Onchain Capital Allocator': 'Vaults',
    'Leveraged Farming': 'Vaults', 'Farm': 'Vaults', 'Options Vault': 'Trading',
    'Options': 'Trading', 'Derivatives': 'Trading', 'Basis Trading': 'Trading', 'Synthetics': 'Trading',
    'Interest Rate Derivatives': 'Trading', 'Prediction Market': 'Trading',
    'RWA': 'Assets', 'Indexes': 'Assets', 'Insurance': 'Assets', 'Collateral Management': 'Credit'
  }));
  const knownStructures = new Map([
    ['bittensor-dtao', 'Existing TAO/alpha markets, not a standalone launch.'],
    ['usdd', 'Existing stablecoin and CDP mechanics, not governance launch evidence.'],
    ['onre', 'ONyc is a reinsurance NAV product with gated issuance.'],
    ['opentrade', 'Institutional lending requires onboarding; included for watchlist coverage.'],
    ['plume-vaults', 'Nest vault shares are product exposure on existing Plume infrastructure.'],
    ['bitfi-basis', 'Basis exposure backs an existing yield-bearing asset.'],
    ['marginfi-lending', 'Legacy label overlaps the lending infrastructure behind Project 0.']
  ]);

  function classify(p) {
    const recorded = Boolean(p.symbol || p.gecko_id || p.mcap_usd > 0);
    let reason = knownStructures.get(p.slug);
    if (!reason && infrastructure.has(p.category)) reason = p.category === 'Risk Curators'
      ? 'Curated TVL is exposure on underlying platforms, not launch evidence.'
      : 'Infrastructure, custody, or asset exposure; not a launch lead.';
    if (!reason && (/\b(?:wrapped|staked|staking)\b/i.test(p.name) ||
        /^(binance|coinbase|bybit|kraken|bitget|okx|bitfinex|gemini)\b/i.test(p.name) ||
        /\s(?:v\d+(?:\.\d+)?|\d+\.\d+)$/i.test(p.name))) {
      reason = 'Likely wrapper, exchange product, or protocol version.';
    }
    if (!reason && (!p.category || !p.chains.length || !p.tvl_usd)) {
      reason = 'Insufficient category, chain, or TVL data.';
    }
    return reason ? { status: 'reference', reason, recorded } :
      recorded ? { status: 'recorded', recorded, reason: 'Frozen source records a ticker, CoinGecko ID or positive market cap.' } :
        { status: 'candidate', recorded, reason: 'No token ID or positive market cap recorded. Check current token and product relationships independently.' };
  }

  function quantile(values, p) {
    const i = (values.length - 1) * p;
    const a = Math.floor(i), b = Math.ceil(i);
    return values[a] + (values[b] - values[a]) * (i - a);
  }

  function comparables(protocols) {
    const sectors = new Map(), broad = [];
    for (const p of protocols) {
      const category = groupByCategory.get(p.category);
      if (!category || classify(p).status !== 'recorded' || p.tvl_usd < 5e6 || !(p.mcap_usd > 0)) continue;
      const ratio = clamp(p.mcap_usd / p.tvl_usd, 0.02, 3);
      if (!sectors.has(category)) sectors.set(category, []);
      sectors.get(category).push(ratio);
      broad.push(ratio);
    }
    broad.sort((a, b) => a - b);
    for (const pool of sectors.values()) pool.sort((a, b) => a - b);
    return { sectors, broad };
  }

  function multipleFor(category, peers) {
    const group = groupByCategory.get(category);
    const sector = peers.sectors.get(group) || [];
    const { broad } = peers;
    const fallback = broad.length >= 5 ? quantile(broad, .5) : .20;
    const weight = sector.length >= 3 ? sector.length / (sector.length + 10) : 0;
    const median = !weight ? fallback : quantile(sector, .5);
    const base = clamp(fallback + (median - fallback) * weight, .04, 1.6);
    const spread = sector.length >= 5 ? sector : broad;
    const down = spread.length >= 5 ? clamp(quantile(spread, .25) / quantile(spread, .5), .40, .85) : .60;
    const up = spread.length >= 5 ? clamp(quantile(spread, .75) / quantile(spread, .5), 1.15, 2.20) : 1.65;
    return { group: group || 'Broad market', n: sector.length, broad_n: broad.length, fallback, weight, median, base, down, up };
  }

  // Shared by board generation, default detail and scenario contrast.
  function evaluate(row, scenario = 'base') {
    const peer = row.peer;
    const missing = Number(row.age_days === null) + Number(row.change_7d === null);
    const tilt = scenario === 'low' ? peer.down * (.94 ** missing) :
      scenario === 'high' ? peer.up * (1.06 ** missing) : 1;
    const ratio = peer.base * tilt;
    const weekly = clamp(row.change_7d ?? 0, -40, 40);
    const momentum = 1 + weekly * .00625;
    const maturity = row.age_days === null ? 1 : .82 + .38 * Math.min(1, Math.log1p(row.age_days) / Math.log1p(730));
    const scope = row.status === 'reference' ? .35 : 1;
    const anchor = row.tvl_usd * ratio;
    const afterMomentum = anchor * momentum;
    const afterMaturity = afterMomentum * maturity;
    const value = clamp(Math.round(afterMaturity * scope), 1, MAX_VALUE);
    return { ratio, weekly, momentum, maturity, scope, anchor, afterMomentum, afterMaturity, value };
  }

  function compose(raw) {
    const s = validate(raw);
    const watch = new Set(s.watchlist);
    const peers = comparables(s.protocols);
    const rows = [];
    for (const p of s.protocols) {
      const classification = classify(p);
      // Only mandatory references are kept; exchange custody and wrappers do not flood the board.
      if (classification.status === 'reference' && !watch.has(p.slug)) continue;
      const age = p.listed_at === null ? NaN : (day(s.as_of) - day(p.listed_at)) / DAY;
      const row = {
        slug: p.slug, name: p.name, category: p.category, chains: [...p.chains],
        tvl_usd: p.tvl_usd, change_7d: p.change_7d, listed_at: p.listed_at, age_days: age >= 0 ? age : null,
        mcap_usd: p.mcap_usd, symbol: p.symbol, gecko_id: p.gecko_id, ...classification,
        watch: watch.has(p.slug), below_floor: p.tvl_usd < s.floor_usd, peer: multipleFor(p.category, peers)
      };
      row.implied_value_usd = evaluate(row).value;
      rows.push(row);
    }
    rows.sort((a, b) => b.implied_value_usd - a.implied_value_usd || cmp(a.slug, b.slug));
    return {
      schema: 'launchlens/v1', as_of: s.as_of, source: s.source, floor_usd: s.floor_usd,
      universe_count: s.protocols.length, watchlist_count: watch.size,
      rows: rows.map((r, i) => ({ ...r, rank: i + 1 }))
    };
  }

  g.LaunchlensModel = Object.freeze({ validate, evaluate, compose, cmp });
})(globalThis);
