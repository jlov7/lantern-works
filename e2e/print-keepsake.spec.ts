import { expect, test } from '@playwright/test';
import { projectBrief } from '../src/engine/projects';
import { applyCommand, replay } from '../src/engine/sim';
import { deliverFirstOrder, freshFirstOrder } from '../src/ui/game/firstOrder';
import { goPlace } from './workspace-helpers';

test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });

test('the paid class puts the player’s poster next to Yara’s flyer, even after reopening', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lantern.prefs.v1', JSON.stringify({ studioView: 'illustrated', sound: false })));
  const press = (name: string) => page.getByRole('button', { name, exact: true }).press('Enter');
  await page.goto('/?opening=promise');
  await press('Meet Clem at the jazz bar');
  await page.getByRole('radio', { name: /keep a place for your order/ }).check();
  await page.getByRole('radio', { name: /^The musicians/ }).check();
  await page.getByText('Add a headline', { exact: true }).click();
  await page.getByRole('textbox', { name: 'A line of your own' }).fill('The street where we met');
  await press('Poppy & cream');
  for (const label of ['Book for 900 cr', 'Run the press', 'Lift Clem’s print', 'Hang it in Clem’s window', 'Open the next morning', 'Meet Yara at the window', 'Take it']) await press(label);
  await expect(page.getByRole('heading', { name: 'Yara has your answer' })).toBeVisible();
  await expect(page.locator('.print-keepsake')).toHaveCount(0);
  await page.getByRole('button', { name: /^Open (the shop for )?Day 2/ }).click();
  const evening = page.getByRole('heading', { name: 'Day 2, evening' });
  const skip = page.getByRole('button', { name: 'Skip to evening', exact: true });
  await expect(skip.or(evening).first()).toBeVisible();
  if (await skip.isVisible()) await skip.click();
  const school = page.locator('.evening .print-keepsake');
  await expect(school).toHaveAccessibleName('After class at Yara’s');
  await expect(school.locator('.designed-artwork__print')).toHaveAccessibleName(/The street where we met/);
  await expect(school.locator('.designed-artwork__print')).toHaveAttribute('data-palette', 'poppy');
  await expect(school.locator('.keepsake-second svg').first()).toHaveAttribute('data-subject', 'dancer');
  await expect(school).toContainText('four left feet');
  await expect(school).toContainText('Delivered Day 2 at 2:33pm');
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('lantern.runs.v1')!)[0].commands);
  const commands = await saved();
  await page.goto('/');
  await press('Continue A promise: Main Street');
  await goPlace(page, 'Work');
  const memory = page.locator('.portfolio .keepsake-memory');
  for (const piece of [0, 1]) {
    await page.locator('.portfolio-choice').nth(piece).click();
    await memory.locator('summary').press('Enter');
    await expect(memory.locator('.designed-artwork__print')).toHaveAccessibleName(/The street where we met/);
  }
  expect(await saved()).toEqual(commands);
});

test('a restored anniversary shows both approved prints and the story above the dock', async ({ page }, info) => {
  const phone = info.project.name.endsWith('phone');
  if (phone) await page.setViewportSize({ width: 382, height: 580 });
  const first = freshFirstOrder(true);
  first.design = { ...first.design, pieces: [{ ...first.design.pieces[0]!, headline: 'Six chairs and a piano' }] };
  const advance = { type: 'runDay' } as const;
  const start = applyCommand(deliverFirstOrder(first)!.state, advance).state;
  const design = projectBrief(start, 'clem-ten', 'first-night').defaultDesign;
  design.pieces[0] = { ...design.pieces[0]!, headline: 'One more song' };
  const commands = [...start.commands, { type: 'acceptProject', projectId: 'clem-ten', approach: 'first-night', design } as const, advance, advance];
  const run = replay(start.config, commands, start.rulesVersion);
  expect(run.errors).toEqual([]);
  await page.goto('/');
  await page.evaluate(save => {
    localStorage.setItem('lantern.guide.v1', 'seen');
    localStorage.setItem('lantern.stamps.v1', '["first-season"]');
    localStorage.setItem('lantern.runs.v1', JSON.stringify([save]));
    localStorage.setItem('lantern.evening.v1', JSON.stringify({ runId: save.id, day: 3 }));
  }, { v: 1, id: 'anniversary', label: 'One more song', savedAt: '2026-12-12T17:00:00.000Z', rules: start.rulesVersion, config: start.config, commands });
  await page.reload();
  await page.getByRole('button', { name: 'Continue One more song' }).click();
  const scene = page.locator('.evening .print-keepsake');
  await expect(scene).toHaveAccessibleName('At Clem’s anniversary');
  await expect(scene.locator('.keepsake-poster .designed-artwork__print')).toHaveAccessibleName(/Six chairs and a piano/);
  await expect(scene.locator('.keepsake-second .designed-artwork__print')).toHaveAccessibleName(/One more song/);
  await expect(scene.locator('.opening-ticket')).toHaveCount(1);
  await page.evaluate(() => document.fonts.ready);
  const line = scene.getByText(/He waved/);
  await expect(line).toBeInViewport({ ratio: 0.99 });
  const quote = (await line.boundingBox())!;
  expect(quote.y + quote.height).toBeLessThanOrEqual((await page.locator('.workspace-dock').boundingBox())!.y);
  await page.getByRole('button', { name: 'Lift Clem’s print' }).click();
  await expect(page.locator('.evening .print-lift')).toHaveAttribute('data-lifted', 'true');
  await page.setViewportSize({ width: 375, height: 667 });
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('lantern.runs.v1')!)[0].commands)).toEqual(commands);
});
