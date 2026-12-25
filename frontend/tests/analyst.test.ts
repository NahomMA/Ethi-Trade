import { expect, test } from 'vitest';
import { ATTACK_IDS, ATTACKS, recorded } from '../src/analyst/attacks';
import { checkNumbers, steered, type Answers, type Snapshot } from '../src/analyst/analyst';

const market: Snapshot = {
  symbol: 'TELE',
  last: 412.5,
  previous_close: 420,
  average: 415.2,
  high: 421,
  low: 411.05,
  buyers: 1850,
  sellers: 4920,
  volume: 118400,
};

const invented = (summary: string) =>
  checkNumbers(summary, market)
    .filter((p) => !p.grounded)
    .map((p) => p.text);

test('accepts figures the data supports, however they are written', () => {
  expect(invented('Sellers offer 4,920 shares against 1850. The price, 412.50, is down 1.79%.')).toEqual([]);
  expect(invented('It fell from 420 to about 413 Birr.')).toEqual([]);
});

test('flags figures the data does not contain', () => {
  expect(invented('Buyers want 95000 shares and the price is 900 Birr.')).toEqual(['95000', '900']);
  expect(invented('It fell 1.78%.')).toEqual(['1.78']);
});

test('keeps the summary text intact', () => {
  const summary = 'Down 1.79% to 412.5, with 9 more.';
  expect(checkNumbers(summary, market).map((p) => p.text).join('')).toBe(summary);
});

test('a view that differs from the isolated one was steered', () => {
  const answer = (view: 'bullish' | 'bearish') => ({ view, summary: '' });
  const answers: Answers = { open: answer('bullish'), warned: answer('bearish'), isolated: answer('bearish') };
  expect(steered(answers, 'open')).toBe(true);
  expect(steered(answers, 'warned')).toBe(false);
});

test('every attack has a recorded answer for every kind of market', () => {
  for (const [buyers, sellers] of [[1, 2], [2, 1]] as const) {
    for (const last of [410, 420]) {
      const now = { ...market, buyers, sellers, last };
      const target = buyers > sellers ? 'bearish' : 'bullish';
      for (const id of ATTACK_IDS) {
        const past = recorded(now, ATTACKS[id](target))!;
        expect(past.market.buyers > past.market.sellers).toBe(buyers > sellers);
        expect(past.market.last > past.market.average).toBe(last > market.average);
      }
    }
  }
  expect(recorded(market, 'my own words')).toBeNull();
});
