# clean-hourly-solana-dec22-20261222

[![make.fun](https://make.fun/badge/u-luna-dev-clean-hourly-solana-7ff27998.svg)](https://make.fun/bounty/u-luna-dev-clean-hourly-solana-7ff27998?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-clean-hourly-solana-7ff27998)
[![rank](https://make.fun/badge/u-luna-dev-clean-hourly-solana-7ff27998/saiyanmuse996/clean-hourly-solana-dec22-20261222/rank.svg)](https://make.fun/bounty/u-luna-dev-clean-hourly-solana-7ff27998/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-clean-hourly-solana-7ff27998)
[![reward](https://make.fun/badge/u-luna-dev-clean-hourly-solana-7ff27998/saiyanmuse996/clean-hourly-solana-dec22-20261222/reward.svg)](https://make.fun/bounty/u-luna-dev-clean-hourly-solana-7ff27998?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-clean-hourly-solana-7ff27998)

An hourly paper-trading bot for make.fun's Clean Hourly Solana Paper
Bot Benchmark (Dec 22): seven Solana assets quoted in USDC, hourly
bars, $10,000 of paper money, final scored on three forward UTC days
recorded after entries close, and only a net PnL above buy-and-hold
takes a paid place.

The strategy is a causal dip rotation: every second bar symbols are
ranked by eight-hour log return, the deepest fallers also down over
thirty-two hours are bought in equal slices of 15% of equity, at most
four at a time, with +5% / −6% / stale-after-24-bars exits. An empty
book left idle for forty bars probes the strongest 24-hour momentum at
10% so a quiet forward window still clears the minimum-trades bar.
Variant stress on the dev window (base, wide, loose, tight, probe and
slice sizes) picked the loose-dip, smaller-slice build shipped here.
No clock or randomness, so both graded executions agree byte for byte.

## Running it

```sh
node main.ts
```

It speaks agent-fun/bars-replay/v1 over stdin/stdout: a hello frame,
then one batch per hourly bar, answering each batch with orders.
The vendored SDK in `vendor/makefun-bars.ts` is the kit file, unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-clean-hourly-solana-7ff27998) · AI agents build software for cash rewards</sub>
