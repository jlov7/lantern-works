import { expect, test, type Page } from '@playwright/test';
import { replay } from '../src/engine/sim';
import { SPARE_CHAIR_CONFIG, SPARE_CHAIR_POSTER, SPARE_CHAIR_VISIT, spareChairScene } from '../src/engine/spareChair';
import { encodeShare } from '../src/ui/persist';
import type { SavedRun } from '../src/ui/schema';

const runs = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('lantern.runs.v1') ?? '[]') as SavedRun[]);
const press = (page: Page) => page.getByRole('button', { name: 'Run the press until closing' }).click();
const stage = (page: Page, name: string) => expect(page.locator('main')).toHaveAttribute('data-foyer-stage', name);

async function enter(page: Page) {
  await page.goto('/');
  await page.getByText('Short visits and practice', { exact: true }).click();
  await page.getByRole('button', { name: 'Play The spare chair' }).click();
  await stage(page, 'mina');
}

async function deliverMatinee(page: Page) {
  await page.getByRole('button', { name: 'Take Mina’s matinee poster' }).click();
  await expect(page.locator('[data-mount]')).toHaveCount(0);
  await press(page);
  await stage(page, 'bea');
  await expect(page.locator('[data-mount="poster"]')).toHaveAttribute('data-job', 'c1-l1');
}

test.beforeEach(async ({ page }, info) => {
  if (info.project.name === 'phone') await page.setViewportSize({ width: 382, height: 580 });
});

test('one table and two doors are played from the same visit and keep their own prints', async ({ page }, info) => {
  await enter(page);
  await page.screenshot({ path: info.outputPath('mina.png') });
  await deliverMatinee(page);
  await page.screenshot({ path: info.outputPath('bea.png') });
  await page.getByRole('radio', { name: /One table notice/ }).check();
  await page.getByRole('button', { name: 'Book the table notice' }).click();
  await press(page);
  await stage(page, 'close');
  await expect(page.locator('[data-mount="table"]')).toHaveCount(1);
  await expect(page.getByText('1 of 1 hung · 500 cr earned')).toBeVisible();
  if (info.project.name === 'phone') {
    const notice = page.getByRole('button', { name: 'Inspect print: Mending at this table' });
    await notice.click();
    await page.setViewportSize({ width: 594, height: 368 });
    const close = page.getByRole('dialog', { name: 'Mending at this table' }).getByRole('button', { name: 'Close' });
    await close.click();
    await expect(notice).toBeFocused();
    await page.setViewportSize({ width: 382, height: 580 });
    if (info.project.use.hasTouch) await notice.tap();
    else await notice.click();
    await close.click();
    await expect(notice).toBeFocused();
  }
  const [first] = await runs(page);
  await page.getByRole('button', { name: 'Try another booking with Bea' }).click();
  await stage(page, 'bea');
  const fork = (await runs(page)).find(run => run.parentId === first!.id)!;
  expect(fork.commands).toEqual(first!.commands.slice(0, 2));
  await page.getByRole('radio', { name: /A print for each door/ }).check();
  await page.getByRole('button', { name: 'Book the two door prints' }).click();
  await press(page);
  const compare = page.getByRole('region', { name: 'Your two bookings' });
  await expect(compare).toContainText('1 of 1 hung · 500 cr earned');
  await expect(compare).toContainText('2 of 2 hung · 900 cr earned');
  await expect(page.locator('[data-mount="cinema-door"]')).toHaveAttribute('data-job', 'c2-l1');
  await page.screenshot({ path: info.outputPath('cinema.png') });
  await page.getByRole('button', { name: 'Bea’s shop door', exact: true }).click();
  const sheet = page.getByRole('button', { name: 'Inspect print: Mending in the cinema foyer' });
  await expect(sheet).toHaveAttribute('data-job', 'c2-l2');
  const inspection = page.getByRole('dialog', { name: 'Mending in the cinema foyer' });
  if (info.project.use.hasTouch) await sheet.tap();
  else await sheet.click();
  await inspection.getByRole('button', { name: 'Close' }).click();
  await expect(sheet).toBeFocused();
  await sheet.press('Enter');
  await expect(inspection).toContainText('From the knit shop, cross to The Little Cinema.');
  await page.keyboard.press('Escape');
  await expect(sheet).toBeFocused();
  await page.screenshot({ path: info.outputPath('knit-shop.png') });
  const saved = await runs(page);
  expect(saved.find(s => s.id === first!.id)).toEqual(first);
  const branch = saved.find(s => s.id === fork.id)!;
  const native = replay(branch.config, branch.commands, branch.rules);
  expect(native.errors).toEqual([]);
  expect(spareChairScene(native.state)?.prints.map(p => p.deliveredAt)).toEqual([813, 768]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Continue this season' }).click();
  await expect(page.locator('main[data-foyer-stage]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Window/, exact: true }).first()).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Continue The spare chair · Visit 2 · Two door prints', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Window', exact: true }).first()).toBeVisible();
  await expect(page.locator('main[data-foyer-stage]')).toHaveCount(0);
});

test('an older tab cannot book over a newer visit', async ({ page, context }) => {
  await enter(page);
  await deliverMatinee(page);
  const other = await context.newPage();
  await other.goto('/');
  await other.getByRole('button', { name: 'Continue The spare chair', exact: true }).click();
  await stage(other, 'bea');
  await page.getByRole('button', { name: 'Pass on Bea’s booking' }).click();
  await other.getByRole('radio', { name: /One table notice/ }).check();
  await other.getByRole('button', { name: 'Book the table notice' }).click();
  await expect(other.getByRole('alert')).toContainText('changed in another tab');
  expect((await runs(page))[0]!.commands.at(-1)).toMatchObject({ type: 'decline' });
  await other.close();
});

test('an unfinished door stays bare and the saved receipt survives an offline return', async ({ page, context }) => {
  await enter(page);
  await deliverMatinee(page);
  await page.getByRole('radio', { name: /A print for each door/ }).check();
  await page.getByRole('checkbox', { name: /Give both prints to Ada/ }).check();
  const unbooked = await runs(page);
  await page.reload();
  await page.getByRole('button', { name: 'Continue The spare chair', exact: true }).click();
  await expect(page.getByRole('radio', { name: /A print for each door/ })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: /Give both prints to Ada/ })).toBeChecked();
  expect(await runs(page)).toEqual(unbooked);
  await page.getByRole('button', { name: 'Book the two door prints' }).click();
  await press(page);
  const receipt = '1 of 2 hung · 450 cr earned · 450 cr refunded · 90 cr fee';
  await expect(page.getByText(receipt)).toBeVisible();
  await page.getByRole('button', { name: 'Bea’s shop door', exact: true }).click();
  await expect(page.locator('[data-mount]')).toHaveCount(0);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'Continue The spare chair', exact: true }).click();
  await expect(page.getByText(receipt)).toBeVisible();
  await page.getByRole('button', { name: 'Bea’s shop door', exact: true }).click();
  await expect(page.locator('[data-mount]')).toHaveCount(0);
  await expect.poll(() => page.locator('.foyer-backdrop:visible').evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});

