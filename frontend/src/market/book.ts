/** Limit order book with strict price-time priority. Prices are integer ticks. */
export type Side = 1 | -1;
export const BUY: Side = 1;
export const SELL: Side = -1;

export interface Order {
  owner: number;
  side: Side;
  price: number;
  qty: number;
}

export type OnFill = (price: number, qty: number, maker: Order) => void;

class Ladder {
  readonly depth: Int32Array;
  private readonly queues: Order[][];
  /** Best occupied level, as an offset from the book's lowest price; -1 when empty. */
  best = -1;

  constructor(
    private readonly side: Side,
    levels: number,
  ) {
    this.depth = new Int32Array(levels);
    this.queues = Array.from({ length: levels }, () => []);
  }

  add(level: number, order: Order): void {
    this.queues[level]!.push(order);
    this.depth[level]! += order.qty;
    if (this.best < 0 || (level - this.best) * this.side > 0) this.best = level;
  }

  remove(level: number, order: Order): void {
    const queue = this.queues[level]!;
    const at = queue.indexOf(order);
    if (at < 0) return;
    queue.splice(at, 1);
    this.depth[level]! -= order.qty;
    order.qty = 0;
    this.settleBest();
  }

  /** Trades up to `qty` against the best level, oldest order first. */
  take(qty: number, price: number, onFill: OnFill): number {
    const level = this.best;
    const queue = this.queues[level]!;
    let left = qty;
    while (left > 0 && queue.length > 0) {
      const maker = queue[0]!;
      const traded = Math.min(left, maker.qty);
      maker.qty -= traded;
      left -= traded;
      this.depth[level]! -= traded;
      if (maker.qty === 0) queue.shift();
      onFill(price, traded, maker);
    }
    this.settleBest();
    return qty - left;
  }

  private settleBest(): void {
    let level = this.best;
    while (level >= 0 && level < this.depth.length && this.depth[level] === 0) level -= this.side;
    this.best = level >= 0 && level < this.depth.length ? level : -1;
  }
}

export class Book {
  private readonly bids: Ladder;
  private readonly asks: Ladder;

  constructor(
    readonly low: number,
    readonly high: number,
  ) {
    const levels = high - low + 1;
    this.bids = new Ladder(BUY, levels);
    this.asks = new Ladder(SELL, levels);
  }

  private ladder(side: Side): Ladder {
    return side === BUY ? this.bids : this.asks;
  }

  get bestBid(): number | null {
    return this.bids.best < 0 ? null : this.low + this.bids.best;
  }

  get bestAsk(): number | null {
    return this.asks.best < 0 ? null : this.low + this.asks.best;
  }

  best(side: Side): number | null {
    return side === BUY ? this.bestBid : this.bestAsk;
  }

  depthAt(side: Side, price: number): number {
    return this.ladder(side).depth[price - this.low] ?? 0;
  }

  /** Rests an order without matching; used while an auction collects interest. */
  rest(order: Order): void {
    this.ladder(order.side).add(order.price - this.low, order);
  }

  cancel(order: Order): void {
    if (order.qty > 0) this.ladder(order.side).remove(order.price - this.low, order);
  }

  /** Matches immediately at prices no worse than `limit`; returns the quantity filled. */
  match(side: Side, qty: number, limit: number, onFill: OnFill): number {
    const opposite = this.ladder(side === BUY ? SELL : BUY);
    let left = qty;
    while (left > 0 && opposite.best >= 0) {
      const price = this.low + opposite.best;
      if ((price - limit) * side > 0) break;
      left -= opposite.take(left, price, onFill);
    }
    return qty - left;
  }

  /** The single price at which an auction would trade the most shares. */
  equilibrium(reference: number): { price: number; qty: number } | null {
    const { bestBid, bestAsk } = this;
    if (bestBid === null || bestAsk === null || bestBid < bestAsk) return null;
    let demand = 0;
    for (let p = bestAsk; p <= bestBid; p++) demand += this.depthAt(BUY, p);
    let supply = 0;
    let best = { price: bestAsk, qty: 0 };
    for (let p = bestAsk; p <= bestBid; p++) {
      supply += this.depthAt(SELL, p);
      const qty = Math.min(demand, supply);
      const closer = Math.abs(p - reference) < Math.abs(best.price - reference);
      if (qty > best.qty || (qty === best.qty && closer)) best = { price: p, qty };
      demand -= this.depthAt(BUY, p);
    }
    return best;
  }

  /** Executes the auction: everyone trades at `price`, best prices first. */
  uncross(price: number, qty: number, onFill: OnFill): void {
    for (const side of [BUY, SELL] as const) {
      const ladder = this.ladder(side);
      let left = qty;
      while (left > 0 && ladder.best >= 0) left -= ladder.take(left, price, onFill);
    }
  }
}
