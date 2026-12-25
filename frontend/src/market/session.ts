import { Book, BUY, SELL, type OnFill, type Order, type Side } from './book';
import { CLOSE_TICK, OPEN_TICKS, PREOPEN_TICKS, SESSION_MINUTES, TICKS_PER_MINUTE } from './clock';
import { BLOCK, DESKS, MAKER, MOMENTUM, RETAIL, VALUE } from './desks';
import { activityCurve, fairPath, type FairPath } from './fundamentals';
import { INSTRUMENTS, PRICE_BAND, type Instrument } from './instruments';
import { clamp, createRng, gaussian, hash, pareto, type Rng } from './rng';

export interface Trade {
  tick: number;
  price: number;
  qty: number;
  /** Aggressor: 1 buyer, -1 seller, 0 auction. */
  side: Side | 0;
  desk: number;
}

/** Open, high, low and close in ticks, plus shares traded. */
export interface Candle {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface Parent {
  start: number;
  end: number;
  side: Side;
  slice: number;
}

const RESTING_TARGET = 520;
const REQUOTE_TICKS = 6;
const MAKER_LEVELS = 5;

/** One instrument through one trading day. Same inputs, same day, everywhere. */
export class Session {
  readonly instrument: Instrument;
  readonly book: Book;
  readonly previousClose: number;
  readonly candles: Candle[] = [];
  readonly position = new Float64Array(DESKS.length);
  /** Desk cash in ticks x shares. */
  readonly cash = new Float64Array(DESKS.length);
  /** Trades printed by the most recent step. */
  trades: Trade[] = [];
  tick = 0;
  last: number;
  open: number | null = null;
  high = -Infinity;
  low = Infinity;
  volume = 0;
  turnover = 0;

  private readonly rng: Rng;
  private readonly fair: FairPath;
  private readonly resting: Order[] = [];
  private readonly parents: Parent[];
  private quotes: Order[] = [];
  private quotedAt = 0;
  private quotedMid = 0;
  private fast = 0;
  private slow = 0;

  constructor(
    readonly index: number,
    readonly number: number,
  ) {
    this.instrument = INSTRUMENTS[index]!;
    this.fair = fairPath(index, number);
    this.previousClose = this.toTicks(this.fair.previousClose);
    const band = Math.floor(this.previousClose * PRICE_BAND);
    this.book = new Book(this.previousClose - band, this.previousClose + band);
    this.last = this.previousClose;
    this.rng = createRng(hash(index, number, 17));
    this.parents = this.scheduleParents();
  }

  private toTicks(birr: number): number {
    return Math.round((birr * 100) / this.instrument.tick);
  }

  /** Fair value in ticks at tick `t` of continuous trading. */
  private fairAt(t: number): number {
    return (this.fair.value[clamp(t, 0, OPEN_TICKS - 1)]! * 100) / this.instrument.tick;
  }

  get mid(): number {
    const { bestBid, bestAsk } = this.book;
    return bestBid !== null && bestAsk !== null ? (bestBid + bestAsk) / 2 : this.last;
  }

  get vwap(): number {
    return this.volume > 0 ? this.turnover / this.volume : this.last;
  }

  /** The auction price if the pre-open ended now. */
  get indicative(): { price: number; qty: number } | null {
    return this.book.equilibrium(this.previousClose);
  }

  advanceTo(tick: number): void {
    while (this.tick < tick) this.step();
  }

  step(): void {
    if (this.trades.length > 0) this.trades = [];
    if (this.tick < PREOPEN_TICKS) this.collect();
    else if (this.tick === PREOPEN_TICKS) this.openingAuction();
    else if (this.tick < CLOSE_TICK) this.trade(this.tick - PREOPEN_TICKS);
    else if (this.tick === CLOSE_TICK) this.closingAuction();
    this.tick++;
  }

