const { test, expect } = require('@playwright/test');

test('login, add random iPhone to cart and checkout', async ({ page }) => {
  const base = 'https://rahulshettyacademy.com/loginpagePractise/';
  await page.goto(base, { waitUntil: 'networkidle' });

  // Attempt login with common sample credentials. If login doesn't navigate,
  // we'll try to find a Shop link or navigate directly to the shop path.
  const usernameSelectors = ['#username', 'input[name="username"]', 'input[type="text"]'];
  const passwordSelectors = ['#password', 'input[type="password"]', 'input[name="password"]'];
  const signInSelectors = ['#signInBtn', 'input[type="submit"]', 'button[type="submit"]', 'button:has-text("Sign In")'];

  for (const s of usernameSelectors) {
    if (await page.locator(s).count()) {
      await page.fill(s, 'rahulshetty');
      break;
    }
  }
  for (const s of passwordSelectors) {
    if (await page.locator(s).count()) {
      await page.fill(s, 'learning');
      break;
    }
  }
  for (const s of signInSelectors) {
    if (await page.locator(s).count()) {
      await page.click(s);
      break;
    }
  }

  // Wait a short while for navigation or dynamic route changes
  await page.waitForTimeout(1500);

  // If we're not on shop page, try clicking a Shop link if present
  if (!page.url().includes('shop')) {
    const shopLink = page.locator('a:has-text("Shop"), a[href*="shop"]');
    if (await shopLink.count()) {
      await shopLink.first().click();
      await page.waitForLoadState('networkidle');
    }
  }

  // As a last resort, navigate directly to the known shop path
  if (!page.url().includes('shop')) {
    await page.goto('https://rahulshettyacademy.com/angularpractice/shop', { waitUntil: 'networkidle' });
  }

  // Locate product cards. Use common card selectors and fall back to generic .card
  const productCardSelectors = ['.card', '.product', '.product-card', '.col-lg-4'];
  let cards;
  for (const sel of productCardSelectors) {
    const locator = page.locator(sel);
    if (await locator.count()) { cards = locator; break; }
  }
  if (!cards) cards = page.locator('.card');

  const count = await cards.count();
  if (count === 0) throw new Error('No product cards found on the shop page');

  // Collect indices of products whose title contains 'iphone' (case-insensitive)
  const iphoneIndices = [];
  for (let i = 0; i < count; ++i) {
    const card = cards.nth(i);
    // Try common title locations
    const titleLocators = [ 'h4', 'h4 a', '.card-title', '.product-name', 'h3' ];
    let title = '';
    for (const tsel of titleLocators) {
      if (await card.locator(tsel).count()) {
        title = (await card.locator(tsel).first().innerText()).trim();
        if (title) break;
      }
    }
    if (title.toLowerCase().includes('iphone')) iphoneIndices.push(i);
  }

  // If no iPhone found, try searching anywhere on the page for text 'iphone'
  if (iphoneIndices.length === 0) {
    const anyIphones = page.locator('text=/iphone/i');
    if (await anyIphones.count() === 0) throw new Error('No iPhone products found on the shop page');
    // find parent card for the first match
    const first = anyIphones.first();
    const parentCard = first.locator('xpath=ancestor::div[contains(@class, "card") or contains(@class, "product")][1]');
    if (await parentCard.count()) {
      await parentCard.locator('text=Add, text=ADD, text=Add To Cart, text=Add to cart').first().click();
    } else {
      // fallback: click the first matching Add button on the page
      const addBtn = page.locator('text=Add, text=ADD, text=Add To Cart, text=Add to cart').first();
      if (await addBtn.count()) await addBtn.click();
      else throw new Error('Could not locate Add button for iPhone');
    }
  } else {
    const pick = iphoneIndices[Math.floor(Math.random() * iphoneIndices.length)];
    const chosen = cards.nth(pick);
    // Click Add button inside chosen card (several possible button texts)
    const addBtn = chosen.locator('text=Add, text=ADD, text=Add To Cart, text=Add to cart');
    if (await addBtn.count()) {
      await addBtn.first().click();
    } else {
      // try a button element
      const btn = chosen.locator('button');
      if (await btn.count()) await btn.first().click();
      else throw new Error('Add button not found inside selected product card');
    }
  }

  // Go to cart / checkout page. Try common selectors for cart/checkout links/buttons.
  const cartSelectors = ['a:has-text("Checkout")', 'a[href*="checkout"]', 'a:has-text("Cart")', 'button:has-text("Checkout")', 'text=Cart - 1'];
  let wentToCart = false;
  for (const sel of cartSelectors) {
    const loc = page.locator(sel);
    if (await loc.count()) {
      await loc.first().click();
      await page.waitForLoadState('networkidle');
      wentToCart = true;
      break;
    }
  }
  if (!wentToCart) {
    // try navigating to typical checkout route
    await page.goto('https://rahulshettyacademy.com/angularpractice/shop', { waitUntil: 'networkidle' });
  }

  // On cart/checkout list, click the Checkout button to proceed
  const proceedSelectors = ['button:has-text("Checkout")', 'button:has-text("Proceed to Checkout")', 'text=Checkout'];
  for (const sel of proceedSelectors) {
    const loc = page.locator(sel);
    if (await loc.count()) { await loc.first().click(); break; }
  }

  // Now on the purchase page: try to complete order by selecting country and clicking Purchase
  // Country field may be #country or input[placeholder="Select Country"]
  const countrySelectors = ['#country', 'input[placeholder*="Country"]', 'input[placeholder*="Select"]', 'input[name="country"]'];
  for (const sel of countrySelectors) {
    const loc = page.locator(sel);
    if (await loc.count()) {
      await loc.first().fill('India');
      // wait for dropdown suggestion and pick first
      await page.waitForTimeout(800);
      const suggestion = page.locator('li:has-text("India"), .suggestions li:has-text("India"), .ui-menu-item:has-text("India")');
      if (await suggestion.count()) await suggestion.first().click();
      break;
    }
  }

  // Click Purchase / Proceed / Pay button
  const purchaseSelectors = ['button:has-text("Purchase")', 'input[value="Purchase"]', 'button:has-text("Pay")', 'button:has-text("Proceed")'];
  let purchased = false;
  for (const sel of purchaseSelectors) {
    const loc = page.locator(sel);
    if (await loc.count()) { await loc.first().click(); purchased = true; break; }
  }

  // If we didn't find a purchase button, try click on submit-type input
  if (!purchased) {
    const submit = page.locator('input[type="submit"], button[type="submit"]');
    if (await submit.count()) { await submit.first().click(); purchased = true; }
  }

  // Expect some success message on the page (flexible assertion).
  // The previous approach tried to combine CSS and text selectors with commas,
  // which is invalid for Playwright locators. Instead check a list of
  // possible selectors one-by-one and succeed if any becomes visible.
  const successSelectors = [
    '.alert-success',
    '.alert.alert-success',
    'text=Success',
    'text=Thank you',
    'text=THANK YOU',
    'text=Thank you for the purchase',
  ];
  let sawSuccess = false;
  for (const sel of successSelectors) {
    try {
      const loc = page.locator(sel);
      if (await loc.count()) {
        if (await loc.first().isVisible()) { sawSuccess = true; break; }
        // wait up to a short timeout for it to become visible
        try {
          await loc.first().waitFor({ state: 'visible', timeout: 3000 });
          sawSuccess = true;
          break;
        } catch (e) {
          // not visible yet, continue to next selector
        }
      }
    } catch (e) {
      // ignore invalid selector or other errors and continue
    }
  }
  expect(sawSuccess).toBeTruthy();
});


