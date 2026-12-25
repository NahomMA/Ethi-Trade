import { expect, test } from 'vitest';
import { Book, BUY, SELL, type Order, type Side } from '../src/market/book';

const order = (side: Side, price: number, qty: number, owner = 0): Order => ({ owner, side, price, qty });

test('fills the best price first, then the oldest order at that price', () => {
  const book = new Book(90, 110);
  book.rest(order(SELL, 102, 5, 1));
  book.rest(order(SELL, 101, 5, 2));
  book.rest(order(SELL, 101, 5, 3));
  const fills: [number, number, number][] = [];
  const filled = book.match(BUY, 12, 110, (price, qty, maker) => fills.push([price, qty, maker.owner]));
  expect(filled).toBe(12);
  expect(fills).toEqual([[101, 5, 2], [101, 5, 3], [102, 2, 1]]);
  expect(book.bestAsk).toBe(102);
  expect(book.depthAt(SELL, 102)).toBe(3);
});

test('never trades beyond the limit', () => {
  const book = new Book(90, 110);
  book.rest(order(BUY, 99, 5));
  book.rest(order(BUY, 97, 5));
  expect(book.match(SELL, 10, 98, () => {})).toBe(5);
  expect(book.bestBid).toBe(97);
});

test('cancelling the best level uncovers the next one', () => {
  const book = new Book(90, 110);
  const best = order(BUY, 99, 5);
  book.rest(best);
  book.rest(order(BUY, 95, 5));
  book.cancel(best);
  book.cancel(best);
  expect(book.bestBid).toBe(95);
  expect(book.depthAt(BUY, 99)).toBe(0);
});

test('an auction clears at the price that trades the most shares', () => {
  const book = new Book(90, 110);
  book.rest(order(BUY, 103, 10));
  book.rest(order(BUY, 101, 10));
  book.rest(order(BUY, 99, 10));
  book.rest(order(SELL, 98, 5));
  book.rest(order(SELL, 100, 10));
  book.rest(order(SELL, 102, 10));
  const cross = book.equilibrium(100)!;
  expect(cross).toEqual({ price: 100, qty: 15 });
  book.uncross(cross.price, cross.qty, () => {});
  expect(book.bestBid).toBe(101);
  expect(book.bestAsk).toBe(102);
});
