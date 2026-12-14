import { expect, test, type Page } from '@playwright/test';
import { PRESETS } from '../src/engine/rules';
import { reactionTo, windowRequests } from '../src/engine/selectors';
import { applyCommand, createRun, replay, reservationBlocked } from '../src/engine/sim';
import { SPARE_CHAIR_CONFIG, SPARE_CHAIR_POSTER, SPARE_CHAIR_VISIT } from '../src/engine/spareChair';
import type { Command } from '../src/engine/types';
import { SPARE_CHAIR_RULES_VERSION } from '../src/engine/versions';
import type { SavedRun } from '../src/ui/schema';
import { decodeShare, encodeShare } from '../src/ui/persist';
import { goPlace, selectCustomer } from './workspace-helpers';

const originalId = 'spare-chair-continuation';
const close = { type: 'runDay' } as const;
const reserve = { type: 'reserve', requestId: 'd2-r3', startsInDays: 1 } as const;

function pairedSeasons() {
  const seed = createRun(SPARE_CHAIR_CONFIG, SPARE_CHAIR_RULES_VERSION);
  function play(state: typeof seed, command: Command) {
    const result = applyCommand(state, command);
    expect(result.error).toBeUndefined();
    return result.state;
  }

  const matinee = play(play(seed, { type: 'accept', requestId: SPARE_CHAIR_POSTER }), close);
  let pair = (['accept', 'decline'] as const).map(type => play(play(matinee, { type, requestId: SPARE_CHAIR_VISIT }), close));
  const both = (command: Command) => { pair = pair.map(state => play(state, command)); };
  // Close both seasons solvent with the same neighbouring orders and news. Only Bea’s foyer reply differs.
  for (let day = 2; !pair[0]!.finished; day++) {
    const news = pair[0]!.news.find(card => card.day === day && card.choice === null);
    if (news) both({ type: 'choose', newsId: news.id, option: 0 });
    const common = windowRequests(pair[0]!).filter(request => windowRequests(pair[1]!).some(other => other.id === request.id && other.castId === request.castId));
    for (const request of common.filter(request => request.castId === 'bea' || request.castId === 'mina')) both({ type: 'decline', requestId: request.id });
    const buyers = common.filter(request => request.castId !== 'bea' && request.castId !== 'mina'
      && pair.every(state => reactionTo(state, state.requests.find(other => other.id === request.id)!).kind === 'buy'));
    for (const request of buyers.slice(0, 2)) both({ type: 'accept', requestId: request.id });
    both(close);
  }
  expect(pair.map(state => state.cash)).toEqual([4280, 3780]);
  expect(pair[0]!.commands.slice(3)).toEqual(pair[1]!.commands.slice(3));
  return pair;
}

test('a finished cinema season keeps the room and can reopen the exact visit after a copy', async ({ page }) => {
  const state = pairedSeasons()[0]!;
  const share = await encodeShare(state.config, state.commands, 'The spare chair', state.rulesVersion);
  await page.goto(`/#s=${share}`);
  await page.getByText('Visit Mina’s cinema foyer', { exact: true }).click();
  await expect(page.locator('[data-mount="table"]')).toHaveAttribute('data-job', 'c2-l1');
  await expect(page.getByRole('button', { name: 'Try another booking with Bea' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Keep a copy', exact: true }).click();
  const original = await page.evaluate(() => JSON.parse(localStorage.getItem('lantern.runs.v1')!)[0] as SavedRun);
  await page.getByText('Keep a postcard or share this season', { exact: true }).click();
  // Exercise the selectable link fallback without touching the host clipboard.
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new DOMException('Blocked', 'NotAllowedError'); } } }));
  await page.getByRole('button', { name: 'Copy challenge link', exact: true }).click();
  const fallback = await page.getByText(/^Copying is blocked here/).innerText();
  const challenge = await decodeShare(fallback.split('#start=')[1]!);
  expect(challenge).toMatchObject({ ok: true, payload: { config: state.config, commands: [], name: 'The spare chair' } });
  await page.getByRole('button', { name: 'Try another booking with Bea' }).click();
  await expect(page.getByRole('heading', { name: 'Bea brings her mending' })).toBeFocused();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('lantern.runs.v1')!) as SavedRun[]);
  expect(stored.find(save => save.id === original.id)).toEqual(original);
  expect(stored.find(save => save.parentId === original.id)?.commands).toEqual(state.commands.slice(0, 2));
});

async function nextSave(page: Page) {
  const runs = await page.evaluate(() => JSON.parse(localStorage.getItem('lantern.runs.v1')!) as SavedRun[]);
  return runs.find(run => run.id !== originalId)!;
}

async function closeDay(page: Page, day: number) {
  const news = page.locator('#pending-news .news-option').first();
  if (await news.isVisible()) await news.click();
  await page.getByRole('button', { name: new RegExp(`^Open (?:the shop for )?Day ${day}\\b`) }).click();
  await expect(page.getByRole('heading', { name: `Day ${day}, evening`, exact: true })).toBeVisible();
  await page.getByRole('button', { name: "Review tomorrow's window", exact: true }).click();
}

