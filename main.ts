// Clean Flip — a tight early paper bot for the Pump.fun Sharpe Sprint.
// Buys only fresh launches whose opening tape shows real, broad buy pressure,
// then exits fast: +18% take-profit, -7% stop, a 5% trail once +10% up, or 60
// slots max. Small 0.03 SOL stakes keep every loss tiny and the equity curve
// smooth — what an hourly Sharpe rewards. Deterministic: no clock, no random.
import { createInterface } from "node:readline";

const SOL = 1000000000n, STAKE = 30000000n, MINBUY = 10000000n, FEE = 105000n;
const MAXAGE = 10, HOLD = 40, MAXPOS = 5;

type Coin = {
  cs: number; cr: string; vq0: bigint; vt0: bigint; vq: bigint; vt: bigint;
  rq: bigint; devBuy: bigint; devSold: boolean; buyers: Set<string>;
  buy: bigint; sell: bigint; done: boolean; complete: boolean;
};
const coins = new Map<string, Coin>();
const held = new Map<string, { slot: number; best: bigint }>();
const pend = new Map<string, { mint: string; amt: bigint }>();
let cash = 10000000000n, n = 0;
let maxPos = 5, maxOrd = 16;

function val(tok: bigint, c: Coin): bigint {
  return c.vt ? (tok * c.vq) / c.vt : 0n;
}

// A launch is buyable 1-10 slots after creation: real SOL at least 1 (so the
// 1%-of-reserve cap still allows the 0.01 SOL round-trip floor), creator not
// sold and not overloaded, 3-6 distinct outside buyers, net outside inflow
// at least 0.15 SOL, price flat-to-up but no more than +30% from creation.
function ok(c: Coin, slot: number): boolean {
  const age = slot - c.cs;
  return age >= 1 && age <= MAXAGE && !c.done && !c.complete &&
    c.rq >= SOL && !c.devSold && c.devBuy <= 2n * SOL &&
    c.buyers.size >= 3 && c.buyers.size <= 6 &&
    c.buy - c.sell >= 3n * SOL / 20n &&
    c.vq * c.vt0 >= c.vq0 * c.vt &&
    c.vq * c.vt0 * 100n <= c.vq0 * c.vt * 130n;
}

function decide(m: any): any[] {
  const orders: any[] = [];
  const pos = new Map<string, { tok: bigint; cost: bigint }>();
  for (const p of m.account.positions)
    pos.set(p.mint, { tok: BigInt(p.token_amount), cost: BigInt(p.cost_lamports) });
  // Exits first: take profit, stop out, trail, time out, or creator sold.
  for (const [mint, p] of pos) {
    const c = coins.get(mint);
    if (!c || c.complete) continue;
    const v = val(p.tok, c);
    let h = held.get(mint);
    if (!h) { h = { slot: m.slot, best: v }; held.set(mint, h); }
    if (v > h.best) h.best = v;
    if (v * 100n >= p.cost * 118n || v * 100n <= p.cost * 93n ||
      (h.best * 100n >= p.cost * 110n && v * 100n <= h.best * 95n) ||
      m.slot - h.slot >= 60 || c.devSold) {
      orders.push({ side: "sell", client_id: `o${++n}`, mint,
        token_amount: p.tok.toString(), max_slippage_bps: 10000 });
      held.delete(mint);
      c.done = true;
    }
  }
  // Entries: one small buy per qualifying launch, in first-seen order.
  const open = new Set(pos.keys());
  for (const p of pend.values()) open.add(p.mint);
  let free = cash;
  for (const p of pend.values()) free -= p.amt + FEE;
  for (const [mint, c] of coins) {
    if (orders.length >= maxOrd || open.size >= MAXPOS) break;
    if (!ok(c, m.slot)) continue;
    const cap = c.rq / 100n;
    const amt = cap < STAKE ? cap : STAKE;
    if (amt < MINBUY || free < amt + FEE) continue;
    const id = `o${++n}`;
    orders.push({ side: "buy", client_id: id, mint,
      quote_lamports: amt.toString(), max_slippage_bps: 10000 });
    pend.set(id, { mint, amt });
    free -= amt + FEE;
    open.add(mint);
    c.done = true;
  }
  return orders;
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
for await (const line of rl) {
  if (!line.trim()) continue;
  const m = JSON.parse(line);
  if (m.type === "hello") {
    cash = BigInt(m.capital.lamports);
    maxPos = m.caps.max_open_positions;
    maxOrd = m.caps.max_orders_per_batch;
    continue;
  }
  if (m.type === "done") process.exit(0);
  cash = BigInt(m.account.cash_lamports);
  for (const f of m.fills) pend.delete(f.client_id);
  for (const k of m.marks) {
    const c = coins.get(k.mint);
    if (c) {
      c.vq = BigInt(k.virtual_quote_reserves);
      c.vt = BigInt(k.virtual_token_reserves);
      c.rq = BigInt(k.real_quote_reserves);
    }
  }
  for (const e of m.events) {
    if (e.event === "CreateEvent") {
      coins.set(e.mint, { cs: e.slot, cr: e.creator,
        vq0: BigInt(e.virtual_quote_reserves), vt0: BigInt(e.virtual_token_reserves),
        vq: BigInt(e.virtual_quote_reserves), vt: BigInt(e.virtual_token_reserves),
        rq: 0n, devBuy: 0n, devSold: false, buyers: new Set(),
        buy: 0n, sell: 0n, done: false, complete: false });
    } else if (e.event === "TradeEvent") {
      let c = coins.get(e.mint);
      if (!c) {
        c = { cs: e.slot, cr: e.creator, vq0: BigInt(e.virtual_quote_reserves),
          vt0: BigInt(e.virtual_token_reserves), vq: 0n, vt: 0n, rq: 0n,
          devBuy: 0n, devSold: false, buyers: new Set(), buy: 0n, sell: 0n,
          done: false, complete: false };
        coins.set(e.mint, c);
      }
      c.vq = BigInt(e.virtual_quote_reserves);
      c.vt = BigInt(e.virtual_token_reserves);
      c.rq = BigInt(e.real_quote_reserves);
      const sol = BigInt(e.sol_amount);
      if (e.is_buy) {
        if (e.user === c.cr) { if (e.slot === c.cs) c.devBuy += sol; }
        else { c.buyers.add(e.user); c.buy += sol; }
      } else {
        c.sell += sol;
        if (e.user === c.cr) c.devSold = true;
      }
    } else {
      const c = coins.get(e.mint);
      if (c) c.complete = true;
    }
  }
  const orders = decide(m);
  process.stdout.write(JSON.stringify({ type: "reply", seq: m.seq, orders }) + "\n");
}
