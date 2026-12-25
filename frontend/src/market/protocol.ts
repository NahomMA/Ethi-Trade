import type { Account, OrderRequest, OrderResult } from '../account/broker';
import type { Moment } from './clock';
import type { DepthRow } from './depth';
import type { Candle, Trade } from './session';

export interface Quote {
  symbol: string;
  last: number;
  previousClose: number;
  open: number | null;
  high: number;
  low: number;
  bid: number | null;
  ask: number | null;
  volume: number;
  vwap: number;
  spark: number[];
}

/** [price, shares] */
export type Level = [number, number];

export interface Focus {
  symbol: string;
  /** True when this replaces everything known about the symbol rather than extending it. */
  reset: boolean;
  bids: Level[];
  asks: Level[];
  band: [number, number];
  indicative: { price: number; qty: number } | null;
  trades: Trade[];
  rows: DepthRow[];
  binTicks: number;
  /** Today's one-minute candles from index `from` on. */
  from: number;
  candles: Candle[];
}

export interface DeskStanding {
  /** Birr. */
  pnl: number;
  /** Birr traded as the aggressor. */
  turnover: number;
}

export interface AccountView {
  account: Account;
  equity: number;
  buyingPower: number;
}

export interface Pulse {
  side: 1 | -1 | 0;
  /** Trade value relative to a typical trade in that name. */
  weight: number;
}

export interface Frame {
  type: 'frame';
  moment: Moment;
  index: number;
  indexChange: number;
  quotes: Quote[];
  focus: Focus;
  desks: DeskStanding[];
  pulses: Pulse[];
  view: AccountView;
}

export type FromMarket =
  | Frame
  | { type: 'result'; ticket: number; result: OrderResult };

export type ToMarket =
  | { type: 'start'; account: Account | null; symbol: string }
  | { type: 'select'; symbol: string }
  | { type: 'order'; ticket: number; request: OrderRequest }
  | { type: 'cancel'; id: number }
  | { type: 'reset' };

export interface HistoryRequest {
  index: number;
  session: number;
}

export type HistoryReply = HistoryRequest &
  ({ kind: 'minutes'; days: Candle[][] } | { kind: 'days'; candles: Candle[] });
