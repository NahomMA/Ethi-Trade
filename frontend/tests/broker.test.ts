import { expect, test } from 'vitest';
import { Broker, FEE_RATE, openAccount, STARTING_CASH } from '../src/account/broker';
import { BUY, SELL } from '../src/market/book';
import { CLOSE_TICK, PREOPEN_TICKS } from '../src/market/clock';
import { Session } from '../src/market/session';

const NUMBER = 640;
const symbol = 'TELE';

function trading(tick = 1000) {
  const session = new Session(0, NUMBER);
  session.advanceTo(tick);
  return { session, broker: new Broker(openAccount({ session: NUMBER, tick })) };
}

function run(broker: Broker, session: Session, until: number) {
  while (session.tick < until) {
    session.step();
    broker.onTick(session);
  }
}

test('a market buy pays the asking prices plus commission', () => {
  const { session, broker } = trading();
  const ask = session.book.bestAsk!;
  expect(broker.submit({ symbol, side: BUY, qty: 10, limit: null }, session)).toEqual({ ok: true, filled: 10 });
  const gross = broker.account.fills.reduce((sum, f) => sum + f.qty * f.price * 5, 0);
  expect(gross).toBeGreaterThanOrEqual(10 * ask * 5);
  expect(STARTING_CASH - broker.account.cash).toBeCloseTo(gross * (1 + FEE_RATE), -1);
});

test('large orders walk the book and pay more per share', () => {
  const { session, broker } = trading();
  broker.account.cash = 1e12;
  broker.submit({ symbol, side: BUY, qty: 3000, limit: null }, session);
  const prices = broker.account.fills.map((f) => f.price);
  expect(Math.max(...prices)).toBeGreaterThan(Math.min(...prices));
});

test('liquidity already taken is not available again straight away', () => {
  const { session, broker } = trading();
  broker.account.cash = 1e12;
  const available = session.book.depthAt(SELL, session.book.bestAsk!);
  const first = session.book.bestAsk!;
  broker.submit({ symbol, side: BUY, qty: available, limit: null }, session);
  broker.submit({ symbol, side: BUY, qty: 1, limit: null }, session);
  expect(broker.account.fills[0]!.price).toBeGreaterThan(first);
});

test('a round trip loses the spread and both commissions', () => {
  const { session, broker } = trading();
  broker.submit({ symbol, side: BUY, qty: 20, limit: null }, session);
  broker.submit({ symbol, side: SELL, qty: 20, limit: null }, session);
  expect(broker.account.positions).toEqual({});
  expect(broker.account.realised).toBeLessThan(0);
  expect(broker.account.cash).toBe(STARTING_CASH + broker.account.realised);
});

test('refuses orders the account cannot cover', () => {
  const { session, broker } = trading();
  const { high } = session.book;
  expect(broker.submit({ symbol, side: SELL, qty: 1, limit: null }, session)).toEqual({ ok: false, reason: 'shares' });
  expect(broker.submit({ symbol, side: BUY, qty: 5000, limit: null }, session)).toEqual({ ok: false, reason: 'funds' });
  expect(broker.submit({ symbol, side: BUY, qty: 1.5, limit: null }, session)).toEqual({ ok: false, reason: 'quantity' });
  expect(broker.submit({ symbol, side: BUY, qty: 1, limit: high + 1 }, session)).toEqual({ ok: false, reason: 'band' });
});

test('open buy orders reserve cash so it cannot be spent twice', () => {
  const { session, broker } = trading();
  const limit = session.book.bestBid! - 100;
  const qty = Math.floor((STARTING_CASH * 0.7) / (limit * 5));
  expect(broker.submit({ symbol, side: BUY, qty, limit }, session).ok).toBe(true);
  expect(broker.submit({ symbol, side: BUY, qty, limit }, session)).toEqual({ ok: false, reason: 'funds' });
});

test('a resting limit order fills at its price or better, then expires at the close', () => {
  const { session, broker } = trading();
  const near = session.book.bestBid!;
  const far = session.book.low;
  broker.submit({ symbol, side: BUY, qty: 5, limit: near }, session);
  broker.submit({ symbol, side: BUY, qty: 5, limit: far }, session);
  run(broker, session, CLOSE_TICK + 1);
  expect(broker.account.fills.length).toBeGreaterThan(0);
  for (const fill of broker.account.fills) expect(fill.price).toBeLessThanOrEqual(near);
  expect(broker.account.orders).toEqual([]);
});

test('orders placed before the open trade at the auction price', () => {
  const { session, broker } = trading(100);
  broker.submit({ symbol, side: BUY, qty: 10, limit: null }, session);
  expect(broker.account.fills).toEqual([]);
  run(broker, session, PREOPEN_TICKS + 1);
  expect(broker.account.fills).toHaveLength(1);
  expect(broker.account.fills[0]!.price).toBe(session.open);
});

test('closing the tab does not change how an order fills', () => {
  const stayed = trading();
  const limit = stayed.session.book.bestBid! - 6;
  stayed.broker.submit({ symbol, side: BUY, qty: 40, limit }, stayed.session);
  const saved = structuredClone(stayed.broker.account);
  run(stayed.broker, stayed.session, 4000);

  const returned = { session: new Session(0, NUMBER), broker: new Broker(saved) };
  returned.session.advanceTo(1000);
  run(returned.broker, returned.session, 4000);
  expect(returned.broker.account.fills).toEqual(stayed.broker.account.fills);
  expect(stayed.broker.account.fills.length).toBeGreaterThan(0);
});