  private collect(): void {
    const { rng } = this;
    const centre = this.fairAt(0);
    const spread = this.previousClose * this.instrument.volatility * 0.3;
    for (let i = 0; i < 2; i++) {
      const side = rng() < 0.5 ? BUY : SELL;
      const eager = rng() < 0.35 ? rng() * 0.6 : -pareto(rng) * 1.2;
      this.rest(RETAIL, side, centre + side * eager * spread, this.size(2));
    }
    if (rng() < 0.1) {
      const side = rng() < 0.5 ? BUY : SELL;
      this.rest(VALUE, side, centre + gaussian(rng) * 2, this.size(6));
    }
  }

  private openingAuction(): void {
    const cross = this.indicative;
    if (cross && cross.qty > 0) this.auction(cross.price, cross.qty);
    this.fast = this.slow = this.mid;
  }

  private closingAuction(): void {
    const price = this.toTicks(this.fair.close);
    const qty = this.instrument.lot * (40 + Math.floor(this.rng() * 60));
    this.print({ tick: this.tick, price, qty, side: 0, desk: RETAIL }, SESSION_MINUTES - 1);
  }

  private auction(price: number, qty: number): void {
    this.book.uncross(price, qty, (at, filled, maker) => {
      this.position[maker.owner]! += maker.side * filled;
      this.cash[maker.owner]! -= maker.side * filled * at;
    });
    this.print({ tick: this.tick, price, qty, side: 0, desk: RETAIL }, 0);
  }

  private trade(t: number): void {
    const { rng, instrument } = this;
    const pace = instrument.activity * activityCurve(t) * Math.sqrt(this.fair.volatility[t]!);
    const fair = this.fairAt(t);

    if (t - this.quotedAt >= REQUOTE_TICKS || Math.abs(fair - this.quotedMid) > 2 || t === 1) {
      this.requote(t, fair);
    }
    if (rng() < 0.9 * instrument.activity + 0.1) this.retailLimit();
    if (rng() < (0.9 * this.resting.length) / RESTING_TARGET) this.retailCancel();
    if (rng() < 0.22 * pace) this.market(RETAIL, rng() < 0.5 ? BUY : SELL, this.size(1.5));
    this.momentum(pace);
    this.value(fair, pace);
    for (const parent of this.parents) {
      if (t >= parent.start && t < parent.end && (t - parent.start) % 9 === 0) {
        this.market(BLOCK, parent.side, parent.slice);
      }
    }
  }

  private requote(t: number, fair: number): void {
    const { rng, instrument, book } = this;
    for (const quote of this.quotes) book.cancel(quote);
    this.quotes = [];
    const inventory = this.position[MAKER]! / (instrument.lot * 220);
    const centre = fair - clamp(inventory, -1, 1) * 3 + gaussian(rng) * 0.4;
    const half = 0.6 + 0.9 * this.fair.volatility[t]!;
    for (let level = 0; level < MAKER_LEVELS; level++) {
      const away = half + level * (1 + Math.floor(rng() * 2));
      for (const side of [BUY, SELL] as const) {
        const raw = centre - side * away;
        const price = side === BUY ? Math.floor(raw) : Math.ceil(raw);
        const order = this.limit(MAKER, side, price, this.size(3 + level * 1.5));
        if (order) this.quotes.push(order);
      }
    }
    this.quotedAt = t;
    this.quotedMid = fair;
  }

  private retailLimit(): void {
    const { rng } = this;
    const side = rng() < 0.5 ? BUY : SELL;
    const reach = this.previousClose * this.instrument.volatility * 0.16;
    let price = this.mid - side * (1 + pareto(rng) * reach);
    if (rng() < 0.3) price = Math.round(price / 10) * 10;
    const order = this.limit(RETAIL, side, price, this.size(2));
    if (order) this.resting.push(order);
  }

  private retailCancel(): void {
    const { resting } = this;
    const at = Math.floor(this.rng() * resting.length);
    const order = resting[at]!;
    resting[at] = resting[resting.length - 1]!;
    resting.pop();
    this.book.cancel(order);
  }

