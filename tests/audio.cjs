/* Exercise recorded intros and proverbs with no browser speech voices. */
const playwright = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const base = process.env.SITE_URL || 'http://127.0.0.1:8766/';
(async () => {
  const browser = await playwright[process.env.BROWSER || 'chromium'].launch(process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {});
  try {
    const page = await browser.newPage({ viewport: { width: 393, height: 850 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      speechSynthesis.getVoices = () => [];
      const OriginalAudio = window.Audio;
      window.__clips = [];
      window.Audio = function (...args) { const a = new OriginalAudio(...args); window.__clips.push(a); return a; };
    });
    await page.goto(base + '#/keyipkerler');
    await page.locator('[data-char]').first().waitFor();
    const ids = await page.evaluate(() => Object.keys(DATA.CHARS));
    for (const id of ids) {
      await page.locator(`[data-char="${id}"]`).first().click();
      await page.waitForFunction(id => { const a = window.__clips.at(-1); return a && a.currentSrc.endsWith(`/characters/${id}.mp3`) && a.currentTime > 0 && !a.paused; }, id);
      assert.equal(await page.locator('#dlg .voice-note').count(), 0, id);
      const firstCount = await page.evaluate(() => window.__clips.length);
      await page.locator('.say-again').click();
      assert.ok(await page.evaluate(n => window.__clips.length > n, firstCount), id + ' replay');
      if (id === 'qazanqap') {
        const count = await page.evaluate(() => window.__clips.length);
        await page.locator('[data-qa]').first().click();
        assert.equal(await page.evaluate(() => window.__clips.length), count, 'Answers remain text-only');
        assert.equal(await page.evaluate(() => window.__clips.at(-1).paused), true);
      }
      await page.locator('#dlg .dlg-x').click();
      await page.waitForFunction(() => window.__clips.at(-1).paused);
    }
    await page.goto(base + '#/zhattayiq');
    await page.locator('.m-say').waitFor();
    const n = await page.evaluate(() => DATA.PROVERBS.length);
    for (let i = 0; i < n; i++) {
      await page.locator(`#ml [data-p="${i}"]`).click();
      await page.locator('.m-say').click();
      await page.waitForFunction(file => { const a = window.__clips.at(-1); return a && a.currentSrc.endsWith(file) && a.currentTime > 0 && !a.paused; }, `/proverbs/${String(i + 1).padStart(2, '0')}.mp3`);
    }
    assert.deepEqual(errors, []);
    console.log(`${ids.length} кейіпкер мен ${n} мақалдың аудиосы қазақша браузер дауысы жоқ кезде ойнатылды.`);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
