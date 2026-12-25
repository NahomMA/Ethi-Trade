import { BUY, SELL, type Side } from '../market/book';
import { CLOSE_TICK, phaseAt, PREOPEN_TICKS, type Moment } from '../market/clock';
import { INSTRUMENTS, SYMBOLS } from '../market/instruments';
import type { Session } from '../market/session';

/** All money is in santim (1/100 Birr); all prices are in the instrument's ticks. */
export const STARTING_CASH = 100_000_00;
/** Commission per side. A modelling assumption: ESX broker fees vary. */
export const FEE_RATE = 0.003;

const REFILL_TICKS = 40;
const EQUITY_TICKS = 40;
const EQUITY_POINTS = 600;
const FILLS_KEPT = 200;

export interface OrderRequest {
  symbol: string;
  side: Side;
  qty: number;
  /** Limit price in ticks; null for a market order. */
  limit: number | null;
}

export interface OpenOrder {
  id: number;
  symbol: string;
  side: Side;
  qty: number;
  filled: number;
  limit: number;
  isMarket: boolean;
  /** Shares ahead of this order at its price. */
  queue: number;
}

export interface Fill {
  id: number;
  orderId: number;
  symbol: string;
  side: Side;
  qty: number;
  price: number;
  fee: number;
  session: number;
  tick: number;
}

export interface Position {
  qty: number;
  /** What the shares held cost in total, fees included. */
  cost: number;
}

export interface Account {
  version: 1;
  cash: number;
  positions: Record<string, Position>;
  orders: OpenOrder[];
  fills: Fill[];
  realised: number;
  fees: number;
  /** [session, tick, equity] */
  equity: [number, number, number][];
  dayStart: { session: number; equity: number };
  seen: Moment;
  nextId: number;
}

export type Rejection =
  | 'closed'
  | 'quantity'
  | 'band'
  | 'funds'
  | 'shares'
  | 'liquidity';

export type OrderResult = { ok: true; filled: number } | { ok: false; reason: Rejection };

export function openAccount(moment: Moment): Account {
  return {
    version: 1,
    cash: STARTING_CASH,
    positions: {},
    orders: [],
    fills: [],
    realised: 0,
    fees: 0,
    equity: [[moment.session, moment.tick, STARTING_CASH]],
    dayStart: { session: moment.session, equity: STARTING_CASH },
    seen: moment,
    nextId: 1,
  };
}

const tickOf = (symbol: string) => INSTRUMENTS[SYMBOLS.indexOf(symbol)]!.tick;
const withFee = (gross: number) => Math.round(gross * (1 + FEE_RATE));

/**
 * Fills one investor's orders against the simulated book.
 *
 * The market is shared by every visitor, so personal orders never move it.
 * They still pay for liquidity: market orders walk the real depth, what they
 * consume takes time to refill, and limit orders wait their turn in the queue.
 */
export class Broker {
  private readonly consumed = new Map<string, { qty: number; tick: number }>();

  constructor(readonly account: Account) {}

  submit(request: OrderRequest, session: Session): OrderResult {
    const { symbol, side, qty } = request;
    const phase = phaseAt(session.tick);
    if (phase === 'closed') return { ok: false, reason: 'closed' };
    if (!Number.isInteger(qty) || qty <= 0) return { ok: false, reason: 'quantity' };

    const { low, high } = session.book;
    const limit = request.limit ?? (side === BUY ? high : low);
    if (!Number.isInteger(limit) || limit < low || limit > high) return { ok: false, reason: 'band' };
    if (side === SELL && qty > this.sellable(symbol)) return { ok: false, reason: 'shares' };

    const isMarket = request.limit === null;
    const order: OpenOrder = {
      id: this.account.nextId,
      symbol,
      side,
      qty,
      filled: 0,
      limit,
      isMarket,
      queue: 0,
    };

    if (phase === 'preopen') {
      if (side === BUY && this.reservation(order) > this.buyingPower) return { ok: false, reason: 'funds' };
      this.account.nextId++;
      this.account.orders.push(order);
      return { ok: true, filled: 0 };
    }

    const plan = this.plan(order, session);
    const immediate = plan.reduce((sum, level) => sum + level.qty, 0);
    if (isMarket && immediate === 0) return { ok: false, reason: 'liquidity' };
    if (side === BUY) {
      const spend = plan.reduce((sum, l) => sum + l.qty * l.price * tickOf(symbol), 0);
      const rest = isMarket ? 0 : (qty - immediate) * limit * tickOf(symbol);
      if (withFee(spend + rest) > this.buyingPower) return { ok: false, reason: 'funds' };
    }

    this.account.nextId++;
    for (const level of plan) this.fill(order, level.price, level.qty, session);
    if (!isMarket && order.filled < qty) {
      order.queue = session.book.depthAt(side, limit);
      this.account.orders.push(order);
    }
    return { ok: true, filled: order.filled };
  }

  cancel(id: number): void {
    this.account.orders = this.account.orders.filter((o) => o.id !== id);
  }