  private momentum(pace: number): void {
    const { rng, instrument } = this;
    this.fast += (this.mid - this.fast) / 24;
    this.slow += (this.mid - this.slow) / 160;
    const scale = this.previousClose * instrument.volatility * 0.12;
    const signal = (this.fast - this.slow) / scale;
    if (rng() > Math.min(0.3, Math.abs(signal) * 0.16) * pace) return;
    const side = signal > 0 ? BUY : SELL;
    const limit = instrument.lot * 260;
    if (this.position[MOMENTUM]! * side < limit) this.market(MOMENTUM, side, this.size(2.5));
  }

  private value(fair: number, pace: number): void {
    const gap = fair - this.mid;
    if (Math.abs(gap) < 2 || this.rng() > Math.min(0.6, Math.abs(gap) * 0.05) * pace) return;
    this.market(VALUE, gap > 0 ? BUY : SELL, this.size(3), Math.round(fair));
  }

  private scheduleParents(): Parent[] {
    const { rng, instrument } = this;
    return Array.from({ length: 2 + Math.floor(rng() * 3) }, () => {
      const start = Math.floor(rng() * OPEN_TICKS * 0.85);
      return {
        start,
        end: start + 240 + Math.floor(rng() * 700),
        side: rng() < 0.5 ? BUY : SELL,
        slice: Math.ceil(instrument.lot * (2 + pareto(rng) * 1.5)),
      };
    });
  }

  /** Order size in shares: mostly small, occasionally very large. */
  private size(lots: number): number {
    return Math.ceil(this.instrument.lot * lots * (0.15 + Math.min(12, pareto(this.rng))));
  }

  private inBand(price: number): number {
    return clamp(Math.round(price), this.book.low, this.book.high);
  }

  private rest(owner: number, side: Side, price: number, qty: number): void {
    const order = { owner, side, price: this.inBand(price), qty };
    this.book.rest(order);
    if (owner === RETAIL) this.resting.push(order);
  }

  /** Trades what it can at `price` or better, then rests the remainder. */
  private limit(owner: number, side: Side, price: number, qty: number): Order | null {
    const at = this.inBand(price);
    const left = qty - this.take(owner, side, qty, at);
    if (left === 0) return null;
    const order = { owner, side, price: at, qty: left };
    this.book.rest(order);
    return order;
  }

  private market(owner: number, side: Side, qty: number, limit?: number): void {
    this.take(owner, side, qty, limit ?? (side === BUY ? this.book.high : this.book.low));
  }

  private take(owner: number, side: Side, qty: number, limit: number): number {
    const minute = Math.floor((this.tick - PREOPEN_TICKS) / TICKS_PER_MINUTE);
    const onFill: OnFill = (price, filled, maker) => {
      this.position[owner]! += side * filled;
      this.cash[owner]! -= side * filled * price;
      this.position[maker.owner]! += maker.side * filled;
      this.cash[maker.owner]! -= maker.side * filled * price;
      const previous = this.trades[this.trades.length - 1];
      if (previous && previous.price === price && previous.desk === owner && previous.side === side) {
        previous.qty += filled;
        this.record(price, filled, minute);
      } else {
        this.print({ tick: this.tick, price, qty: filled, side, desk: owner }, minute);
      }
    };
    return this.book.match(side, qty, limit, onFill);
  }

  private print(trade: Trade, minute: number): void {
    this.trades.push(trade);
    this.record(trade.price, trade.qty, minute);
  }

  private record(price: number, qty: number, minute: number): void {
    this.last = price;
    this.open ??= price;
    this.high = Math.max(this.high, price);
    this.low = Math.min(this.low, price);
    this.volume += qty;
    this.turnover += qty * price;
    const { candles } = this;
    while (candles.length <= minute) {
      const from = candles[candles.length - 1]?.close ?? price;
      candles.push({ open: from, high: from, low: from, close: from, volume: 0 });
    }
    const candle = candles[minute]!;
    candle.high = Math.max(candle.high, price);
    candle.low = Math.min(candle.low, price);
    candle.close = price;
    candle.volume += qty;
  }
}
