import { expect, test, type Locator } from '@playwright/test';
import type { SavedRun } from '../src/ui/schema';

test('the Christmas setting carries the same authored print and season through an offline reopen', async ({ browser, baseURL }, info) => {
  const phone = info.project.name === 'phone';
  const results: Pick<SavedRun, 'commands' | 'config' | 'rules'>[] = [];
  for (const christmas of [false, true]) {
    const context = await browser.newContext({ baseURL, hasTouch: phone, reducedMotion: 'reduce', viewport: phone ? { width: 382, height: 580 } : { width: 1280, height: 800 } });
    try {
      const page = await context.newPage();
      const press = (locator: Locator) => phone ? locator.tap() : locator.press('Enter');
      const stored = () => page.evaluate(() => (JSON.parse(localStorage.getItem('lantern.runs.v1') ?? '[]') as SavedRun[])[0]);
      await page.goto('/');
      const toggle = page.getByRole('checkbox', { name: 'Christmas setting' });
      await expect(toggle).not.toBeChecked();
      if (christmas) {
        await (phone ? toggle.tap() : toggle.press('Space'));
        await expect(toggle).toBeChecked();
        const winter = page.locator('.title-scene[data-winterscape] img').first();
        await expect.poll(() => winter.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(1080);
        await page.screenshot({ path: info.outputPath('christmas-title.png') });
        await page.evaluate(async () => { await navigator.serviceWorker.ready; });
        await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
        await context.setOffline(true);
        await page.reload();
        await expect(toggle).toBeChecked();
        await expect.poll(() => winter.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(1080);
      }
      await press(page.getByRole('link', { name: 'Make Clem’s first print', exact: true }));
      await press(page.getByRole('button', { name: 'Meet Clem at the jazz bar' }));
      const christmasBrief = page.getByText(/Last set before Christmas/);
      if (christmas) await expect(christmasBrief).toBeVisible();
      else await expect(christmasBrief).toHaveCount(0);
      await page.getByText('Add a headline', { exact: true }).click();
      await page.getByRole('textbox', { name: 'A line of your own' }).fill('Leave a light on');
      await press(page.getByRole('button', { name: 'Book for 900 cr' }));
      for (const name of ['Run the press', 'Lift Clem’s print', 'Hang it in Clem’s window']) await press(page.getByRole('button', { name, exact: true }));
      const print = page.locator('.clem-window-print');
      await expect(print).toHaveAttribute('data-delivered-piece', 'c1-l1');
      await expect(print.locator('svg.designed-artwork__print')).toHaveAccessibleName(/Leave a light on/);
      const christmasBeat = page.getByText(/until the last bus has gone/);
      if (christmas) await expect(christmasBeat).toBeVisible();
      else await expect(christmasBeat).toHaveCount(0);
      await press(page.getByRole('button', { name: 'Open the next morning' }));
      await expect(page).toHaveTitle('Day 2 of 12, Main Street - Lantern Works');
      await expect.poll(stored).toBeDefined();
      const run = (await stored())!;
      results.push({ commands: run.commands, config: run.config, rules: run.rules });
      if (christmas) {
        const settingsButton = page.getByRole('button', { name: 'Settings', exact: true });
        if (!await settingsButton.isVisible()) await press(page.locator('summary[aria-label="More: the books, Claude and settings"]'));
        await press(settingsButton);
        const settings = page.getByRole('dialog', { name: 'Settings' });
        const inGame = settings.getByRole('checkbox', { name: 'Christmas setting' });
        await expect(inGame).toBeChecked();
        await (phone ? inGame.tap() : inGame.press('Space'));
        await expect(inGame).not.toBeChecked();
        await press(settings.getByRole('button', { name: 'Close', exact: true }));
        await expect(page.locator('.game')).not.toHaveAttribute('data-christmas');
        expect(await stored()).toEqual(run);
        await press(page.getByRole('button', { name: 'Lantern Works: back to the street map' }));
        await expect(page.getByRole('checkbox', { name: 'Christmas setting' })).not.toBeChecked();
      }
    } finally {
      await context.setOffline(false);
      await context.close();
    }
  }
  expect(results[0]).toEqual(results[1]);
});
