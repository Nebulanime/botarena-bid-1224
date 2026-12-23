// BotArena deterministic bidding strategy.
//
// Auction shape (from the kit spec): each row is
//   order size ceiling capacity seat
// A bid is valid iff bid > cost (= 3*size), bid <= ceiling and
// size <= capacity; otherwise the only legal answer is "pass".
// Lower bids win and seat 1 wins ties, so profit on a win is
// (bid - cost) and the whole game is choosing a margin above cost:
// a margin of 1 maximises win probability but earns almost nothing
// and burns scarce capacity, while a fat margin earns more per win
// but loses to aggressive opponents.
//
// Strategy:
//   * Never emit an invalid bid: rows with no legal bid pass, and
//     every computed bid is clamped into (cost, ceiling] at the end.
//   * Scarcity pricing: compare remaining capacity with the demand
//     still to come (orders after this one, at an average winnable
//     size). When capacity is plentiful relative to what is left --
//     especially late, near order 30 -- bid aggressively close to
//     cost+1 so capacity is not wasted unused. When capacity is
//     scarce relative to remaining orders, demand a larger margin
//     per unit of capacity, and pass early, large, thin-margin
//     orders outright so the capacity survives for richer orders.
//   * Size scaling: the target margin grows with size at roughly
//     1.5 per unit plus a scarcity premium. Capacity (at most 24
//     units against 30 orders) is the binding constraint, so each
//     unit has a high shadow price: winning a thin order early is
//     worse than losing it, because the burned capacity could have
//     taken a richer order later.
//   * Seat adjustment: seat 1 wins ties, so it can hold its target
//     margin -- and at cost+1 it cannot be beaten at all. Seat 2
//     loses ties, so it shaves one off a target margin of 3+
//     (still valid) to convert would-be tie losses into wins, and
//     in spend-it-or-lose-it spots it asks for a margin of 2,
//     since cost+1 from seat 2 loses to the most aggressive
//     opponents regardless.
//   * Thin ceilings: if the ceiling only allows a margin below the
//     target, take what is offered when capacity is abundant or the
//     game is nearly over; pass when it is early, capacity is
//     scarce and the margin per unit is poor.
//
// Fully deterministic: no randomness, no clock, no environment
// input. The same input file always produces byte-identical output.

const fs = require("fs");

function decide(order, size, ceiling, capacity, seat) {
  const cost = 3 * size;
  const maxMargin = ceiling - cost;

  // No legal bid exists: mandatory pass.
  if (size > capacity || maxMargin < 1) return "pass";

  const remaining = Math.max(0, 30 - order); // orders after this one

  // Expected winnable demand still to come: roughly half of the
  // remaining orders at average size 3, plus this order. If our
  // capacity covers that, capacity is abundant (scarcity 0); the
  // less it covers, the scarcer each unit is.
  const demand = 1.6 * remaining + size;
  let scarcity = demand > 0 ? 1 - capacity / demand : 0;
  if (scarcity < 0) scarcity = 0;
  if (scarcity > 1) scarcity = 1;

  // Capacity that cannot plausibly be spent later should be spent
  // now at almost any positive margin.
  const abundant = capacity >= size + 3 * remaining;

  // Pass rule: early, scarce, big and thin. Keeping the capacity
  // is worth more than the small margin on offer.
  const marginPerUnit = maxMargin / size;
  if (!abundant && remaining >= 8 && scarcity > 0.55 && size >= 3 && marginPerUnit < 0.9) {
    return "pass";
  }
  if (!abundant && remaining >= 15 && scarcity > 0.8 && marginPerUnit < 0.7) {
    return "pass";
  }

  // Target total margin above cost.
  let target;
  if (abundant || remaining <= 1) {
    // Spend-it-or-lose-it capacity. Seat 1 bidding cost+1 cannot be
    // beaten (it wins the tie at the lowest legal bid), so it locks
    // in a guaranteed unit of profit. Seat 2 at cost+1 still loses
    // every tie and can never beat a cost+1 opponent anyway, so it
    // asks for 2 instead: same outcome against the most aggressive
    // opponents, double the profit against everyone else.
    target = seat === 2 ? 2 : 1;
  } else {
    // Capacity is the binding constraint (30 orders chase at most
    // 24 units), so the shadow price of a unit is high: ask roughly
    // 1.5 per unit of size plus a scarcity premium. Winning a thin
    // order early is worse than losing it, because the capacity it
    // burns could have taken a richer order later; opponents who
    // grab everything cheap exhaust their capacity and leave the
    // late orders uncontested.
    target = 1 + Math.round((size - 1) * 1.5 + scarcity * 4);
    // Seat 2 loses ties: shave one when the margin can afford it,
    // converting would-be tie losses at the target into wins.
    if (seat === 2 && target >= 3) target -= 1;
  }

  let margin = Math.min(target, maxMargin);
  if (margin < 1) margin = 1;

  let bid = cost + margin;

  // Final safety clamp: a bid must satisfy cost < bid <= ceiling.
  if (bid <= cost) bid = cost + 1;
  if (bid > ceiling) bid = ceiling;
  if (bid <= cost || bid > ceiling || size > capacity) return "pass";
  return String(bid);
}

function main() {
  const files = fs.readdirSync("/input").filter((f) => f.endsWith(".in")).sort();
  if (files.length === 0) return;
  const name = files[0];
  const id = name.slice(0, -3);
  const text = fs.readFileSync("/input/" + name, "utf8");
  const lines = text.split("\n").filter((l) => l.trim().length > 0);
  const n = parseInt(lines[0], 10);
  const out = [];
  for (let i = 0; i < n; i++) {
    const parts = (lines[i + 1] || "").trim().split(/\s+/).map((x) => parseInt(x, 10));
    const order = parts[0], size = parts[1], ceiling = parts[2];
    const capacity = parts[3], seat = parts[4];
    if (parts.length < 5 || parts.some((x) => !Number.isFinite(x))) {
      out.push("pass");
    } else {
      out.push(decide(order, size, ceiling, capacity, seat));
    }
  }
  fs.mkdirSync("/output", { recursive: true });
  fs.writeFileSync("/output/" + id + ".out", out.join("\n") + "\n");
}

main();
