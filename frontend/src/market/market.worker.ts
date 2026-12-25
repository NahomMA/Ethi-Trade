import { Broker, openAccount, type Account } from '../account/broker';
import { locate, SESSION_TICKS, TICK_MS, type Moment } from './clock';
import { binTicks, DepthHistory, ROWS, TICKS_PER_ROW, type DepthRow } from './depth';
import { DESKS } from './desks';
import { INSTRUMENTS, SYMBOLS } from './instruments';
import type { FromMarket, Level, Pulse, Quote, ToMarket } from './protocol';
import { Session, type Trade } from './session';

const LADDER_LEVELS = 12;
const SPARK_POINTS = 48;
const TAPE_LENGTH = 40;

const post = (message: FromMarket) => self.postMessage(message);

class Market {
  private sessions: Session[] = [];
  private depth: DepthHistory[] = [];
  private turnover = new Float64Array(DESKS.length);
  private number = -1;
  private focus = 0;
  private reset = true;
  private trades: Trade[] = [];
  private tapes: Trade[][] = [];
  private rows: DepthRow[] = [];
  private pulses: Pulse[] = [];
  broker: Broker;

  constructor(account: Account | null, symbol: string) {
    const now = locate(Date.now());
    this.broker = new Broker(account ?? openAccount(now));
    this.focus = Math.max(0, SYMBOLS.indexOf(symbol));
    if (this.broker.account.seen.session < now.session) this.settleEarlierSession();
    this.begin(now);
  }

  private get account(): Account {
    return this.broker.account;
  }

  private readonly lastPrice = (symbol: string) => this.sessions[SYMBOLS.indexOf(symbol)]!.last;

  /** Plays out orders left open when the visitor was last here. */
  private settleEarlierSession(): void {
    const { seen, orders } = this.account;
    for (const symbol of new Set(orders.map((o) => o.symbol))) {
      this.replay(new Session(SYMBOLS.indexOf(symbol), seen.session), SESSION_TICKS, seen.tick);
    }
    this.account.orders = [];
  }

  private replay(session: Session, until: number, ordersFrom: number): void {
    session.advanceTo(Math.min(ordersFrom, until));
    while (session.tick < until) {
      session.step();
      this.broker.onTick(session);
    }
  }

  private begin(moment: Moment): void {
    const { seen } = this.account;
    const ordersFrom = seen.session === moment.session ? seen.tick : 0;
    const keepFrom = moment.tick - ROWS * TICKS_PER_ROW;
    this.number = moment.session;
    this.turnover.fill(0);
    this.depth = INSTRUMENTS.map(() => new DepthHistory());
    this.tapes = INSTRUMENTS.map(() => []);
    this.sessions = INSTRUMENTS.map((_, i) => new Session(i, moment.session));
    this.sessions.forEach((session, i) => {
      while (session.tick < moment.tick) {
        session.step();
        this.count(session, i);
        if (session.tick > ordersFrom) this.broker.onTick(session);
        if (session.tick > keepFrom) this.depth[i]!.record(session);
      }
    });
    this.reset = true;
  }

  private count(session: Session, i: number): void {
    if (session.trades.length === 0) return;
    for (const t of session.trades) {
      if (t.side !== 0) this.turnover[t.desk]! += (t.qty * t.price * session.instrument.tick) / 100;
    }
    this.tapes[i] = [...this.tapes[i]!, ...session.trades].slice(-TAPE_LENGTH);
  }

  advance(moment: Moment): void {
    if (moment.session !== this.number) {
      this.sessions.forEach((s) => this.replay(s, SESSION_TICKS, s.tick));
      this.begin(moment);
      return;
    }
    this.sessions.forEach((session, i) => {
      while (session.tick < moment.tick) {
        session.step();
        this.count(session, i);
        this.broker.onTick(session);
        const row = this.depth[i]!.record(session);
        if (i === this.focus) {
          this.trades.push(...session.trades);
          if (row) this.rows.push(row);
        }
        for (const t of session.trades) {
          this.pulses.push({ side: t.side, weight: t.qty / (session.instrument.lot * 3) });
        }
      }
    });
  }

