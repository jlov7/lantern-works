import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { RULES } from '../src/engine/rules';
import { LEGACY_RULES_VERSION } from '../src/engine/versions';
import { savedRunSchema } from '../src/ui/schema';
import { goPlace } from './workspace-helpers';

test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });
const tape = savedRunSchema.parse(JSON.parse(readFileSync('test-fixtures/replays/sign-tapes.json', 'utf8')).main);

async function waitForPlan(page: Page, day: number) {
  await page.addInitScript(day => {
    const Original = window.Worker;
    let held = true;
    let release: (() => void) | undefined;
    window.addEventListener('resume-planning', () => { held = false; release?.(); }, { once: true });
    window.Worker = class extends Original {
      override postMessage(message: unknown) {
        const request = message as { selected?: string; state?: { day: number } };
        if (held && request?.state?.day === day && 'selected' in request) {
          release = () => super.postMessage(message);
          document.documentElement.dataset.planning = request.selected ?? 'morning';
        } else super.postMessage(message);
      }
    };
  }, day);
  const save = day === 4 ? { ...tape, rules: LEGACY_RULES_VERSION } : {
    rules: RULES.version, config: { scenarioId: 'main-street', seed: 'first-season' },
    commands: [{ type: 'accept', requestId: 'd0-r0', maker: 'h1' }, { type: 'runDay' }, { type: 'runDay' }],
  };
  await page.goto('/');
  await page.evaluate(save => {
    localStorage.clear();
    localStorage.setItem('lantern.runs.v1', JSON.stringify([save]));
    localStorage.setItem('lantern.guide.v1', 'seen');
    localStorage.setItem('lantern.stamps.v1', '["first-season"]');
  }, { ...save, v: 1, label: 'Late morning', id: 'slow', savedAt: '2026-10-26T23:04:05.618Z' });
  await page.reload();
  await page.getByRole('button', { name: 'Continue Late morning' }).click();
}

async function releasePlan(page: Page) {
  await expect(page.getByRole('status').filter({ hasText: 'Checking the studio' })).toBeVisible();
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => {
    window.dispatchEvent(new Event('resume-planning'));
    resolve();
  }))));
}

for (const key of ['Enter', 'Space']) test(`${key} hands off to the selected customer even before the first plan returns`, async ({ page }) => {
  await waitForPlan(page, 4);
  await goPlace(page, 'Work');
  const mina = page.locator('main.stage .lw-world:visible').getByRole('button', { name: /^Mina, / });
  await mina.focus();
  await mina.press(key);
  await expect(page.locator('html')).toHaveAttribute('data-planning', 'd4-r2');
  await releasePlan(page);
  await expect(page.locator('#tn-d4-r2')).toBeFocused();
  await expect(page.locator('#tn-d4-r2')).toBeInViewport();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('lantern.runs.v1')!)[0].commands)).toEqual(tape.commands);
});

for (const moveOn of [false, true]) test(`the next window waits for its heading${moveOn ? ' and honours a different focus' : ''}`, async ({ page }) => {
  await waitForPlan(page, 3);
  await page.locator('.project-notice').click();
  await page.getByRole('button', { name: /Give the new band the wall/ }).click();
  await page.getByRole('button', { name: 'Review this proof', exact: true }).click();
  await page.getByRole('button', { name: 'Approve proof & book', exact: true }).click();
  await page.getByRole('button', { name: /^Open .*Day 3/ }).click();
  await page.getByRole('button', { name: 'Open as normal', exact: true }).click();
  await expect(page.locator('.toast')).toHaveCount(0, { timeout: 1000 });
  await page.getByRole('button', { name: /^Open .*Day 3/ }).click();
  await page.locator('.evening, .call').first().waitFor();
  const call = page.locator('.call');
  if (await call.count()) await call.getByRole('button', { name: 'Leave it', exact: true }).click();
  await page.getByRole('button', { name: "Review tomorrow's window", exact: true }).click();
  const work = page.getByRole('navigation', { name: 'Game places' }).getByRole('button', { name: 'Work', exact: true });
  if (moveOn) await work.focus();
  await releasePlan(page);
  const heading = page.locator('#window-h');
  await expect(heading).toBeVisible();
  await expect(moveOn ? work : heading).toBeFocused();
  if (!moveOn) await expect(heading).toBeInViewport({ ratio: 0.99 });
});
