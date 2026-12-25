// Run against npm run preview with Playwright available on NODE_PATH and Chrome installed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { newShade } from '../../src/rules/shade.ts';
import { exportCode } from '../../src/rules/saveCode.ts';
import { nextBackup } from '../../src/rules/saveSafe.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const primary = 'ash-and-obol.shade.v1';
const backup = 'ash-and-obol.shade.backup.v1';
const now = Date.UTC(2026, 11, 25);
const original = newShade('Original', 'blade', now, 7);
const raw = JSON.stringify(original);
const copy = nextBackup(raw, original, null, now);
const incoming = newShade('Imported', 'blade', now - 1, 8);
const { equip, ...partial } = incoming;
const broken = 'AO1.' + Buffer.from(JSON.stringify(partial)).toString('base64url');

for (const viewport of [{ width: 375, height: 812 }, { width: 1280, height: 800 }]) {
  for (const recovery of [false, true]) {
    const screen = recovery ? 'recovery' : 'Shade';
    test(`GIVEN ${screen} at ${viewport.width}px WHEN a code is rejected or storage fails THEN both slots survive and retry restores the shade`, async t => {
      const browser = await chromium.launch({ channel: 'chrome' });
      t.after(() => browser.close());
      const page = await browser.newPage({ viewport });
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
      await page.clock.setFixedTime(now);
      const initial = [recovery ? '{broken' : raw, copy];
      await page.addInitScript(({ primary, backup, initial }) => {
        if (localStorage.getItem(primary) === null) {
          localStorage.setItem(primary, initial[0]);
          localStorage.setItem(backup, initial[1]);
        }
      }, { primary, backup, initial });
      await page.goto('http://localhost:8164/#grind/shade');
      const field = page.locator('textarea[placeholder^="AO1."]');
      const submit = page.getByRole('button', { name: recovery ? 'Restore from code' : 'Import and replace' });
      const slots = () => page.evaluate(keys => keys.map(key => localStorage.getItem(key)), [primary, backup]);
      const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const prompts = [];
      page.on('dialog', async dialog => {
        prompts.push(dialog.message());
        await dialog.accept();
      });
      const failures = [
        [broken, /not a complete gladiator/],
        [exportCode({ ...incoming, v: 2 }), /newer version/],
        [exportCode({ ...incoming, pack: { 'sword@1': -1 } }), /not a complete gladiator/]
      ];
      for (const [code, message] of failures) {
        await field.fill(code);
        await fits();
        await submit.click();
        await page.getByText(message).waitFor();
        assert.deepEqual(prompts, []);
        assert.deepEqual(await slots(), initial);
        await fits();
      }

      const candidate = structuredClone(incoming);
      if (recovery) {
        delete candidate.pointBudget;
        candidate.wager = { n: 1, around: 1, side: 0, stake: 10, payout: 20 };
      }
      await field.fill(exportCode(candidate));
      await page.evaluate(key => {
        const write = Storage.prototype.setItem;
        Storage.prototype.setItem = function (name, value) {
          if (name === key) throw new DOMException('Full', 'QuotaExceededError');
          return write.call(this, name, value);
        };
      }, primary);
      await submit.click();
      await page.getByText(/Check your browser storage/).waitFor();
      assert.deepEqual(await slots(), initial);
      assert.equal(prompts.length, recovery ? 0 : 1);
      await fits();
      await page.reload();
      await field.fill(exportCode(candidate));
      await Promise.all([page.waitForEvent('load'), submit.click()]);
      await page.locator('.save-code textarea').waitFor();
      await fits();
      const restored = JSON.parse((await slots())[0]);
      assert.equal(restored.name, incoming.name);
      assert.equal(restored.purse, recovery ? 35 : 25);
      assert.equal(restored.pointBudget, 1);
      assert.equal(restored.v, 1);
      assert.deepEqual(errors, []);
    });
  }
}
