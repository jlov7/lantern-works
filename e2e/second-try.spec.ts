import { expect, test, type Page } from '@playwright/test';
import festival from '../test-fixtures/replays/festival-season1.json' with { type: 'json' };
import { RULES } from '../src/engine/rules';
import { axe } from './design-pack-helpers';
import { selectCustomer } from './workspace-helpers';

test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });

async function morning(page: Page, length: number) {
  const save = { ...festival, rules: RULES.version, commands: festival.commands.slice(0, length), label: 'A tight fit' };
  await page.goto('/');
  await page.evaluate(save => {
    localStorage.clear();
    localStorage.setItem('lantern.runs.v1', JSON.stringify([save]));
    localStorage.setItem('lantern.guide.v1', 'seen');
    localStorage.setItem('lantern.stamps.v1', '["first-season"]');
    localStorage.setItem('lantern.prefs.v1', JSON.stringify({ studioView: 'illustrated', sound: false, motion: 'reduce' }));
  }, save);
  await page.reload();
  await page.getByRole('button', { name: 'Continue A tight fit' }).click();
  await expect(page.getByRole('button', { name: /^See all \d+ neighbours$/ })).toBeVisible();
  return save.commands;
}

const commands = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('lantern.runs.v1')!)[0].commands);

test('a fitting order can trade two second chances, and a temp changes the answer', async ({ page }) => {
  const saved = await morning(page, 23);
  const ticket = await selectCustomer(page, 'd3-r0');
  await expect(ticket).toContainText('Fits');
  const table = ticket.getByRole('table', { name: 'If one of these jobs needs a redo' });
  await expect(table.getByRole('columnheader', { name: 'With Rosa' })).toBeVisible();
  await expect(table.getByRole('row', { name: /Clem.*Anniversary photograph.*Day 5/ }).getByRole('cell')).toHaveText(['On time', 'Late']);
  await expect(table.getByRole('row', { name: /Zainab.*Roses for the weekend.*Day 4/ }).getByRole('cell')).toHaveText(['Late', 'On time']);
  const take = ticket.getByRole('button', { name: 'Take it', exact: true });
  await expect(take).toHaveAccessibleDescription(/With Rosa.*Clem.*Zainab/);
  await axe(page, '#ticket-d3-r0');
  if (page.viewportSize()!.width <= 430) {
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await expect(table).toHaveCount(0);
    await expect(ticket.getByText('Late with Rosa.', { exact: true })).toBeVisible();
    await expect(ticket.getByText('On time with Rosa.', { exact: true })).toBeVisible();
    expect(await ticket.getByText('Late with Rosa.', { exact: true }).evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThan(26);
    await expect(take).toHaveAccessibleDescription(/With Rosa.*Clem.*Zainab/);
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  }
  const counter = await selectCustomer(page, 'd3-r4');
  await expect(counter.getByRole('columnheader', { name: 'With Ines' })).toBeVisible();
  await expect(counter.locator('.btn-take')).toHaveAccessibleName('Take at 290 cr');
  expect(await commands(page)).toEqual(saved);
  await selectCustomer(page, 'd3-r0');
  const levers = page.locator('.decision-levers');
  await levers.locator('summary').click();
  await levers.getByRole('button', { name: /temp/i }).click();
  await expect.poll(() => commands(page)).toEqual([...saved, { type: 'temp' }]);
  await expect(take).toBeEnabled();
  await expect(table).toHaveCount(0);
  await expect(take).not.toHaveAttribute('aria-describedby');
  await take.press('Enter');
  await expect.poll(() => commands(page)).toEqual([...saved, { type: 'temp' }, { type: 'accept', requestId: 'd3-r0' }]);
});

test('a redo forecast belongs to a specific maker and goes away when the selection changes', async ({ page }) => {
  const saved = await morning(page, 75);
  const ticket = await selectCustomer(page, 'd7-r1');
  await expect(ticket.getByRole('table')).toHaveCount(0);
  await ticket.getByRole('button', { name: 'Tomas makes it' }).press('Enter');
  await expect(ticket.getByRole('row', { name: /Ollie/ }).getByRole('cell')).toHaveText(['On time', 'Late']);
  await expect(ticket.getByRole('button', { name: 'Take with Tomas' })).toHaveAccessibleDescription(/With Yara.*Ollie/);
  const next = await selectCustomer(page, 'd7-r3');
  await expect(next.getByRole('row', { name: /Hana/ }).getByRole('cell')).toHaveText(['On time', 'Late']);
  await expect(next.getByRole('row', { name: /Ollie/ })).toHaveCount(0);
  expect(await commands(page)).toEqual(saved);
});

test('a slow quote cannot put the previous neighbour’s redo forecast on the next ticket', async ({ page }) => {
  await page.addInitScript(() => {
    const Original = window.Worker;
    window.Worker = class extends Original {
      override postMessage(message: unknown) {
        if (message && typeof message === 'object' && 'selected' in message && message.selected === 'd3-r4') {
          window.addEventListener('resume-planning', () => super.postMessage(message), { once: true });
          document.documentElement.dataset.held = 'yes';
        } else super.postMessage(message);
      }
    };
  });
  const saved = await morning(page, 23);
  const ticket = await selectCustomer(page, 'd3-r0');
  await expect(ticket.getByRole('columnheader', { name: 'With Rosa' })).toBeVisible();
  await page.getByRole('button', { name: /^See all \d+ neighbours$/ }).click();
  await page.getByRole('dialog', { name: 'Compare all neighbours' }).locator('[data-request-id="d3-r4"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-held', 'yes');
  await expect(page.getByRole('status').filter({ hasText: 'Checking the studio' })).toBeVisible();
  await expect(page.getByRole('table', { name: 'If one of these jobs needs a redo' })).toHaveCount(0);
  await expect(page.locator('[aria-describedby^="redo-"]')).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event('resume-planning')));
  await expect(page.getByRole('columnheader', { name: 'With Ines' })).toBeVisible();
  expect(await commands(page)).toEqual(saved);
});
