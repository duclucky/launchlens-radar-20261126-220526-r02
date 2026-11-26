(function (g) {
  'use strict';
  const profiles = {
    veda: ['Ethereum', 'Teller and redemption queue', 'https://docs.veda.tech/architecture-and-flow-of-funds', '$50–$150 deposit asset', '20–35 min + any queue',
      'Match the Ethereum BoringVault and curator; check Teller assets, lock and allowlist.',
      'Preview Teller shares at the Accountant rate; verify the spender.',
      'Check the share lock and instant liquidity. For BoringQueue, verify maturity, solver and cancellation rules.'],
    upshift: ['Ethereum', 'Vault shares and epoch exit', 'https://docs.upshift.finance/contracts/vault-interface', '$50–$150 deposit asset', '20–30 min + settlement epoch',
      'Match a vault in the Ethereum registry; check the asset, capacity and any KYC gate.',
      'Preview shares and asset conversion; check minimums and lock terms.',
      'Check instant redemption and its fee, or note the redeemable epoch and separate claim.'],
    'steakhouse-financial': ['Ethereum', 'Morpho curator exposure', 'https://www.steakhouse.financial/docs/products/vault-products/current', '$0 research only', '20–30 min research',
      'Find an Ethereum vault on Morpho; verify Steakhouse as curator, the asset and vault version.',
      'Read adapter caps, loan collateral and fees; curator TVL is not vault liquidity.',
      'Compare the redeem preview to liquid assets. A Morpho vault share is not a Steakhouse token activity.'],
    gauntlet: ['Base', 'Morpho vault comparison', 'https://forum.morpho.org/t/gauntlet-delegate-platform/923', '$0 research only', '20–30 min research',
      'Find two Base Morpho vaults; verify Gauntlet as curator and match each underlying asset.',
      'Compare collateral, allocations, fees and idle liquidity, not curator TVL.',
      'Test a read-only redeem preview. Do not count Morpho usage as Gauntlet launch activity.'],
    usdd: ['Tron', 'Vault debtor walkthrough', 'https://docs.usdd.io/user-guide/close-a-vault', '$0 research only', '20–35 min research',
      'Check Tron collateral, mint limits, stability fees and liquidation ratio.',
      'Paper-test a collateral drawdown including stability fees and Tron resources.',
      'Verify loan and fee repayment before withdrawing all collateral. Skip live debt.'],
    'bittensor-dtao': ['Bittensor', 'Subnet pool quote audit', 'https://www.bittensor.com/docs/concepts/staking-pools', '$0 research only', '15–25 min research',
      'Select a subnet ID; check TAO/alpha liquidity and validator concentration.',
      'Compare same-size stake and unstake quotes for fees and price impact.',
      'Trace the reverse path into TAO; subnet alpha exposure is not a new launch.'],
    onre: ['Solana', 'Eligibility and redemption', 'https://docs.onre.finance/introduction/onre-tokenized-reinsurance-onyc', '$0 research only', '20–40 min research',
      'Read ONyc terms for Solana; direct mint and redeem require verified eligibility.',
      'Inspect NAV policy, reinsurance exposure and holding terms without funding.',
      'Note redemption windows, liquidity conditions and secondary transfer limits.'],
    symbiotic: ['Ethereum', 'Epoch and collateral checks', 'https://docs.symbiotic.fi/learn/core-concepts/vault', '$25–$100 collateral asset', '20–35 min + vault epoch',
      'Match Ethereum vault, collateral asset, networks and deposit cap.',
      'Preview shares and check delegation and slashing before taking exposure.',
      'Trace withdrawal request and later claim; record epoch and pending slash status.'],
    lagoon: ['Ethereum', 'Settlement and claim', 'https://docs.lagoon.finance/vault/deposit-and-withdraw-flows', '$50–$150 vault asset', '20–35 min + settlement',
      'Check curator, permissions and whether Ethereum vault entry is synchronous.',
      'Preview requested shares and who settles any queued deposit.',
      'Trace redeem request, settlement and claim; monitor pending status without assuming a date.'],
    tydro: ['Ink', 'Supply-only liquidity check', 'https://tydro.com/faq', '$25–$75 reserve asset', '15–25 min',
      'Find the Ink reserve in Supply; confirm asset contract, cap and withdrawals.',
      'Preview a supply. Check the collateral toggle and leave borrowing off.',
      'Inspect a full unwind in Dashboard Withdraw; monitor liquidity and paused status.'],
    'project-0': ['Solana', 'Native Bank supply', 'https://docs.marginfi.com/guides/lending-and-earning-yield', '$25–$75 reserve asset', '15–25 min',
      'Select a native Solana Bank, not an integrated venue; check mint and utilization.',
      'Preview one supply and keep borrowing at zero to avoid cross-venue health exposure.',
      'Inspect full withdrawal in the same Bank; check free liquidity and any existing collateral use.'],
    current: ['Sui', 'Isolated lend market', 'https://www.current.finance/', '$25–$75 reserve asset', '15–25 min',
      'In Current Lend on Sui, check an isolated market’s asset type and liquidity.',
      'Preview one supply; avoid Multiply, which introduces a leverage unwind.',
      'Review same-market withdrawal and reserve exit gas; check for a paused market.'],
    'cian-yield-layer': ['Ethereum', 'Strategy vault share audit', 'https://docs.cian.app/yieldlayer/for-users-quick-start/core-concepts-and-yield-layer-page-overview', '$50–$150 vault asset', '20–35 min + possible queue',
      'Check Vault Info for Ethereum assets and cap. Identify leverage or restaking.',
      'Preview the receipt without recycling it; strategy leverage may already apply.',
      'Find vault-specific net redemption; record liquidity, delay and loss conditions.'],
    curvance: ['Monad', 'Isolated supply lane', 'https://app.curvance.com/transparency.html', '$25–$75 reserve asset', '15–25 min',
      'Check the Monad pair, reserve, collateral rules and supply or debt caps.',
      'Preview a supply without borrowing or looping. Check that exits work first.',
      'Review full withdrawal and watch free liquidity; flag large borrower dependency.'],
    'extended-perps': ['Starknet', 'Vault, not leveraged trading', 'https://docs.extended.exchange/extended-resources/vault', '$0 research only', '20–30 min research',
      'Verify the vault and funding path support Starknet. Skip funded perps.',
      'Inspect XVS shares and mark-to-market rules, not an open trading position.',
      'Trace XVS redemption to exchange balance, then a separate wallet withdrawal.'],
    opentrade: ['Ethereum', 'Institutional access audit', 'https://docs.opentrade.io/', '$0 research only', '20–35 min research',
      'Confirm with the issuer which Ethereum product is documented; access and eligibility require onboarding.',
      'Read custody, product-specific term and minimum subscription without requesting access or funding.',
      'Record notice, settlement terms and the legal entity responsible for repayments.'],
    'plume-vaults': ['Plume Mainnet', 'Nest redemption audit', 'https://docs.nest.credit/about/liquidity-and-redemptions', '$0 research only', '20–30 min research',
      'Locate a Nest vault explicitly deployed on Plume Mainnet; verify share and redemption asset.',
      'Compare redeem quotes against liquidity, request limits and payout windows for that product.',
      'Check instant versus scheduled settlement. Vault shares are not a separate Plume launch.'],
    'polymarket-international': ['Polygon', 'Outcome and access audit', 'https://polymarket.com/transparency', '$0 research only', '15–25 min research',
      'Check jurisdiction and International market terms; stay read-only regardless of access.',
      'Compare order-book depth and read the exact outcome, settlement and dispute criteria.',
      'Record early exit liquidity versus redemption after the market resolves. Skip trades.']
  };

  const recipes = {
    Lending: ['Supply market', '$25–$75 reserve asset', '15–25 min', 3,
      'Match reserve asset, supply cap, pool utilization and any isolation rules.',
      'Preview a supply without borrowing, looping or adding other collateral.',
      'Preview full withdrawal; confirm free liquidity and check for paused exits.'],
    Dexs: ['Spot round trip', '$15–$40 swap asset', '10–20 min', 3,
      'Check the canonical router, asset identifiers and depth for one pair.',
      'Preview spot, not LP. Compare fees and minimum output to the reverse quote.',
      'Record round-trip slippage, approvals and routed hops; skip thin markets.'],
    'Collateral Markets': ['Collateral and unwind', '$25–$100 collateral asset', '20–35 min + any lock', 4,
      'Find a documented vault and check accepted assets, custody, cap and slash risk.',
      'Preview receipt accounting without reusing it in another strategy.',
      'Trace request and claim, first eligible exit and any slashing or pause conditions.'],
    'Liquidity Manager': ['Managed LP shares', '$40–$100 pool assets', '20–35 min', 4,
      'Check pool, price range, asset proportions, fees and withdrawal permissions.',
      'Preview share mint and internal swaps against a direct pool quote.',
      'Check full-share burn and monitor divergence from the original asset mix.'],
    'Basis Trading': ['Basis and exit audit', '$0 research only', '20–35 min research', 0,
      'Identify collateral, custodian, hedge venue and funding policy.',
      'Paper-test a funding reversal, margin shortfall and hedge outage.',
      'Record redemption windows, asset sell-down and custody exposure; do not fund.'],
    Derivatives: ['Margin and funding audit', '$0 research only', '20–30 min research', 0,
      'Check one market’s margin, settlement, funding and liquidation rules.',
      'Paper-test both legs, funding and mark/oracle divergence; skip funded orders.',
      'Verify an exit and trace exchange balance back to wallet withdrawal.'],
    RWA: ['Access and custody audit', '$0 research only', '25–45 min research', 0,
      'Identify issuer, custodian, legal claim and eligibility for one instrument.',
      'Check minimum subscription, NAV timing, transfer gates and fees without funding.',
      'Record redemption notice and windows; secondary transfers do not guarantee exit.'],
    CDP: ['Debt stress check', '$0 research only', '20–35 min research', 0,
      'Check accepted collateral, oracle, mint floor and liquidation threshold.',
      'Paper-test a collateral drawdown and depeg; add debt fees without borrowing.',
      'Check full repayment, fees and collateral release; note any dust balance rules.'],
    'Risk Curators': ['Curator mandate audit', '$0 research only', '20–30 min research', 0,
      'Identify the underlying lending platform and vault contracts.',
      'Compare caps, bad-debt responsibility and asset concentration by vault.',
      'Check vault exit liquidity or queue; curated TVL does not imply eligibility.'],
    Insurance: ['Cover and exclusions', '$0 research only', '20–40 min research', 0,
      'Read policy, covered events, exclusions, payout asset and access rules.',
      'Preview premium and deductible; check lock and claims assessor.',
      'Treat premium as spend, not capital. Read cancellation and expiry.'],
    Vault: ['Vault share and exit', '$40–$100 vault asset', '20–35 min + any queue', 4,
      'Verify official vault, asset, share token, cap and operator permissions.',
      'Preview share mint; check allocations, strategy fees and loss conditions.',
      'Preview full redemption; track claims, delay and net assets, not just shares.'],
    Reference: ['Read-only verification', '$0 research only', '15–30 min research', 0,
      'Check whether TVL is custody, attributed liquidity or asset exposure.',
      'Locate the official deployment and authorized users; do not assume public access.',
      'Record exit authority or monitoring source; do not shortlist as a launch.'],
    Unknown: ['Mechanics not verified', '$0 research only', '15–30 min research', 0,
      'Match an official product guide and registry to the listed chain.',
      'Record custody, eligibility, minimum capital and fees. Do not fund.',
      'Find exit rules and pause conditions, or monitor official notices only.']
  };

  const routeOrder = ['Base', 'Arbitrum', 'Optimism', 'Solana', 'Sui', 'Ink', 'Monad', 'Ethereum'];
  function fees(chain, count) {
    if (!count) return '$0 for read-only research';
    const gas = chain === 'Ethereum' ? '$6–$45' :
      ['Base', 'Arbitrum', 'Optimism', 'Solana', 'Sui', 'Ink', 'Monad'].includes(chain) ? '$0.10–$6' : '$1–$15';
    return gas + ' gas reserve estimate for up to ' + count + ' actions; excludes protocol fees, slippage and any bridge';
  }
  function plan(row) {
    const custom = Object.hasOwn(profiles, row.slug) ? profiles[row.slug] : null;
    const match = custom && row.chains.includes(custom[0]) ? custom : null;
    const chain = match ? match[0] : routeOrder.find(c => row.chains.includes(c)) || row.chains[0] || null;
    const chosen = row.status === 'reference' && row.category !== 'Risk Curators' ? 'Reference' :
      ['Onchain Capital Allocator', 'Yield', 'Yield Aggregator', 'Farm'].includes(row.category) ? 'Vault' :
      ['Options', 'Synthetics', 'Interest Rate Derivatives'].includes(row.category) ? 'Derivatives' :
      Object.hasOwn(recipes, row.category) ? row.category : 'Unknown';
    const [title, capital, time, count, inspect, preview, exit] = match
      ? [match[1], match[3], match[4], match[3].startsWith('$0') ? 0 : 4, ...match.slice(5)]
      : recipes[chosen];
    const budget = fees(chain, count);
    const route = chain || 'no snapshot chain';
    return {
      chain, title, capital, fee: budget, time, doc: match ? match[2] : null,
      mode: count ? 'Conditional rehearsal' : 'Read-only research',
      steps: [
        'Verify — ' + row.name.slice(0, 110) + ' / ' + route.slice(0, 80) + '. ' + inspect,
        'Budget — Capital: ' + capital + '; not a protocol minimum or guaranteed recoverable. Non-recoverable fee planning: ' + budget + '. Active effort: ' + time + '. Use current quotes before any decision.',
        'Rehearse — ' + preview,
        'Exit / monitor — ' + exit,
        match ? 'Primary reference — ' + match[2] + ' (mechanics only; recheck access, deployed version and terms; no reward assumed).' :
          'Go/no-go — If the official route on ' + route.slice(0, 80) + ' is unavailable or cannot be independently confirmed, do not transact; keep this as a research note.'
      ]
    };
  }
  g.LaunchlensPlans = Object.freeze({ plan });
})(globalThis);
