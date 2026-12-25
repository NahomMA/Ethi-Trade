import { expect, test } from '@playwright/test';
import { CLOSE_TICK } from '../../src/market/clock';
import { Session } from '../../src/market/session';

const DAYS = [
  [0, 2500],
  [3, 2501],
  [7, 2502],
] as const;

const digest = (session: Session) =>
  session.candles.map((c) => `${c.open},${c.high},${c.low},${c.close},${c.volume}`).join(';');

test('this browser computes the same trading days as Node', async ({ page }) => {
  await page.goto('/');
  for (const [index, number] of DAYS) {
    const expected = new Session(index, number);
    expected.advanceTo(CLOSE_TICK);
    const actual = await page.evaluate(
      async ([i, n, until]) => {
        const { Session } = (await import(/* @vite-ignore */ '/src/market/session.ts' as string)) as {
          Session: new (i: number, n: number) => Session;
        };
        const session = new Session(i, n);
        session.advanceTo(until);
        return session.candles.map((c) => `${c.open},${c.high},${c.low},${c.close},${c.volume}`).join(';');
      },
      [index, number, CLOSE_TICK] as const,
    );
    expect(actual).toBe(digest(expected));
  }
});