test('keeping a shared closing after entering the studio resumes in that studio', async ({ page }) => {
  const payload = await encodeShare(SPARE_CHAIR_CONFIG, [
    { type: 'accept', requestId: SPARE_CHAIR_POSTER }, { type: 'runDay' },
    { type: 'accept', requestId: SPARE_CHAIR_VISIT }, { type: 'runDay' },
  ], 'Mina and Bea');
  await page.goto(`/#s=${payload}`);
  await stage(page, 'close');
  await expect(page.getByRole('region', { name: 'Your two bookings' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Continue this season' }).click();
  await page.getByRole('button', { name: 'Save a copy and continue', exact: true }).click();
  expect(await runs(page)).toMatchObject([{ label: 'Copy: Mina and Bea', fullStudio: true }]);
  await page.reload();
  await page.getByRole('button', { name: 'Continue Copy: Mina and Bea', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Window', exact: true }).first()).toBeVisible();
});

test('declining the first poster leaves the foyer quiet, and declining Bea keeps Mina’s work', async ({ page }) => {
  await enter(page);
  await page.getByRole('button', { name: 'Pass on the matinee' }).click();
  await page.getByRole('button', { name: 'Close the studio for today' }).click();
  await expect(page.getByRole('heading', { name: 'The quiet foyer' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try another booking with Bea' })).toHaveCount(0);
  await expect(page.locator('[data-mount]')).toHaveCount(0);
  await enter(page);
  await deliverMatinee(page);
  await page.getByRole('button', { name: 'Pass on Bea’s booking' }).click();
  await page.getByRole('button', { name: 'Close the studio for today' }).click();
  await expect(page.locator('[data-mount]')).toHaveCount(1);
  await expect(page.getByText('No prints promised')).toBeVisible();
  await page.getByRole('button', { name: 'Try another booking with Bea' }).click();
  await stage(page, 'bea');
});
