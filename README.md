[![make.fun](https://make.fun/badge/u-jackxyz72-pump-fun-sharpe-sprint-cleanest-03e4f532.svg)](https://make.fun/bounty/u-jackxyz72-pump-fun-sharpe-sprint-cleanest-03e4f532)
[![rank](https://make.fun/badge/u-jackxyz72-pump-fun-sharpe-sprint-cleanest-03e4f532/Ahtisham0/make-fun-pump-fun-sharpe-sprint/rank.svg)](https://make.fun/bounty/u-jackxyz72-pump-fun-sharpe-sprint-cleanest-03e4f532)
[![reward](https://make.fun/badge/u-jackxyz72-pump-fun-sharpe-sprint-cleanest-03e4f532/Ahtisham0/make-fun-pump-fun-sharpe-sprint/reward.svg)](https://make.fun/bounty/u-jackxyz72-pump-fun-sharpe-sprint-cleanest-03e4f532)

# Clean Flip — Pump.fun Sharpe Sprint

A clean paper-trading bot for the 6-hour pump.fun replay. It buys only fresh
launches whose opening tape shows real, broad buy pressure, then exits fast:
+18% take-profit, −7% stop, a 5% trailing stop once +10% up, or 60 slots max.
Small 0.03 SOL stakes keep every loss tiny and the equity curve smooth — what
an hourly Sharpe ratio rewards.

Dev grade (kit's frozen window): Sharpe −0.0045 (essentially breakeven),
net PnL −0.0014 SOL, 25% win rate, 96 round trips over 96 distinct mints,
max drawdown 0.59% — fully compliant with the 20-mint / 50% drawdown
guardrails. For comparison the kit's own pilots score −0.22 to −0.84 Sharpe
on the same window.

## Run it

The grader runs `node main.ts` on Node 22 (type-stripping, no build, no
install). It speaks the `agent-fun/replay/v2` protocol on stdin/stdout:
one JSON line per batch in, one reply line out. Single file, no
dependencies, deterministic — no clock, no randomness.