for (const delivered of [true, false]) {
  test(`Bea’s foyer order ${delivered ? 'opens a later studio slot next season' : 'can be passed without earning a later slot'}`, async ({ page }, info) => {
    if (info.project.name === 'phone') await page.setViewportSize({ width: 382, height: 580 });
    const state = pairedSeasons()[delivered ? 0 : 1]!;
    const original: SavedRun = { v: 1, id: originalId, label: 'The spare chair', savedAt: '2026-12-09T12:00:00Z', rules: state.rulesVersion, config: state.config, commands: state.commands };
    await page.goto('/');
    await page.evaluate(run => {
      localStorage.setItem('lantern.runs.v1', JSON.stringify([run]));
      localStorage.setItem('lantern.stamps.v1', JSON.stringify(['first-season']));
      localStorage.setItem('lantern.guide.v1', 'seen');
    }, original);
    await page.reload();
    await page.getByRole('button', { name: 'Look back at The spare chair', exact: true }).click();
    await page.getByRole('button', { name: 'Continue this studio', exact: true }).press('Enter');
    const dialog = page.getByRole('dialog', { name: 'A new season for your studio' });
    const handoff = dialog.getByRole('region', { name: 'Bea and the foyer order' });
    await expect(handoff).toContainText(delivered ? 'Bea starts next season as a regular.' : 'You passed on Bea’s foyer order.');
    await expect(handoff).toContainText(delivered ? 'you can offer her a later studio slot.' : 'Future studio slots are reserved for active regulars.');
    await dialog.getByRole('button', { name: 'Open season 2', exact: true }).press('Enter');

    await expect.poll(async () => (await nextSave(page))?.config.seed).toBe('spare-chair-next');
    const next = await nextSave(page);
    expect(next.config.seed).toBe('spare-chair-next');
    expect(next.config.opening).toBeUndefined();
    expect(next.config.continuation?.relationships.find(relationship => relationship.castId === 'bea')).toMatchObject({ regular: delivered, lost: false });
    expect(next.config.continuation?.pieces.every(piece => piece.castId !== 'bea')).toBe(true);
    expect(next.commands).toEqual([]);

    await goPlace(page, 'Studio');
    await page.getByRole('button', { name: 'Redesign Bespoke Launch', exact: true }).click();
    const workshop = page.getByRole('dialog', { name: 'Offer workshop' });
    await workshop.getByRole('button', { name: 'Launchlet', exact: true }).click();
    await workshop.getByRole('spinbutton', { name: /Price for the whole offer/ }).fill('300');
    await workshop.getByRole('button', { name: 'Put on the window', exact: true }).click();
    const posted = (await nextSave(page)).commands;
    expect(posted).toEqual([{ type: 'setMenu', offers: [{ ...PRESETS.launchlet, price: 300 }] }]);
    await goPlace(page, 'Window');
    await closeDay(page, 1);
    await closeDay(page, 2);

    const ticket = await selectCustomer(page, reserve.requestId);
    await expect(ticket.getByRole('heading', { name: 'Bea', exact: true })).toBeFocused();
    await expect(ticket.getByRole('button', { name: /^Take it(?: anyway)?$/ })).toBeEnabled();
    const before = (await nextSave(page)).commands;
    const morning = replay(next.config, before, next.rules).state;
    expect(reactionTo(morning, morning.requests.find(request => request.id === reserve.requestId)!).kind).toBe('buy');
    expect(reservationBlocked(morning, reserve.requestId, 1)).toBe(delivered ? null : 'Future studio slots are for regulars whose work you have delivered.');
    const slot = ticket.locator('.studio-slot');
    if (delivered) {
      await expect(ticket).toContainText('returning regular');
      await expect(slot).toHaveClass(/studio-slot-by-reply/);
      await expect(slot.locator('summary')).toBeInViewport({ ratio: .6 });
      await slot.locator('summary').press('Enter');
      await expect(slot).toHaveAttribute('open', '');
      await expect(slot).toContainText('300 cr paid now if you reserve.');
      await expect(slot).toContainText('starts Day 4, due Day 4');
      await slot.getByRole('radio', { name: /in two days/ }).check();
      await expect(slot).toContainText('That date is longer than this customer can wait.');
      await expect(slot.getByRole('button', { name: /^Reserve/ })).toHaveCount(0);
      await slot.getByRole('radio', { name: /tomorrow/ }).check();
      expect((await nextSave(page)).commands).toEqual(before);
      await slot.getByRole('button', { name: 'Reserve studio capacity for Day 4', exact: true }).press('Enter');
      const receipt = page.getByRole('region', { name: 'Customer reply' });
      await expect(receipt).toBeFocused();
      await expect(receipt).toContainText('300 cr paid up front');
      await expect(receipt).toContainText('Studio capacity reserved from Day 4');
      expect((await nextSave(page)).commands).toEqual([...before, reserve]);

      await closeDay(page, 3);
      await closeDay(page, 4);
      const stored = await nextSave(page);
      const replayed = replay(stored.config, stored.commands, stored.rules);
      expect(replayed.errors).toEqual([]);
      expect(replayed.state.jobs.find(job => job.castId === 'bea')).toMatchObject({ status: 'delivered', releaseDay: 3, deliveredAt: 1769 });
    } else {
      await expect(slot).toHaveCount(0);
      expect((await nextSave(page)).commands).toEqual(before);
      expect(applyCommand(morning, reserve).error).toMatch(/for regulars/);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
