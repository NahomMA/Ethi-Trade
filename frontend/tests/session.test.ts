import { expect, test } from 'vitest';
import { CLOSE_TICK, locate, PREOPEN_TICKS, SESSION_MINUTES, SESSION_TICKS } from '../src/market/clock';
import { INSTRUMENTS } from '../src/market/instruments';
import { exp } from '../src/market/rng';
import { Session } from '../src/market/session';

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

function autocorrelation(xs: number[], lag: number): number {
  const m = mean(xs);
  const at = (i: number) => xs[i]! - m;
  let shared = 0;
  let total = 0;
  for (let i = 0; i < xs.length; i++) {
    total += at(i) ** 2;
    if (i >= lag) shared += at(i) * at(i - lag);
  }
  return shared / total;
}

function minuteReturns(index: number, number: number): number[] {
  const session = new Session(index, number);
  const mids: number[] = [];
  while (session.tick < CLOSE_TICK) {
    session.step();
    if (session.tick > PREOPEN_TICKS && session.tick % 20 === 0) mids.push(Math.log(session.mid));
  }
  return mids.slice(1).map((m, i) => m - mids[i]!);
}

test('the portable exponential matches Math.exp', () => {
  for (let x = -3; x <= 3; x += 0.25) expect(exp(x)).toBeCloseTo(Math.exp(x), 9);
});

test('two visitors compute the same day', () => {
  const [a, b] = [new Session(0, 1234), new Session(0, 1234)];
  a.advanceTo(3000);
  b.advanceTo(1700);
  b.advanceTo(3000);
  expect(b.candles).toEqual(a.candles);
  expect([b.last, b.volume, b.book.bestBid]).toEqual([a.last, a.volume, a.book.bestBid]);
});

test('trading neither creates nor destroys shares or money', () => {
  const session = new Session(2, 77);
  session.advanceTo(CLOSE_TICK);
  expect(session.position.reduce((a, b) => a + b, 0)).toBe(0);
  expect(session.cash.reduce((a, b) => a + b, 0)).toBe(0);
});

test("a day opens in auction and closes on the next day's reference price", () => {
  INSTRUMENTS.forEach((_, i) => {
    const session = new Session(i, 500);
    session.advanceTo(PREOPEN_TICKS);
    expect(session.volume).toBe(0);
    session.step();
    expect(session.trades[0]?.side).toBe(0);
    session.advanceTo(SESSION_TICKS);
    expect(session.last).toBe(new Session(i, 501).previousClose);
    expect(session.candles).toHaveLength(SESSION_MINUTES);
  });
});

test('the book is two-sided and uncrossed while the market is open', () => {
  const session = new Session(0, 900);
  session.advanceTo(PREOPEN_TICKS + 2);
  while (session.tick < CLOSE_TICK) {
    const { bestBid, bestAsk } = session.book;
    if (bestBid !== null && bestAsk !== null) expect(bestBid).toBeLessThan(bestAsk);
    session.step();
  }
});

test('returns show the stylised facts of real markets', () => {
  const days = Array.from({ length: 16 }, (_, d) => minuteReturns(0, 1000 + d));
  const kurtosis = days.map((r) => {
    const m = mean(r);
    const variance = mean(r.map((x) => (x - m) ** 2));
    return mean(r.map((x) => (x - m) ** 4)) / variance ** 2;
  });
  expect(mean(kurtosis)).toBeGreaterThan(5);
  expect(Math.abs(mean(days.map((r) => autocorrelation(r, 1))))).toBeLessThan(0.15);
  expect(mean(days.map((r) => autocorrelation(r.map(Math.abs), 1)))).toBeGreaterThan(0.12);
});

test('trading is busiest at the open and close', () => {
  const volume = Array<number>(SESSION_MINUTES).fill(0);
  for (let d = 0; d < 16; d++) {
    const session = new Session(0, 2000 + d);
    session.advanceTo(CLOSE_TICK);
    session.candles.forEach((c, m) => (volume[m]! += c.volume));
  }
  const lunch = mean(volume.slice(135, 195));
  expect(mean(volume.slice(1, 61))).toBeGreaterThan(lunch * 1.2);
  expect(mean(volume.slice(270))).toBeGreaterThan(lunch * 1.2);
});

test('prices stay near their anchors for years', () => {
  INSTRUMENTS.forEach((instrument, i) => {
    const birr = (new Session(i, 40_000).previousClose * instrument.tick) / 100;
    expect(Math.abs(birr / instrument.anchor - 1)).toBeLessThan(0.35);
  });
});

test('the clock hands over from one session to the next', () => {
  const start = Date.UTC(2026, 11, 25);
  const { session, tick } = locate(start);
  const nextMs = start + (SESSION_TICKS - tick) * 250;
  expect(locate(nextMs - 250).session).toBe(session);
  expect(locate(nextMs)).toEqual({ session: session + 1, tick: 0 });
});
