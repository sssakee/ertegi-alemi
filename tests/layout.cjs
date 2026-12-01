/* Verify responsive controls against a local preview or published site. */
const playwright = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const base = process.env.SITE_URL || 'http://127.0.0.1:8766/';
(async () => {
  const browser = await playwright[process.env.BROWSER || 'chromium'].launch(process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {});
  try {
    for (const [width, height] of [[320, 640], [393, 750], [430, 850], [740, 360], [768, 1024], [1366, 900]]) {
      const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(base + '#/ertegi/tazsha');
      await page.locator('.tc-play').waitFor();
      const layout = await page.evaluate(() => {
        const nodes = [...document.querySelectorAll('.head-actions .glass-btn,.tabs a,.controls button:not(.seg),.player-actions button,.tc-play')].filter(n => n.getClientRects().length);
        return {
          overflow: document.documentElement.scrollWidth > innerWidth,
          invalid: nodes.filter(n => { const r = n.getBoundingClientRect(); return r.x < 0 || r.right > innerWidth + 1 || r.width < 43 || r.height < 43; }).map(n => n.getAttribute('aria-label') || n.textContent),
        };
      });
      assert.equal(layout.overflow, false, `Page overflow at ${width}`);
      assert.deepEqual(layout.invalid, [], `Control size or position at ${width}`);
      const titleFits = await page.locator('.title-card').evaluate(card => {
        const stage = card.closest('.player').getBoundingClientRect();
        return [...card.children].every(n => { const r = n.getBoundingClientRect(); return r.left >= stage.left && r.right <= stage.right + 1 && r.top >= stage.top; });
      });
      assert.equal(titleFits, true, `Title and start button fit at ${width}`);
      if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/top-${width}.png` });
      await page.locator('.tc-play').click();
      await page.locator('.player').scrollIntoViewIfNeeded();
      if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/player-${width}.png` });
      if (width <= 760) {
        assert.equal(await page.locator('.ai-fab').isVisible(), false);
        assert.ok(await page.evaluate(() => document.querySelector('.site-head').getBoundingClientRect().bottom <= document.querySelector('.player').getBoundingClientRect().top), 'Header does not cover the player');
        // Exercise the iPhone fallback even on browsers with native fullscreen.
        await page.evaluate(() => document.querySelector('.player').requestFullscreen = undefined);
        await page.locator('[data-k="full"]').click();
        assert.equal(await page.locator('.player.expanded').count(), 1);
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('.player.expanded').count(), 0);
        await page.locator('.player-actions [data-qs]').click();
        await page.locator('#ai-close').click();
        assert.equal(await page.locator('.player-actions [data-qs]').evaluate(n => n === document.activeElement), true);
        await page.locator('.menu-btn').click();
        await page.locator('.nav-assistant').click();
        assert.equal(await page.locator('#ai-panel').isVisible(), true);
        await page.locator('#ai-close').click();
        assert.equal(await page.locator('.menu-btn').evaluate(n => n === document.activeElement), true);
      }
      assert.deepEqual(errors, []);
      await context.close();
      console.log(`${width} × ${height} — экран мен басқару тексерілді`);
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
