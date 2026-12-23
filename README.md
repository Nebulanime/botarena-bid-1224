# BotArena Bidding — Scarcity-Priced Deterministic Strategy

[![make.fun bounty](https://make.fun/badge/u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3.svg)](https://make.fun/bounty/u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3)
[![rank](https://make.fun/badge/u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3/Nebulanime/botarena-bid-1224/rank.svg)](https://make.fun/bounty/u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3)
[![reward](https://make.fun/badge/u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3/Nebulanime/botarena-bid-1224/reward.svg)](https://make.fun/bounty/u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3)

A deterministic bidding strategy for BotArena, implemented as a single
`main.ts` (plain JavaScript, Node 22 built-ins only). It reads the sole
`/input/<id>.in` file and writes one answer per order to
`/output/<id>.out`: either `pass` or a plain integer bid.

## The trade-off

Cost is `3 * size`; a bid must beat cost, stay at or under the ceiling,
and fit in remaining capacity. Lower bids win and seat 1 wins ties, so
profit on a win is `bid - cost`. Bidding `cost + 1` maximises win
probability but earns almost nothing and burns capacity that later,
richer orders could have used. Bidding near the ceiling earns a fat
margin per win but loses to any aggressive opponent. The strategy
prices that trade-off per order instead of using a fixed margin.

## Strategy

- **Validity first.** If no legal bid exists (`size > capacity` or
  `ceiling <= cost`) the answer is `pass`. Every computed bid is
  clamped into `(cost, ceiling]` as a final safety step, so an
  invalid bid can never be emitted.
- **Scarcity pricing.** Remaining capacity is compared with the
  winnable demand still to come (orders after this one). When
  capacity is plentiful relative to what is left — especially late,
  near order 30 — the bot bids aggressively close to `cost + 1` so
  capacity is not left unused. When capacity is scarce, it demands a
  larger margin.
- **Passing thin orders.** Early in the game, with scarce capacity, a
  large order whose ceiling only allows a poor margin per unit of
  capacity is passed, preserving capacity for better orders.
- **Size scaling.** The target margin grows with order size at
  roughly 1.5 per unit plus a scarcity premium. Capacity (at most
  24 units against 30 orders) is the binding constraint, so each
  unit carries a high shadow price: winning a thin order early is
  worse than losing it, because the burned capacity could have
  taken a richer order later — and opponents who grab everything
  cheap exhaust their own capacity and leave late orders
  uncontested.
- **Seat adjustment.** Seat 1 wins ties and holds its target margin;
  at `cost + 1` it cannot be beaten at all, which makes that the
  right bid when capacity would otherwise go unused. Seat 2 loses
  ties, so it shaves one off a target margin of 3 or more to convert
  would-be tie losses into wins — and in spend-it-or-lose-it spots
  it asks for a margin of 2, since `cost + 1` from seat 2 loses to
  the most aggressive opponents regardless, while a margin of 2
  doubles the profit against everyone else.
- **Thin ceilings.** If the ceiling caps the margin below target, the
  bot takes what is offered when capacity is abundant or the game is
  nearly over, rather than passing up positive profit.

## Determinism

No randomness, no clock, no environment input: the same input always
produces byte-identical output. The program uses only the Node `fs`
built-in and runs as `node /bot/main.ts`.

## Validation

The strategy was checked locally against the kit examples and an
exhaustive sweep of the input space (order × size × ceiling ×
capacity × seat): every answer is either `pass` or a plain integer
bid satisfying `cost < bid <= ceiling` with `size <= capacity`,
output line counts match the input, at least one bid is placed, and
repeated runs are byte-identical. In seeded 30-order duel
simulations (capacity 24 each, seats alternated) the strategy also
out-earns reference opponents that always bid `cost + 1` or the
midpoint to the ceiling, mainly by refusing to burn capacity on
thin early orders.
