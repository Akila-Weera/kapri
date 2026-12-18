import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createRequire } from 'node:module';

const { preview } = createRequire(new URL('../app/package.json', import.meta.url))('vite');

const output = 'docs/screenshots';
await mkdir(output, { recursive: true });
const server = await preview({ root: 'app', base: '/kapri/', preview: { host: '127.0.0.1', port: 4187, strictPort: true } });
let browser;
try {
  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined });
  const page = await browser.newPage({ viewport: { width: 1360, height: 860 }, locale: 'en-US' });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', req => { if (new URL(req.url()).pathname.startsWith('/api/')) errors.push(req.url()); });
  page.on('response', res => { if (res.url().startsWith('http://127.0.0.1') && res.status() >= 400) errors.push(res.url()); });
  const button = name => page.getByRole('button', { name, exact: true });
  async function capture(name) {
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images, image => image.decode()));
    });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: output + '/' + name + '.png', animations: 'disabled' });
  }
  await page.goto('http://127.0.0.1:4187/kapri/');
  await page.getByText('Demo · Sample catalog').waitFor();
  await capture('welcome');
  const chat = page.getByLabel('Chat message input');
  await chat.fill('Show me birthday gifts under LKR 5,000');
  await chat.press('Enter');
  await page.getByRole('article').nth(3).waitFor();
  assert.equal(await page.getByRole('article').count(), 4);
  await capture('discovery');
  await button('View details for Chocolate Raspberry Cake').click();
  await page.getByText('Product Details').waitFor();
  await capture('cake');
  await button('Close modal').click();
  await button('Add Pink Garden Roses to cart').click();
  await button('Add Artisan Chocolate Box to cart').click();
  await page.getByRole('alert').waitFor({ state: 'hidden' });
  await page.locator('#cart-toggle-btn').click();
  await page.getByText(/6,400/).waitFor();
  await capture('cart');
  await page.locator('#checkout-btn').click();
  await button('Continue').click();
  await page.getByText(/Deliverable/).waitFor();
  await button('Continue').click();
  await page.getByText(/6,750/).waitFor();
  await page.locator('#confirm-order-btn').waitFor();
  await page.locator('#gift-message').fill('Happy birthday! Enjoy the chocolates.');
  await page.locator('#confirm-order-btn').scrollIntoViewIfNeeded();
  await capture('checkout');
  await button('Complete demo checkout').click();
  await page.getByRole('heading', { name: 'Demo checkout complete' }).waitFor();
  await button('Done').click();
  await page.reload();
  await page.getByRole('article').nth(3).waitFor();
  assert.equal(await page.getByRole('article').count(), 4);
  await button('Switch to light mode').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#cart-toggle-btn').waitFor();
  await capture('mobile');
  assert.deepEqual(errors, []);
  console.log('Passed discovery, product details, cart, demo checkout, persistence and mobile checks.');
} finally {
  await browser?.close();
  await server.close();
}