  select(symbol: string): void {
    const index = SYMBOLS.indexOf(symbol);
    if (index < 0) return;
    this.focus = index;
    this.reset = true;
    this.trades = [];
    this.rows = [];
  }

  submit(request: Parameters<Broker['submit']>[0]) {
    return this.broker.submit(request, this.sessions[SYMBOLS.indexOf(request.symbol)]!);
  }

  private quote(session: Session): Quote {
    const { candles } = session;
    const stride = Math.max(1, Math.ceil(candles.length / SPARK_POINTS));
    const spark = candles.filter((_, i) => i % stride === 0).map((c) => c.close);
    return {
      symbol: session.instrument.symbol,
      last: session.last,
      previousClose: session.previousClose,
      open: session.open,
      high: session.high,
      low: session.low,
      bid: session.book.bestBid,
      ask: session.book.bestAsk,
      volume: session.volume,
      vwap: session.vwap,
      spark: [...spark, session.last],
    };
  }

  private levels(session: Session, side: 1 | -1): Level[] {
    const { book } = session;
    const levels: Level[] = [];
    const best = book.best(side);
    if (best === null) return levels;
    for (let p = best; levels.length < LADDER_LEVELS && p >= book.low && p <= book.high; p -= side) {
      const qty = book.depthAt(side, p);
      if (qty > 0) levels.push([p, qty]);
    }
    return levels;
  }

  publish(moment: Moment): void {
    const focus = this.sessions[this.focus]!;
    const mean = (f: (s: Session) => number) =>
      this.sessions.reduce((sum, s) => sum + f(s), 0) / this.sessions.length;
    const index = mean((s) => (1000 * s.last * s.instrument.tick) / 100 / s.instrument.anchor);
    const before = mean((s) => (1000 * s.previousClose * s.instrument.tick) / 100 / s.instrument.anchor);
    const from = this.reset ? 0 : Math.max(0, focus.candles.length - 2);

    this.broker.mark(moment, this.lastPrice);
    post({
      type: 'frame',
      moment,
      index,
      indexChange: index / before - 1,
      quotes: this.sessions.map((s) => this.quote(s)),
      focus: {
        symbol: focus.instrument.symbol,
        reset: this.reset,
        bids: this.levels(focus, 1),
        asks: this.levels(focus, -1),
        band: [focus.book.low, focus.book.high],
        indicative: focus.indicative,
        trades: this.reset ? this.tapes[this.focus]! : this.trades,
        rows: this.reset ? this.depth[this.focus]!.rows : this.rows,
        binTicks: binTicks(focus.previousClose),
        from,
        candles: focus.candles.slice(from),
      },
      desks: DESKS.map((_, d) => ({
        pnl: this.sessions.reduce(
          (sum, s) => sum + ((s.cash[d]! + s.position[d]! * s.last) * s.instrument.tick) / 100,
          0,
        ),
        turnover: this.turnover[d]!,
      })),
      pulses: this.pulses,
      view: {
        account: this.account,
        equity: this.broker.equity(this.lastPrice),
        buyingPower: this.broker.buyingPower,
      },
    });
    this.reset = false;
    this.trades = [];
    this.rows = [];
    this.pulses = [];
  }

  restart(moment: Moment): void {
    this.broker = new Broker(openAccount(moment));
  }
}

let market: Market | null = null;

function beat(): void {
  if (!market) return;
  const moment = locate(Date.now());
  market.advance(moment);
  market.publish(moment);
}

self.onmessage = ({ data }: MessageEvent<ToMarket>) => {
  if (data.type === 'start') {
    if (!market) setInterval(beat, TICK_MS);
    market = new Market(data.account, data.symbol);
  } else if (data.type === 'select') market?.select(data.symbol);
  else if (data.type === 'order' && market) {
    post({ type: 'result', ticket: data.ticket, result: market.submit(data.request) });
  } else if (data.type === 'cancel') market?.broker.cancel(data.id);
  else if (data.type === 'reset') market?.restart(locate(Date.now()));
  beat();
};
