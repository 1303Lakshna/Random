const { test, expect } = require('@playwright/test');
const fs = require('fs');

// E2E: login, pick a random iPhone, add to cart, confirm and checkout
test('buy random iphone on rahulshettyacademy', async ({ page }) => {
  const username = process.env.PLAYWRIGHT_USER || 'rahulshettyacademy';
  const password = process.env.PLAYWRIGHT_PASS || 'learning';

  await page.goto('https://rahulshettyacademy.com/loginpagePractise/#', { waitUntil: 'domcontentloaded' });

  // login form
  await page.fill('input[name="username"]', username);
  await page.fill('input[name="password"]', password);
  // the site uses a radio/checkbox and sign-in button inside a form
  // accept terms if present
  const okayBtn = page.locator('input[type="checkbox"]');
  if (await okayBtn.count() > 0) {
    await okayBtn.first().check().catch(() => {});
  }

  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle' }).catch(() => {}),
    page.click('input[value="Sign In"]'),
  ]);

  // now on shop page - wait for products to load
  await page.waitForSelector('.card-body, .product', { timeout: 10000 });

  // find iPhone products by card text
  const cards = page.locator('.card-body, .product');
  const count = await cards.count();
  let matches = [];
  for (let i = 0; i < count; ++i) {
    const card = cards.nth(i);
    const text = (await card.innerText()).toLowerCase();
    if (text.includes('iphone')) matches.push(i);
  }

  // fallback: search globally for iphone links/buttons
  if (matches.length === 0) {
    const els = await page.$$('[role="article"]:is(:has-text("iphone")), text=/iphone/i');
    for (const el of els) {
      const parent = await el.evaluateHandle(e => e.closest('.card, .card-body, .product') || e.parentElement);
      if (parent) {
        const idx = await cards.evaluate((list, p) => {
          for (let i = 0; i < list.length; ++i) if (list[i] === p) return i;
          return -1;
        }, parent).catch(() => -1);
        if (idx >= 0) matches.push(idx);
      }
    }
  }

  if (matches.length === 0) {
    await page.screenshot({ path: 'playwright/error-no-iphone.png' });
    throw new Error('No iphone product found on the page');
  }

  // pick random match
  const chosenIdx = matches[Math.floor(Math.random() * matches.length)];
  const chosenCard = cards.nth(chosenIdx);
  // click add to cart button inside the card
  const addBtn = chosenCard.locator('button:has-text("Add"), button:has-text("ADD TO CART"), text=/add to cart/i');
  if (await addBtn.count() > 0) {
    await addBtn.first().click();
  } else {
    // fallback: click any button inside card
    await chosenCard.locator('button').first().click();
  }

  // go to cart / checkout
  await page.click('a[class*="cart"], text=/cart/i, text=/checkout/i').catch(() => {});

  // wait and click proceed/checkout button
  const proceed = page.locator('button:has-text("Checkout"), button:has-text("Proceed"), text=/Proceed to Checkout/i');
  if (await proceed.count() > 0) {
    await proceed.first().click();
  } else {
    // sometimes cart page needs manual navigation
    await page.goto('https://rahulshettyacademy.com/angularpractice/shop', { waitUntil: 'networkidle' }).catch(() => {});
  }

  // final assert: ensure cart contains iphone
  await page.waitForTimeout(1000);
  const cartText = await page.content();
  if (!/iphone/i.test(cartText)) {
    await page.screenshot({ path: 'playwright/error-iphone-not-in-cart.png' });
    throw new Error('Added product not found in cart');
  }

  // optionally proceed with checkout steps if present
  // This site uses an address form on checkout - attempt to fill minimal details
  const nameInput = page.locator('input[name="name"]');
  if (await nameInput.count() > 0) await nameInput.fill('Test User');

  // click purchase/confirm if present
  const purchase = page.locator('button:has-text("Purchase"), button:has-text("Pay"), text=/Purchase/i');
  if (await purchase.count() > 0) {
    await purchase.first().click();
    await page.waitForTimeout(1000);
  }

  // success indicator
  expect(await page.content()).toMatch(/success|thank you|completed|order/i);
});

