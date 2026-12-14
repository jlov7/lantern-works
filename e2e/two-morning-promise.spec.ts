import { expect, test } from '@playwright/test';
import { axe } from './design-pack-helpers';

test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });

test('the promise and proof survive a reload and the other edition replays from the same morning', async ({ page }, info) => {
  const phone = info.project.name.endsWith('phone');
  const shortPhone = info.project.name === 'phone';
  const miniature = info.project.name === 'desktop' || shortPhone;
  if (shortPhone) await page.setViewportSize({ width: 382, height: 580 });
  await page.addInitScript(studioView => {
    localStorage.setItem('lantern.prefs.v1', JSON.stringify({ studioView, motion: 'reduce', sound: false }));
  }, miniature ? 'miniature' : 'illustrated');
  const press = async (name: string) => {
    const button = page.getByRole('button', { name, exact: true });
    if (info.project.use.hasTouch) await button.tap();
    else await button.press('Enter');
  };
  const printAndOpen = async () => {
    if (miniature) {
      const world = page.locator('.first-order-world');
      await expect(world).toHaveAttribute('data-world-ready', 'true', { timeout: 20_000 });
      await expect(world).toHaveAttribute('data-fallback', 'false');
    }
    await press('Run the press');
    await press('Lift Clem’s print');
    await press('Hang it in Clem’s window');
    await press('Open the next morning');
  };
  const keptHeading = phone ? 'Yara is back' : 'Yara’s place is empty';
  const brokenHeading = phone ? 'Yara’s place is empty' : 'Yara is back';
  const promiseName = phone ? /keep a place for your order/ : /put the room on the poster/;
  const carriedProof = page.locator('.first-order-morning-print > .designed-artwork__print');

  await page.goto('/?opening=first-order');
  await press('Meet Clem at the jazz bar');
  await expect.poll(() => page.evaluate(() => JSON.parse(sessionStorage.getItem('lantern.first-order.v1') ?? '{}').step)).toBe('design');
  const ordinaryDraft = await page.evaluate(() => sessionStorage.getItem('lantern.first-order.v1'));
  await page.goto('/');
  await page.getByText('Short visits and practice', { exact: true }).click();
  await page.getByRole('link', { name: 'Play Two Mornings on Main Street' }).click();
  await expect(page).toHaveURL(/opening=promise$/);
  await expect(page.getByText(/before tonight’s first set/)).toBeVisible();
  await press('Meet Clem at the jazz bar');
  await expect(page.getByRole('button', { name: 'Book for 900 cr' })).toBeDisabled();
  await expect(page.getByText(/^Promised by Day/)).toHaveCount(0);
  await expect(page.getByText(/My sister kept the very first ticket/)).toBeVisible();
  if (shortPhone) {
    await expect(page.locator('.first-order-world')).toHaveAttribute('data-world-ready', 'true', { timeout: 20_000 });
    await expect(page.locator('.first-order-tools')).toHaveCSS('overflow-y', 'visible');
  }
  await page.getByText('Say it in your own words', { exact: true }).click();
  const words = page.getByRole('textbox', { name: 'What would you say?' });
  await words.fill('If I finish this, I’ll save a place for Yara tomorrow.');
  await press('Read my promise');
  await expect(page.getByText(/couldn’t pick out one clear promise/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Confirm this promise' })).toHaveCount(0);
  const line = phone ? 'I’ll reserve tomorrow’s last slot for Yara.' : 'I’ll show Clem’s old room on tonight’s print.';
  const requests: string[] = [];
  page.on('request', request => requests.push(request.url() + (request.postData() ?? '')));
  await words.fill(line);
  await press('Read my promise');
  await expect(page.getByText('Do you mean', { exact: false })).toBeVisible();
  await expect(page.getByRole('radio', { name: promiseName })).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'Book for 900 cr' })).toBeDisabled();
  await press('Confirm this promise');
  await expect(page.getByRole('radio', { name: promiseName })).toBeChecked();
  const booking = page.getByRole('button', { name: 'Book for 900 cr', exact: true });
  const choosePoster = (name: RegExp) => page.getByRole('radio', { name }).check();
  const person = phone ? 'Yara' : 'Clem';
  await choosePoster(phone ? /^The musicians/ : /^The room/);
  await expect(booking).toHaveAccessibleDescription(`This proof would keep your promise to ${person}.`);
  await choosePoster(phone ? /^The room/ : /^The musicians/);
  await expect(booking).toHaveAccessibleDescription(`This proof would break your promise to ${person}.`);
  if (shortPhone) await expect(booking).toBeInViewport({ ratio: 1 });
  await page.getByText('Add a headline', { exact: true }).click();
  await page.getByRole('textbox', { name: 'A line of your own' }).fill('Before the first set');
  await page.getByRole('button', { name: 'Poppy & cream' }).click();
  await axe(page, '.first-order');
  await page.screenshot({ path: info.outputPath('promise-before-booking.png') });
  await press('Book for 900 cr');
  expect(await page.evaluate(() => sessionStorage.getItem('lantern.first-order-promise.v1'))).not.toContain('I’ll');
  await page.reload();
  await expect(page.getByText(promiseName)).toBeVisible();
  await printAndOpen();
  await expect(page.getByRole('heading', { name: brokenHeading })).toBeFocused();
  await expect(page.getByText('You broke your promise.')).toBeVisible();
  const comparison = page.getByRole('region', { name: 'Both mornings' });
  await expect(comparison).toHaveCount(0);
  await expect(carriedProof).toHaveAccessibleName(/Before the first set/);
  const sill = page.locator('.first-order-morning-print');
  await expect(sill.locator(phone ? '.opening-ticket' : '.morning-sketch')).toBeInViewport({ ratio: 1 });
  await expect(sill.locator(phone ? '.morning-sketch' : '.opening-ticket')).toHaveCount(0);
  await expect(carriedProof).toBeInViewport({ ratio: 1 });
  await axe(page, '.first-order');
  await page.screenshot({ path: info.outputPath('promise-broken.png') });

  await page.reload();
  await expect(page.getByRole('heading', { name: brokenHeading })).toBeVisible();
  await press('Replay the other edition');
  await expect(page.getByRole('heading', { name: 'Ready for the press' })).toBeFocused();
  await page.reload();
  await expect(page.getByRole('heading', { name: phone ? 'Replaying: The musicians' : 'Replaying: The room' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Change the proof' })).toHaveCount(0);
  await expect(page.getByText(promiseName)).toBeVisible();
  await printAndOpen();
  await expect(page.getByRole('heading', { name: keptHeading })).toBeFocused();
  await expect(page.getByText(phone ? 'You kept a place for Yara.' : 'You kept your promise.')).toBeVisible();
  if (phone) await expect(page.getByText(/smooths out the flyer sketch/)).toBeVisible();
  await expect(page.getByText(phone ? /wanted to choose the next song/ : /ticket against the print/)).toBeVisible();
  const room = comparison.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'The room', exact: true }) });
  const band = comparison.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'The musicians', exact: true }) });
  for (const [edition, layout] of [[room, 'gallery'], [band, 'headline']] as const) {
    const print = edition.locator('.designed-artwork__print');
    await expect(print).toHaveAccessibleName(/Before the first set/);
    await expect(print).toHaveAttribute('data-palette', 'poppy');
    await expect(print).toHaveAttribute('data-layout', layout);
    await expect(edition.locator('figcaption')).toContainText('In the window at');
    expect((await edition.getByRole('button', { name: /^(Continue with|Meet Yara)/ }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await expect(room.locator('.opening-ticket')).toBeVisible();
  await expect(room.locator('.morning-sketch')).toHaveCount(0);
  await expect(band.locator('.morning-sketch')).toBeVisible();
  await expect(band.locator('.opening-ticket')).toHaveCount(0);
  await expect(room).toContainText('Yara’s order is gone');
  await expect(band).toContainText('Yara’s order returns');
  await expect(room).toContainText('Clem’s sister leaves her ticket beside the print.');
  await expect(band).toContainText('Yara comes back for her new class flyer.');
  await expect(phone ? band : room).toContainText('Promise kept');
  await expect(phone ? room : band).toContainText('Promise broken');
  await page.reload();
  await expect(comparison).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(await page.evaluate(() => sessionStorage.getItem('lantern.first-order.v1'))).toBe(ordinaryDraft);
  await axe(page, '.first-order');
  await page.screenshot({ path: info.outputPath('promise-kept.png') });

  await press(phone && !shortPhone ? 'Meet Yara with the musicians’ print' : 'Continue with the room');
  await expect(page).toHaveTitle('Day 2 of 12, Main Street - Lantern Works');
  await expect(page).toHaveURL(url => !url.searchParams.has('opening'));
  if (phone && !shortPhone) {
    const yara = page.getByRole('heading', { name: 'Yara', exact: true });
    await expect(yara).toBeFocused();
    await expect(yara).toBeInViewport();
  }
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('lantern.runs.v1') ?? '[]')[0]);
  expect(requests.every(request => !request.includes(line) && !request.includes(encodeURIComponent(line)))).toBe(true);
  expect(save).toMatchObject({
    label: 'A promise: Main Street', rules: 'lantern-7.2.0', config: { opening: 'clem-first-order' },
    commands: [expect.objectContaining({ type: 'accept', intention: phone && !shortPhone ? 'clem-band' : 'clem-room' }), { type: 'runDay' }],
  });
  if (phone && !shortPhone) {
    const ticket = page.locator('li.ticket.is-selected').filter({ has: page.getByRole('heading', { name: 'Yara', exact: true }) });
    const requestId = (await ticket.getAttribute('id'))!.replace(/^ticket-/, '');
    await expect(ticket).toContainText('A new adult class opens.');
    const take = ticket.getByRole('button', { name: 'Take it', exact: true });
    await expect(take).toBeInViewport({ ratio: 1 });
    if (info.project.use.hasTouch) await take.tap();
    else await take.click();
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('lantern.runs.v1') ?? '[]')[0].commands.at(-1)))
      .toMatchObject({ type: 'accept', requestId });
  }
});
