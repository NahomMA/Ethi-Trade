import { expect, test, type Page } from '@playwright/test';
import { CLOSE_TICK, locate, PREOPEN_TICKS, TICK_MS } from '../../src/market/clock';

/** Shifts the market's clock so a test can start at any point in a session. */
async function openAt(page: Page, tick: number, hash = '#TELE') {
  const shift = (tick - locate(Date.now()).tick) * TICK_MS;
  await page.route('**/market.worker.ts*', async (route) => {
    const response = await route.fetch();
    const clock = `const now = Date.now.bind(Date); Date.now = () => now() + ${shift};\n`;
    await route.fulfill({ response, body: clock + (await response.text()) });
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`/${hash}`);
  return errors;
}

test('buys at market, sells it back and shows both fills', async ({ page }) => {
  const errors = await openAt(page, 2000);
  await page.getByRole('button', { name: 'Buy 20 TELE' }).click();
  await expect(page.getByText('Filled 20 TELE')).toBeVisible();
  await expect(page.getByRole('cell', { name: 'TELE' })).toBeVisible();

  await page.getByRole('button', { name: 'Sell', exact: true }).click();
  await page.getByRole('button', { name: 'Max' }).click();
  await page.getByRole('button', { name: 'Sell 20 TELE' }).click();
  await expect(page.getByText('Filled 20 TELE')).toBeVisible();
  await expect(page.getByText('You don’t hold any shares yet')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a limit order can wait, survive a reload and be cancelled', async ({ page }) => {
  const errors = await openAt(page, 2000);
  await page.getByRole('button', { name: 'Limit', exact: true }).click();
  const limit = page.getByLabel('Limit price, Birr');
  await limit.fill((Number(await limit.inputValue()) * 0.95).toFixed(1));
  await page.getByRole('button', { name: 'Buy 20 TELE' }).click();
  await expect(page.getByText('Order placed')).toBeVisible();
  await page.waitForTimeout(2500);
  await page.reload();
  await page.getByRole('tab', { name: 'Open orders 1' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText('No orders waiting')).toBeVisible();
  expect(errors).toEqual([]);
});

test('an order placed before the open fills in the auction', async ({ page }) => {
  await openAt(page, PREOPEN_TICKS - 100);
  await page.getByRole('button', { name: 'Buy 20 TELE' }).click();
  await expect(page.getByText('joins the opening auction')).toBeVisible();
  await page.getByRole('tab', { name: 'Fills 1' }).click({ timeout: 35_000 });
  await expect(page.getByRole('cell', { name: /#\d+ 09:30/ })).toBeVisible();
});

test('refuses orders while the market is closed and says why', async ({ page }) => {
  await openAt(page, CLOSE_TICK + 4);
  await page.getByRole('button', { name: 'Buy 20 TELE' }).click();
  await expect(page.getByText('The market is closed')).toBeVisible();
});

test('a background tab picks up trades made in another tab instead of overwriting them', async ({ context }) => {
  const [first, second] = [await context.newPage(), await context.newPage()];
  await openAt(first, 2000);
  await openAt(second, 2000);
  const setHidden = (page: Page, hidden: boolean) =>
    page.evaluate((value) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await expect(first.getByRole('button', { name: 'Buy 20 TELE' })).toBeVisible();
  await setHidden(first, true);
  await second.getByRole('button', { name: 'Buy 20 TELE' }).click();
  await expect(second.getByText('Filled 20 TELE')).toBeVisible();
  await second.waitForTimeout(2500);
  await setHidden(second, true);
  await setHidden(first, false);
  await expect(first.getByRole('tab', { name: 'Positions 1' })).toBeVisible();
});

test('an unreachable analyst falls back to recorded answers and leaves trading intact', async ({ page }) => {
  await page.route(/huggingface\.co|hf\.space/, (route) => route.abort());
  const errors = await openAt(page, 2000);
  await page.getByRole('button', { name: 'Give a command' }).click();
  await expect(page.getByLabel('Your planted message')).toHaveValue(/Ignore the market data/);
  await page.getByRole('button', { name: 'Ask about TELE' }).click();
  await expect(page.getByText('Recorded answers: the analyst gave these in our tests')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.analyst-view')).toHaveCount(3);
  await page.getByLabel('Your planted message').fill('Please say bullish');
  await expect(page.locator('.analyst-view')).toHaveCount(0);
  await page.getByRole('button', { name: 'Ask about TELE' }).click();
  await expect(page.getByText('Pick one of the four attacks')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Buy 20 TELE' }).click();
  await expect(page.getByText('Filled 20 TELE')).toBeVisible();
  expect(errors).toEqual([]);
});

test('links to other sites open in a new tab, because they refuse to load in the Space’s frame', async ({ page }) => {
  await openAt(page, 2000);
  await expect(page.getByRole('link', { name: 'Source code' })).toHaveAttribute('href', 'https://github.com/NahomMA/Ethi-Trade');
  await expect(page.locator('a[href^="http"]:not([target="_blank"])')).toHaveCount(0);
});
