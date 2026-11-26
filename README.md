# Launchlens

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![Rank](https://make.fun/badge/token-radar-01/duclucky/launchlens-radar-20261126-220526-r02/rank.svg)](https://make.fun/bounty/token-radar-01)
[![Reward](https://make.fun/badge/token-radar-01/duclucky/launchlens-radar-20261126-220526-r02/reward.svg)](https://make.fun/bounty/token-radar-01)

An offline protocol-research workbench. Start with entries where DefiLlama records no token, look below the watchlist floor, and inspect the valuation and the manual entry/exit research for each protocol.

## Run locally

Use Node.js 22.18+ and the bounty kit's frozen input. Nothing to install.

```sh
node main.ts --input /path/to/kit/input/snapshot.json --output-dir ../launchlens-output
```

Use a new or empty output directory outside the repository, then open its `dashboard/index.html` directly in a browser. `--input` also accepts the directory containing `snapshot.json`. Default grader locations are `/input/snapshot.json` and `/output`; `--output-dir` overrides `MAKEFUN_OUTPUT_DIR`. For a local board-only build, use `--preview` to skip captures and the dossier. The checked-in captures document the sealed bounty input and are not recaptured automatically for other inputs.

The program generates `board.json` and `data.js` from the same data and uses the unmodified kit SDK for `dossier.json`. `dashboard/model.js` is the shared, deterministic model used for both the board and browser valuation scenarios. Lenses and filters preserve the global rank.

## Read the board

- **Candidate** means the snapshot records no ticker, CoinGecko ID or positive token market cap. This is not proof a token doesn't exist. **Token recorded** rows are context, not launch leads. **Reference only** preserves watchlist entries where attributed TVL or an existing product makes a launch interpretation inappropriate.
- The base estimate multiplies recorded TVL by a robust sector/broad market-cap-to-TVL anchor, then applies bounded seven-day momentum, tracking age, and a reference-scope adjustment where applicable. Missing age and momentum are neutral; the scenario range widens. These are sensitivity cases, not statistical confidence or forecasts of token prices or rewards.
- Field plans are manual research. Capital at risk, non-recoverable fee budgets and time are separate estimates, not protocol minimums or live quotes. Check the current official deployment, access rules and exit before acting. The dashboard has no wallet connection or transaction controls.

Original application code and inline artwork are released under the [MIT License](LICENSE). The unmodified make.fun kit dossier helper is vendored at `vendor/makefun-board.ts`.