  /** Applies one market tick to every open order in this instrument. */
  onTick(session: Session): void {
    const symbol = session.instrument.symbol;
    for (const order of this.account.orders) {
      if (order.symbol === symbol) this.work(order, session);
    }
    this.account.orders = this.account.orders.filter(
      (o) => o.filled < o.qty && !(o.symbol === symbol && session.tick >= CLOSE_TICK),
    );
  }

  private work(order: OpenOrder, session: Session): void {
    const tick = session.tick - 1;
    if (tick < PREOPEN_TICKS) return;
    if (tick === PREOPEN_TICKS) {
      const auction = session.trades[0];
      if (auction && (order.limit - auction.price) * order.side >= 0) {
        this.fill(order, auction.price, order.qty - order.filled, session);
      } else {
        order.queue = session.book.depthAt(order.side, order.limit);
      }
      return;
    }
    for (const level of this.plan(order, session)) this.fill(order, level.price, level.qty, session);
    for (const trade of session.trades) {
      const left = order.qty - order.filled;
      if (left === 0) return;
      const through = (order.limit - trade.price) * order.side;
      if (trade.side === order.side || through < 0) continue;
      const passed = through > 0 ? 0 : Math.min(order.queue, trade.qty);
      order.queue -= passed;
      const available = trade.qty - passed;
      if (available > 0) this.fill(order, order.limit, Math.min(left, available), session);
    }
    order.queue = Math.min(order.queue, session.book.depthAt(order.side, order.limit));
  }

  /** The levels this order could take right now, best first. */
  private plan(order: OpenOrder, session: Session): { price: number; qty: number }[] {
    const { book } = session;
    const against: Side = order.side === BUY ? SELL : BUY;
    const best = book.best(against);
    const levels: { price: number; qty: number }[] = [];
    if (best === null) return levels;
    let left = order.qty - order.filled;
    for (let p = best; left > 0 && (order.limit - p) * order.side >= 0; p += order.side) {
      const qty = Math.min(left, book.depthAt(against, p) - this.taken(order.symbol, p, session.tick));
      if (qty <= 0) continue;
      levels.push({ price: p, qty });
      left -= qty;
    }
    return levels;
  }

  /** Shares this investor recently took at a price and which have not refilled yet. */
  private taken(symbol: string, price: number, tick: number): number {
    const entry = this.consumed.get(`${symbol}:${price}`);
    if (!entry) return 0;
    const age = tick - entry.tick;
    if (age < 0 || age >= REFILL_TICKS) return 0;
    return Math.ceil(entry.qty * (1 - age / REFILL_TICKS));
  }

  private fill(order: OpenOrder, price: number, qty: number, session: Session): void {
    const { account } = this;
    const { symbol, side } = order;
    const gross = qty * price * tickOf(symbol);
    const fee = Math.round(gross * FEE_RATE);
    const position = (account.positions[symbol] ??= { qty: 0, cost: 0 });
    if (side === BUY) {
      account.cash -= gross + fee;
      position.cost += gross + fee;
      position.qty += qty;
    } else {
      const basis = Math.round((position.cost * qty) / position.qty);
      account.cash += gross - fee;
      account.realised += gross - fee - basis;
      position.cost -= basis;
      position.qty -= qty;
      if (position.qty === 0) delete account.positions[symbol];
    }
    order.filled += qty;
    account.fees += fee;
    this.consumed.set(`${symbol}:${price}`, {
      qty: qty + this.taken(symbol, price, session.tick),
      tick: session.tick,
    });
    account.fills.unshift({
      id: account.nextId++,
      orderId: order.id,
      symbol,
      side,
      qty,
      price,
      fee,
      session: session.number,
      tick: Math.max(0, session.tick - 1),
    });
    account.fills.length = Math.min(account.fills.length, FILLS_KEPT);
  }

  private reservation(order: OpenOrder): number {
    return withFee((order.qty - order.filled) * order.limit * tickOf(order.symbol));
  }

  get buyingPower(): number {
    return this.account.orders
      .filter((o) => o.side === BUY)
      .reduce((cash, o) => cash - this.reservation(o), this.account.cash);
  }

  sellable(symbol: string): number {
    return this.account.orders
      .filter((o) => o.symbol === symbol && o.side === SELL)
      .reduce((qty, o) => qty - (o.qty - o.filled), this.account.positions[symbol]?.qty ?? 0);
  }

  equity(lastPrice: (symbol: string) => number): number {
    return Object.entries(this.account.positions).reduce(
      (sum, [symbol, { qty }]) => sum + qty * lastPrice(symbol) * tickOf(symbol),
      this.account.cash,
    );
  }

  /** Records progress so a returning visitor's orders can be replayed from here. */
  mark(moment: Moment, lastPrice: (symbol: string) => number): void {
    const { account } = this;
    const equity = this.equity(lastPrice);
    if (account.dayStart.session !== moment.session) {
      account.dayStart = { session: moment.session, equity };
    }
    account.seen = moment;
    const [session, tick] = account.equity[account.equity.length - 1]!;
    if (session === moment.session && moment.tick - tick < EQUITY_TICKS) return;
    account.equity.push([moment.session, moment.tick, equity]);
    if (account.equity.length > EQUITY_POINTS) {
      account.equity = account.equity.filter((_, i) => i % 2 === 0 || i > EQUITY_POINTS / 2);
    }
  }
}
