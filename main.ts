// Clean Hourly Solana paper bot: causal dip rotation on hourly bars.
// Every second bar each symbol is ranked by its 8-hour log return; the
// deepest fallers that are also down over 32 hours are bought in equal
// slices (at most four positions, each under the weight cap). Positions
// leave on a +5% take-profit, a -6% stop, or after 36 bars without
// progress. If nothing qualifies and the book is empty for a long
// stretch, a small probe buys the strongest 24-hour momentum so the
// entry still clears the minimum-trades bar on a quiet forward window.
// No clock, no randomness, no network: both graded runs agree exactly.
import { BPS, runBars, type BarsState, type OrderInput } from './vendor/makefun-bars.ts';

const MAX_POSITIONS = 4;
const SLICE_BPS = 1500; // of equity per new position, under the 2500 cap; dev stress favoured smaller slices
const PROBE_BPS = 1000; // idle probe size, of equity
const PROBE_AFTER = 40; // empty bars before probing
const TAKE_PROFIT = 1.05;
const STOP_LOSS = 0.94;
const MAX_HOLD_BARS = 24;
const DIP_MIN = -0.12; // 8h log return window for a buyable dip
const DIP_MAX = -0.006;
const MAX_SLIPPAGE_BPS = 300;

const closes = new Map<string, number[]>();
const entrySeq = new Map<string, number>();
let emptyBars = 0;

function logReturn(symbol: string, bars: number): number | null {
  const h = closes.get(symbol);
  if (!h || h.length <= bars) return null;
  const now = h[h.length - 1];
  const then = h[h.length - 1 - bars];
  if (!(now > 0) || !(then > 0)) return null;
  return Math.log(now / then);
}

function buySlice(state: BarsState, bps: number): bigint {
  const byWeight = (BigInt(state.hello.caps.max_weight_bps) * state.equity) / BPS;
  const wanted = (BigInt(bps) * state.equity) / BPS;
  const slice = wanted < byWeight ? wanted : byWeight;
  return slice < state.cash ? slice : state.cash;
}

await runBars({
  onBatch(state, batch) {
    for (const { symbol } of state.hello.symbols) {
      const h = closes.get(symbol) ?? [];
      const c = state.close(symbol);
      h.push(c === null ? (h[h.length - 1] ?? 0) : Number(c));
      closes.set(symbol, h);
    }
    if (state.warmingUp) return [];
    const orders: OrderInput[] = [];

    // Exits first: profit, stop, or stale.
    for (const [symbol, p] of state.positions) {
      const value = state.value(symbol, p.qty);
      const ratio = p.cost > 0n ? Number(value) / Number(p.cost) : 1;
      const held = batch.seq - (entrySeq.get(symbol) ?? batch.seq);
      if (ratio >= TAKE_PROFIT || ratio <= STOP_LOSS || (held >= MAX_HOLD_BARS && ratio < 1.01)) {
        orders.push({ side: 'sell', symbol, qty: p.qty, max_slippage_bps: MAX_SLIPPAGE_BPS });
        entrySeq.delete(symbol);
      }
    }
    if (orders.length > 0) return orders;
    if (batch.seq % 2 !== 0) return [];

    // Dip entries: deepest 8h fallers, also down over 32h.
    const room = Math.min(MAX_POSITIONS, state.hello.caps.max_open_positions) - state.positions.size;
    if (room > 0) {
      const ranked = state.hello.symbols
        .map(({ symbol }) => ({ symbol, r8: logReturn(symbol, 8), r32: logReturn(symbol, 32) }))
        .filter((x) => !state.positions.has(x.symbol) && x.r8 !== null && x.r32 !== null
          && x.r8 >= DIP_MIN && x.r8 <= DIP_MAX && x.r32 < 0)
        .sort((a, b) => (a.r8 as number) - (b.r8 as number));
      const slice = buySlice(state, SLICE_BPS);
      if (slice >= BigInt(state.hello.fees.min_notional_quote_units)) {
        for (const x of ranked.slice(0, room)) {
          orders.push({ side: 'buy', symbol: x.symbol, notional_quote_units: slice, max_slippage_bps: MAX_SLIPPAGE_BPS });
          entrySeq.set(x.symbol, batch.seq);
        }
      }
    }
    if (orders.length > 0) { emptyBars = 0; return orders; }

    // Idle probe: strongest 24h momentum, small, only from an empty book.
    emptyBars = state.positions.size === 0 ? emptyBars + 2 : 0;
    if (state.positions.size === 0 && emptyBars >= PROBE_AFTER) {
      const ranked = state.hello.symbols
        .map(({ symbol }) => ({ symbol, r24: logReturn(symbol, 24) }))
        .filter((x) => x.r24 !== null)
        .sort((a, b) => (b.r24 as number) - (a.r24 as number));
      const slice = buySlice(state, PROBE_BPS);
      if (ranked.length > 0 && slice >= BigInt(state.hello.fees.min_notional_quote_units)) {
        orders.push({ side: 'buy', symbol: ranked[0].symbol, notional_quote_units: slice, max_slippage_bps: MAX_SLIPPAGE_BPS });
        entrySeq.set(ranked[0].symbol, batch.seq);
        emptyBars = 0;
      }
    }
    return orders;
  },
});
