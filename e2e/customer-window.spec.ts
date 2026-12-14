import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });

test('Yara and the decision are both in sight after a story handoff', async ({ page }, info) => {
  const short = info.project.name === 'phone';
  await page.setViewportSize(short ? { width: 382, height: 580 } : { width: 393, height: 852 });
  await page.addInitScript(() => localStorage.setItem('lantern.prefs.v1', JSON.stringify({ studioView: 'illustrated', sound: false })));
  await page.goto('/?opening=promise');
  const press = (name: string) => page.getByRole('button', { name, exact: true }).press('Enter');
  await press('Meet Clem at the jazz bar');
  await page.getByRole('radio', { name: /keep a place for your order/ }).check();
  await page.getByRole('radio', { name: /^The musicians/ }).check();
  await press('Book for 900 cr');
  await press('Run the press');
  await press('Lift Clem’s print');
  await press('Hang it in Clem’s window');
  await press('Open the next morning');
  await press('Meet Yara at the window');

  await expect(page.getByRole('heading', { name: 'Yara', exact: true })).toBeFocused();
  const portrait = page.locator(short ? '.ticket-portrait img' : '.atelier-customer img');
  await expect(portrait).toHaveAttribute('src', /yara-.*\.webp/);
  await portrait.evaluate(image => (image as HTMLImageElement).decode());
  const take = page.getByRole('button', { name: 'Take it', exact: true });
  await expect(take).toBeInViewport({ ratio: 1 });
  for (const item of [portrait, take]) {
    expect(await item.evaluate(node => {
      const { left, width, top, bottom } = node.getBoundingClientRect();
      return [top + 1, bottom - 1].every(y => node.contains(document.elementFromPoint(left + width / 2, y)));
    })).toBe(true);
  }
  await take.press('Enter');
  await expect(page.getByRole('heading', { name: 'Yara has your answer' })).toBeVisible();
});

test('a missing portrait sheet leaves a drawn visitor and a usable order', async ({ page }) => {
  let blocked = false;
  await page.route('**/assets/customers-street-*.webp', route => {
    blocked = true;
    return route.abort();
  });
  await page.goto('/#play=main-street:e2e-1');
  await page.getByRole('button', { name: 'Take it', exact: true }).click();
  await page.getByRole('button', { name: /^Next customer/ }).click();
  const window = page.getByRole('region', { name: 'Priya at the studio window' });
  await expect(window.locator('.atelier-portrait-vector')).toBeVisible();
  expect(blocked).toBe(true);
  await page.getByRole('button', { name: 'Decline this request', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Priya has your answer' })).toBeVisible();
});
