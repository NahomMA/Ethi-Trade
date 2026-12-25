import type { Account, OrderRequest, OrderResult } from '../account/broker';
import { SYMBOLS } from './instruments';
import type { Frame, FromMarket, HistoryReply, HistoryRequest, ToMarket } from './protocol';
import type { Candle, Trade } from './session';

const STORAGE_KEY = 'ethio-trade/account/1';
const SAVE_EVERY_MS = 2000;
const TAPE_LENGTH = 40;

export interface PastCandles {
  session: number;
  /** One-minute candles for each of the last few sessions, oldest first. */
  minutes: Candle[][];
  days: Candle[];
}

function savedAccount(): Account | null {
  try {
    const account = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Account | null;
    return account?.version === 1 ? account : null;
  } catch {
    return null;
  }
}

/** The page's view of the market running in the background worker. */
export class MarketClient {
  frame: Frame | null = null;
  candles: Candle[] = [];
  tape: Trade[] = [];
  past: PastCandles | null = null;

  private readonly market = new Worker(new URL('./market.worker.ts', import.meta.url), { type: 'module' });
  private readonly history = new Worker(new URL('./history.worker.ts', import.meta.url), { type: 'module' });
  private readonly listeners = new Set<() => void>();
  private readonly streams = new Set<(frame: Frame) => void>();
  private readonly tickets = new Map<number, (result: OrderResult) => void>();
  private ticket = 0;
  private savedAt = 0;
  /** Another tab has saved a newer account while this one was in the background. */
  private stale = false;
  private wanted: HistoryRequest | null = null;

  constructor(symbol: string) {
    this.market.onmessage = ({ data }: MessageEvent<FromMarket>) => {
      if (data.type === 'frame') this.receive(data);
      else {
        this.tickets.get(data.ticket)?.(data.result);
        this.tickets.delete(data.ticket);
      }
    };
    this.history.onmessage = ({ data }: MessageEvent<HistoryReply>) => this.remember(data);
    this.send({ type: 'start', account: savedAccount(), symbol });
    addEventListener('pagehide', () => this.save());
    window.addEventListener('storage', ({ key }) => {
      if (key === STORAGE_KEY && document.hidden) this.stale = true;
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.save();
      else if (this.stale) this.adopt();
    });
  }

  private send(message: ToMarket): void {
    this.market.postMessage(message);
  }

  private receive(frame: Frame): void {
    const { focus, moment } = frame;
    this.candles = [...this.candles.slice(0, focus.from), ...focus.candles];
    this.tape = focus.reset ? focus.trades : [...this.tape, ...focus.trades].slice(-TAPE_LENGTH);
    this.frame = frame;
    this.recall({ index: SYMBOLS.indexOf(focus.symbol), session: moment.session });
    if (!document.hidden && Date.now() - this.savedAt > SAVE_EVERY_MS) this.save();
    for (const stream of this.streams) stream(frame);
    for (const listener of this.listeners) listener();
  }

  private recall(request: HistoryRequest): void {
    if (this.wanted?.index === request.index && this.wanted.session === request.session) return;
    this.wanted = request;
    this.past = null;
    this.history.postMessage(request);
  }

  private remember(reply: HistoryReply): void {
    if (reply.index !== this.wanted?.index || reply.session !== this.wanted.session) return;
    this.past =
      reply.kind === 'minutes'
        ? { session: reply.session, minutes: reply.days, days: [] }
        : { ...this.past!, days: reply.candles };
    for (const listener of this.listeners) listener();
  }

  /** Continues from the account another tab saved, replaying anything missed since. */
  private adopt(): void {
    this.stale = false;
    this.send({ type: 'start', account: savedAccount(), symbol: this.frame?.focus.symbol ?? SYMBOLS[0]! });
  }

  private save(): void {
    if (!this.frame || this.stale) return;
    this.savedAt = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.frame.view.account));
    } catch {
      // Storage can be blocked, for example inside a third-party frame. Trading still works.
    }
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly snapshot = (): Frame | null => this.frame;

  /** Calls back once per frame, never skipping one; for the scene and the chart. */
  stream(listener: (frame: Frame) => void): () => void {
    this.streams.add(listener);
    return () => this.streams.delete(listener);
  }

  select(symbol: string): void {
    this.send({ type: 'select', symbol });
  }

  order(request: OrderRequest): Promise<OrderResult> {
    const ticket = ++this.ticket;
    return new Promise((resolve) => {
      this.tickets.set(ticket, resolve);
      this.send({ type: 'order', ticket, request });
    });
  }

  cancel(id: number): void {
    this.send({ type: 'cancel', id });
  }

  reset(): void {
    this.savedAt = 0;
    this.send({ type: 'reset' });
  }
}
