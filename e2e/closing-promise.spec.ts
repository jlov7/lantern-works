import { expect, test, type Page } from '@playwright/test';
import { CLOSING_PROMISE } from '../src/engine/fixtures/closingPromise';
import { PRESETS, RULES } from '../src/engine/rules';
import { fits, forecast } from '../src/engine/selectors';
import { replay } from '../src/engine/sim';
import type { SavedRun } from '../src/ui/schema';
import type { Command } from '../src/engine/types';
import { goPlace, selectCustomer } from './workspace-helpers';

const oscarConfig = { scenarioId: 'main-street', seed: 'first-season' };
const oscarMorning: Command[] = [
  { type: 'setMenu', offers: [PRESETS.bespoke, PRESETS.launchlet] },
  { type: 'accept', requestId: 'd0-r0' }, { type: 'accept', requestId: 'd0-r2' }, { type: 'accept', requestId: 'd0-r3' }, { type: 'runDay' },
  { type: 'accept', requestId: 'd1-r3' }, { type: 'runDay' }, { type: 'choose', newsId: 'n2', option: 0 },
  { type: 'accept', requestId: 'd2-r0' }, { type: 'accept', requestId: 'd2-r1' }, { type: 'accept', requestId: 'd2-r4' }, { type: 'accept', requestId: 'd2-r5' }, { type: 'runDay' },
  { type: 'choose', newsId: 'n3', option: 0 },
];
const oscarMiss: SavedRun = {
  v: 1, rules: RULES.version, id: 'oscar-original', label: 'Oscar’s original', savedAt: '2026-12-09T12:00:00Z', config: oscarConfig,
  commands: [...oscarMorning, { type: 'accept', requestId: 'd3-r2' }, { type: 'runDay', calls: true }, { type: 'choose', newsId: 'n4', option: 0 }, { type: 'decline', requestId: 'd4-r2' }, { type: 'runDay', calls: true }],
};

async function openSaved(page: Page, commands: Command[]) {
  await page.goto('/');
  await page.evaluate(({ commands, config, rules }) => {
    localStorage.setItem('lantern.stamps.v1', JSON.stringify(['first-season']));
    localStorage.setItem('lantern.runs.v1', JSON.stringify([{ v: 1, rules, id: 'closing-promise', label: 'Closing promise', savedAt: new Date().toISOString(), config, commands }]));
  }, { commands, config: CLOSING_PROMISE.config, rules: CLOSING_PROMISE.rules });
  await page.reload();
  await page.getByRole('button', { name: 'Continue Closing promise', exact: true }).click();
  await goPlace(page, 'Window');
  const folded = page.locator('.late-fold');
  if (await folded.count()) {
    if (await folded.getAttribute('open') === null) await folded.locator('summary').click();
    await expect(folded).toHaveAttribute('open', '');
  }
}

test('a named existing closing refund is warned and needs confirmation before acceptance', async ({ page }) => {
  const { state, errors } = replay(CLOSING_PROMISE.config, CLOSING_PROMISE.commands, CLOSING_PROMISE.rules);
  expect(errors).toEqual([]);
  expect(fits(forecast(state, 'd11-r1'))).toBe(false);
  await openSaved(page, CLOSING_PROMISE.commands);
  const eli = await selectCustomer(page, 'd11-r1');
  await expect(eli.locator('.fit')).toHaveText('Would cause a closing refund.');
  await expect(eli).toContainText('Taking this would leave Idris\'s launch unfinished at closing. That work would be refunded.');
  await expect(eli).not.toContainText('make Idris late');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: test.info().outputPath('closing-refund-warning.png'), fullPage: true });
  await eli.getByRole('button', { name: 'Take it anyway', exact: true }).click();
  await expect(eli.getByRole('button', { name: 'Yes, take it anyway', exact: true })).toBeVisible();
  const commandsBefore = await page.evaluate(() => JSON.parse(localStorage.getItem('lantern.runs.v1')!)[0].commands);
  expect(commandsBefore).toEqual(CLOSING_PROMISE.commands);
  await eli.getByRole('button', { name: 'Yes, take it anyway', exact: true }).click();
  await expect(page.locator('.reply-receipt')).toContainText('Sold: Launchlet, 340 cr paid up front.');
});

test('a pre-existing closing refund is named without blaming the next buyer', async ({ page }, info) => {
  if (info.project.name === 'phone') await page.setViewportSize({ width: 594, height: 368 });
  await openSaved(page, [...CLOSING_PROMISE.commands, CLOSING_PROMISE.candidate]);
  const tilly = await selectCustomer(page, 'd11-r2');
  await expect(tilly).toContainText('Already unfinished at closing without this order: Idris\'s launch. That work would be refunded.');
  await expect(tilly.locator('.fit')).toHaveText('Already faces a closing refund.');
  await expect(tilly).toContainText('No additional refunds if no redos or changes.');
  await expect(tilly).toContainText('Already unfinished at closing without this order: Idris\'s launch. That work would be refunded.');
  await expect(tilly).not.toContainText('Taking this would leave');
  await expect(tilly).not.toContainText('Work:');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const board = page.locator('.morning-overview .rescue-proof');
  expect(await board.evaluate(node => Boolean(node.compareDocumentPosition(document.querySelector('.focused-decision')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await board.locator('summary').press('Enter');
  await expect(board).toContainText('Unfinished at closing');
  await expect(board).toContainText('Idris');
  await expect(board.getByRole('button', { name: 'Overtime', exact: true })).toHaveCount(0);
  await board.getByRole('button', { name: 'A temp', exact: true }).press('Space');
  await expect(board).toContainText('This move brings none of these promises back on time.');
  await expect(board.getByRole('button', { name: 'Book a temp' })).toHaveCount(0);
  await board.getByRole('button', { name: 'Push today', exact: true }).press('Space');
  await expect(board).toContainText('Fits in this plan');
  await expect(board).toContainText('No charge today');
});

test('a named promise can be previewed under different plans before a single capacity booking', async ({ page }, info) => {
  if (info.project.name === 'phone') await page.setViewportSize({ width: 382, height: 580 });
  await page.goto('/');
  await page.evaluate(save => {
    localStorage.setItem('lantern.stamps.v1', JSON.stringify(['first-season']));
    localStorage.setItem('lantern.runs.v1', JSON.stringify([save]));
  }, { v: 1, rules: RULES.version, id: 'promise-rescue', label: 'Promise at risk', savedAt: new Date().toISOString(), config: oscarConfig, commands: oscarMorning });
  await page.reload();
  await page.getByRole('button', { name: 'Continue Promise at risk', exact: true }).click();
  await goPlace(page, 'Window');
  const ticket = await selectCustomer(page, 'd3-r2');
  const board = ticket.locator('.rescue-proof');
  const readCommands = () => page.evaluate(() => JSON.parse(localStorage.getItem('lantern.runs.v1')!)[0].commands);
  await board.locator('summary').press('Enter');
  await expect(board).toContainText('Due date at risk');
  await expect(board).toContainText('Oscar');
  await board.getByRole('button', { name: 'A temp', exact: true }).press('Space');
  await expect(board).toContainText('Fits in this plan');
  await expect(board).toContainText('350 cr now');
  await board.getByRole('button', { name: 'Overtime', exact: true }).press('Space');
  await expect(board).toContainText('240 cr at opening');
  await expect(board).toContainText('Forecast assumes no further redos');
  expect(await readCommands()).toEqual(oscarMorning);
  expect(await board.evaluate(el => el.scrollWidth === el.clientWidth)).toBe(true);
  await board.screenshot({ path: info.outputPath('promise-recovery-proof.png') });
  await board.getByRole('button', { name: 'Book overtime', exact: true }).press('Enter');
  await expect.poll(readCommands).toEqual([...oscarMorning, { type: 'overtime' }]);
  await expect(ticket.locator('[data-customer-heading]')).toBeFocused();
  await expect(board).toHaveCount(0);
});

for (const overtime of [true, false]) {
  test(`the closing window shows Oscar's ${overtime ? 'delivery' : 'miss'} on the same deadline`, async ({ page }, info) => {
    const tape: Command[] = [...oscarMorning];
    if (overtime) tape.push({ type: 'overtime' });
    tape.push({ type: 'accept', requestId: 'd3-r2' }, { type: 'runDay', calls: true });
    if (info.project.name === 'phone') await page.setViewportSize({ width: 382, height: 580 });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    await page.evaluate(save => {
      localStorage.setItem('lantern.stamps.v1', JSON.stringify(['first-season']));
      localStorage.setItem('lantern.runs.v1', JSON.stringify([save]));
    }, { v: 1, rules: RULES.version, id: 'oscar-deadline', label: 'Oscar deadline', savedAt: new Date().toISOString(), config: oscarConfig, commands: tape });
    await page.reload();
    const resume = page.getByRole('button', { name: 'Continue Oscar deadline', exact: true });
    await resume.click();
    const tomorrow = page.getByRole('button', { name: "Review tomorrow's window", exact: true });
    if (await tomorrow.isVisible()) await tomorrow.click();
    await goPlace(page, 'Window');
    await page.getByRole('button', { name: 'Not your problem', exact: true }).click();
    const open = page.getByRole('button', { name: /^Open the shop for Day 5\b/ });
    if (info.project.use.hasTouch) await open.tap();
    else await open.click();
    await expect(page.getByRole('heading', { name: 'Day 5, evening' })).toBeVisible();
    const window = page.getByRole('list', { name: 'At the closing window' });
    const oscar = window.locator('[data-dispatch-job="c8-l1"]');
    await expect(oscar).toContainText('Behind the brewery doors');
    await expect(oscar).toContainText('Oscar');
    await expect(oscar).toHaveAttribute('data-outcome', overtime ? 'delivered' : 'missed');
    await expect(oscar.locator('.campaign-art')).toHaveCount(overtime ? 1 : 0);
    if (overtime) await expect(oscar).toContainText('Out at 2:47pm · Due Day 5');
    else {
      await expect(oscar).toContainText('Missed deadline');
      await expect(oscar).toContainText('900 cr refunded · 180 cr fee');
      await expect(window.locator('[data-outcome="delivered"]')).toContainText('Paper with a current');
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
    const readTape = () => page.evaluate(() => JSON.parse(localStorage.getItem('lantern.runs.v1')!)[0].commands as Command[]);
    const commands = [...tape, { type: 'choose', newsId: 'n4', option: 0 }, { type: 'decline', requestId: 'd4-r2' }, { type: 'runDay', calls: true }] satisfies Command[];
    expect(await readTape()).toEqual(commands);
    const native = replay(oscarConfig, commands);
    expect(native.errors).toEqual([]);
    expect(native.state.jobs.find(job => job.id === 'c8-l1')?.status).toBe(overtime ? 'delivered' : 'missed');
    await page.evaluate(() => document.fonts.ready);
    await window.screenshot({ path: info.outputPath('closing-window.png') });
    await page.locator('.evening-opening').screenshot({ path: info.outputPath('evening.png') });
    await page.reload();
    await resume.click();
    await expect(oscar).toHaveAttribute('data-outcome', overtime ? 'delivered' : 'missed');
    expect(await readTape()).toEqual(commands);
    expect(errors).toEqual([]);
  });
}

test('replay a missed promise from closing and compare two real evenings without replacing either save', async ({ page, context }, info) => {
  const original = oscarMiss;
  if (info.project.name === 'phone') await page.setViewportSize({ width: 382, height: 580 });
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  const loadSaves = () => page.evaluate(() => JSON.parse(localStorage.getItem('lantern.runs.v1')!) as SavedRun[]);
  const begin = (label: string) => page.getByRole('button', { name: `Continue ${label}`, exact: true }).click();
  await page.goto('/');
  await page.evaluate(save => {
    localStorage.setItem('lantern.stamps.v1', JSON.stringify(['first-season']));
    localStorage.setItem('lantern.runs.v1', JSON.stringify([save]));
    localStorage.setItem('lantern.evening.v1', JSON.stringify({ runId: save.id, day: 4 }));
  }, original);
  await page.reload();
  await begin(original.label);
  await expect(page.getByRole('heading', { name: 'Day 5, evening' })).toBeVisible();
  const again = page.getByRole('button', { name: 'Try Day 4 in a new save', exact: true });
  await expect(page.getByText('Taking Pip’s order on Day 4 put Oscar’s print at risk in the work plan.')).toBeVisible();
  await page.evaluate(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === 'lantern.runs.v1') {
        Storage.prototype.setItem = set;
        throw new DOMException('Storage quota reached', 'QuotaExceededError');
      }
      set.call(this, key, value);
    };
  });
  await again.press('Enter');
  await expect(page.getByText('This browser could not save the replay. Your original season is still here.')).toBeVisible();
  expect(await loadSaves()).toEqual([original]);
  const originalTab = await context.newPage();
  originalTab.on('pageerror', error => pageErrors.push(error.message));
  await originalTab.goto('/');
  await originalTab.getByRole('button', { name: `Continue ${original.label}`, exact: true }).click();
  await expect(originalTab.getByRole('heading', { name: 'Day 5, evening' })).toBeVisible();
  await page.bringToFront();
  if (info.project.use.hasTouch) await again.tap();
  else await again.press('Enter');
  await expect(page.getByText('Try another plan for Pip’s order. See what happens to Oscar’s print by Day 5.')).toBeVisible();
  const branches = await loadSaves();
  const branch = branches.find(save => save.parentId === original.id)!;
  expect(branch.id).not.toBe(original.id);
  expect(branch.branchDay).toBe(3);
  expect(branch.commands).toEqual(oscarMorning.slice(0, -1));
  expect(branches.find(save => save.id === original.id)).toEqual(original);

  await page.locator('#pending-news .news-option').first().click();
  const pip = await selectCustomer(page, 'd3-r2');
  const rescue = pip.locator('.rescue-proof');
  await rescue.locator('summary').click();
  await rescue.getByRole('button', { name: 'Overtime', exact: true }).click();
  await expect(rescue.locator('.rescue-proof__price')).toContainText('240 cr at opening. Tomorrow’s work is 10% slower');
  await rescue.getByRole('button', { name: 'Book overtime', exact: true }).click();
  await pip.getByRole('button', { name: 'Take it', exact: true }).click();
  await expect(page.locator('.reply-receipt')).toContainText('340 cr paid up front');
  const booksButton = page.getByRole('button', { name: /Open the books/ });
  await booksButton.click();
  const books = page.getByRole('dialog', { name: 'The books', exact: true });
  await expect(books.locator('.books-totals > div').filter({ hasText: 'Owed in launches' }).locator('strong')).toHaveText('3,040 cr');
  await expect(books.locator('.books-totals > div').filter({ hasText: 'Earned' }).locator('strong')).toHaveText('3,380 cr');
  await books.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: /^Open the shop for Day 4\b/ }).click();
  await expect(page.getByRole('heading', { name: 'Day 4, evening' })).toBeVisible();
  await expect(page.getByText('Customers have paid 900 cr for work you still owe.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: "Review tomorrow's window" }).click();
  await page.getByRole('button', { name: 'Not your problem', exact: true }).click();
  await page.getByRole('button', { name: /^Open the shop for Day 5\b/ }).click();
  await expect(page.getByRole('heading', { name: 'Day 5, evening' })).toBeVisible();
  const compare = page.getByText('Compare Day 5 with your original', { exact: true });
  await compare.press('Enter');
  const results = page.getByRole('list', { name: 'Original and replay' });
  await expect(results.locator('[data-outcome="missed"]')).toContainText('900 cr refunded · 180 cr fee');
  await expect(results.locator('[data-outcome="missed"]')).toContainText('Oscar remembers the missed promise.');
  await expect(results.locator('[data-outcome="delivered"]')).toContainText('Day 5 · 2:47pm');
  await expect(results.locator('[data-outcome="delivered"]')).toContainText('Oscar remembers the promise you kept.');
  await expect(results.locator('.closing-window-title')).toHaveText(['Behind the brewery doors', 'Behind the brewery doors']);
  await expect(results.locator('svg.campaign-art')).toHaveCount(1);
  await expect(page.locator('.promise-comparison-cash')).toHaveText('+840 cr in the replay at the same close.');
  expect(await results.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.evaluate(() => document.fonts.ready);
  await results.screenshot({ path: info.outputPath('same-deadline.png') });
  const played = (await loadSaves()).find(save => save.id === branch.id)!;
  expect(replay(played.config, played.commands, played.rules).errors).toEqual([]);
  expect((await loadSaves()).find(save => save.id === original.id)).toEqual(original);

  await page.reload();
  await begin(original.label);
  await expect(page.getByRole('heading', { name: 'Day 5, evening' })).toBeVisible();
  await expect(again).toBeVisible();

  await originalTab.bringToFront();
  await originalTab.getByRole('button', { name: "Review tomorrow's window" }).click();
  await expect(originalTab.getByRole('heading', { name: 'At the window', exact: true })).toBeVisible();
  const news = originalTab.locator('#pending-news .news-option').first();
  if (await news.isVisible()) await news.click();
  await originalTab.getByRole('button', { name: /^Open the shop for Day 6\b/ }).click();
  await expect(originalTab.getByRole('heading', { name: 'Day 6, evening' })).toBeVisible();
  const advanced = (await loadSaves()).find(save => save.id === original.id)!;
  expect(advanced.commands.slice(0, original.commands.length)).toEqual(original.commands);
  const rebuilt = replay(advanced.config, advanced.commands, advanced.rules);
  expect(rebuilt.errors).toEqual([]);
  expect(rebuilt.state.day).toBe(6);
  expect((await loadSaves()).find(save => save.id === branch.id)).toEqual(played);
  await page.bringToFront();
  await page.reload();
  await begin(branch.label);
  await compare.click();
  await expect(results.locator('[data-outcome="missed"]')).toContainText('Cash at close 3,740 cr');
  await expect(page.locator('.promise-comparison-cash')).toHaveText('+840 cr in the replay at the same close.');
  expect((await loadSaves()).find(save => save.id === branch.id)).toEqual(played);
  expect((await loadSaves()).find(save => save.id === original.id)).toEqual(advanced);
  await page.getByRole('button', { name: "Review tomorrow's window" }).click();
  await goPlace(page, 'Work');
  await expect(compare).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('a completed season still offers the missed-promise replay when its analysis worker fails', async ({ page }) => {
  const commands: Command[] = [...oscarMiss.commands, ...Array.from({ length: RULES.days - 5 }, () => ({ type: 'runDay' } as const))];
  expect(replay(oscarConfig, commands).state.finished).toBe(true);
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (message: { kind?: string }, options?: StructuredSerializeOptions | Transferable[]) {
      if (message?.kind === 'promise') {
        queueMicrotask(() => this.dispatchEvent(new ErrorEvent('error', { message: 'Test replay worker failure' })));
        return;
      }
      post.call(this, message, Array.isArray(options) ? { transfer: options } : options);
    };
  });
  await page.goto('/');
  await page.evaluate(save => localStorage.setItem('lantern.runs.v1', JSON.stringify([save])), { ...oscarMiss, commands });
  await page.reload();
  await page.getByRole('button', { name: `Look back at ${oscarMiss.label}`, exact: true }).click();
  await page.getByRole('button', { name: 'Try Day 4 in a new save', exact: true }).click();
  await expect(page.getByText('Try another plan for Pip’s order. See what happens to Oscar’s print by Day 5.')).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('lantern.runs.v1')!) as SavedRun[]);
  expect(saved.find(run => run.id === oscarMiss.id)?.commands).toEqual(commands);
  expect(saved.find(run => run.parentId === oscarMiss.id)?.commands).toEqual(oscarMorning.slice(0, -1));
});

for (const acceptRepair of [true, false]) {
  test(`Oscar’s return ${acceptRepair ? 'delivers a new print' : 'can be declined without repairing the relationship'}`, async ({ page }, info) => {
    if (info.project.name === 'phone') await page.setViewportSize({ width: 382, height: 580 });
    const resume = page.getByRole('button', { name: `Continue ${oscarMiss.label}`, exact: true });
    const tomorrow = page.getByRole('button', { name: "Review tomorrow's window", exact: true });
    const closing = page.getByRole('list', { name: 'At the closing window' });
    const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    const workDay = async (day: number) => {
      const news = page.locator('#pending-news .news-option').first();
      if (await news.isVisible()) await news.press('Enter');
      const open = page.getByRole('button', { name: new RegExp(`^Open (?:the shop for )?Day ${day}(?:\\b)`) });
      await open.click();
      await expect(page.getByRole('heading', { name: `Day ${day}, evening` })).toBeVisible();
    };

    await page.goto('/');
    await page.evaluate(save => {
      localStorage.setItem('lantern.stamps.v1', JSON.stringify(['first-season']));
      localStorage.setItem('lantern.runs.v1', JSON.stringify([save]));
      localStorage.setItem('lantern.evening.v1', JSON.stringify({ runId: save.id, day: 4 }));
    }, oscarMiss);
    await page.reload();
    await resume.click();
    const missed = closing.locator('[data-dispatch-job="c8-l1"]');
    await expect(missed).toContainText('Oscar is due back on Day 7');
    await expect(missed.locator('.campaign-art')).toHaveCount(0);
    await tomorrow.press('Enter');
    await expect(page.locator('#window-h')).toBeFocused();
    await workDay(6);
    await tomorrow.press('Enter');

    await page.getByRole('button', { name: 'See Oscar’s request', exact: true }).press('Enter');
    const ticket = page.locator('#ticket-d6-r9');
    await expect(ticket.locator('[data-customer-heading]')).toBeFocused();
    await expect(ticket).toContainText('Missed Day 5 · Behind the brewery doors');
    await expect(ticket).toContainText('900 cr refunded · 180 cr fee');
    await expect(ticket).toContainText('The taps are open · Free launch');
    const preview = ticket.locator('.brief-preview');
    await preview.locator('summary').press('Enter');
    await expect(preview).toHaveAttribute('open', '');
    await expect(preview.locator('.brief-artwork .campaign-art')).toBeVisible();
    expect(await noOverflow()).toBe(true);
    if (acceptRepair) {
      await ticket.locator('.repair-visit').screenshot({ path: info.outputPath('oscar-return.png') });
      await ticket.getByRole('button', { name: 'Ada makes it', exact: true }).press('Space');
      await ticket.getByRole('button', { name: 'Take with Ada', exact: true }).press('Enter');
    } else await ticket.getByRole('button', { name: 'Decline this request', exact: true }).press('Enter');
    const receipt = page.getByRole('region', { name: 'Customer reply' });
    await expect(receipt).toBeFocused();
    await expect(receipt).toContainText(acceptRepair ? 'You promised a free print.' : 'You declined the repair.');
    await expect(receipt).toContainText(acceptRepair ? 'The relationship can reopen once the print goes out.' : 'Oscar remains off your customer list.');
    await workDay(7);
    await expect(closing.locator('[data-outcome="repaired"]')).toHaveCount(0);
    await tomorrow.press('Enter');
    await expect(page.locator('#window-h')).toBeFocused();
    await workDay(8);

    const repair = closing.locator('[data-outcome="repaired"]');
    if (acceptRepair) {
      await expect(repair).toContainText('The taps are open');
      await expect(repair).toContainText('Out at 10:45am · Free launch');
      await expect(repair).toContainText('Missed Day 5 · Behind the brewery doors');
      await expect(repair).toContainText('900 cr refunded · 180 cr fee');
      await expect(repair).toContainText('You’ve made things right with Oscar.');
      await expect(repair.locator('.campaign-art')).toHaveCount(1);
      await expect(repair.locator('.campaign-art text tspan').first()).toHaveText('The taps are');
      await expect(page.locator('[data-delivered-print="c10-l1"]')).toHaveCount(0);
      expect(await noOverflow()).toBe(true);
      await repair.screenshot({ path: info.outputPath('oscar-repair-delivered.png') });
      await page.reload();
      await resume.click();
      await expect(repair).toBeVisible();
    } else {
      await expect(repair).toHaveCount(0);
      await expect(page.getByText('You’ve made things right with Oscar.')).toHaveCount(0);
    }

    const tape = await page.evaluate(() => (JSON.parse(localStorage.getItem('lantern.runs.v1')!) as SavedRun[])[0]!.commands);
    const { state, errors } = replay(oscarConfig, tape);
    expect(errors).toEqual([]);
    expect(state.jobs.find(job => job.id === 'c8-l1')?.status).toBe('missed');
    expect(state.lostCast.includes('oscar')).toBe(!acceptRepair);
    const accepted = state.requests.find(request => request.id === 'd6-r9');
    expect(accepted?.status).toBe(acceptRepair ? 'accepted' : 'declined');
    const contract = state.contracts.find(contract => contract.id === accepted?.contractId);
    if (acceptRepair) {
      expect(contract?.price).toBe(0);
      expect(state.jobs.find(job => job.contractId === contract?.id)?.deliveredAt).toBe(3465);
      expect(state.journal.filter(entry => entry.ref === contract?.jobIds[0] && entry.kind === 'earn').map(entry => entry.revenue)).toEqual([0]);
    } else expect(contract).toBeUndefined();
    expect(state.journal.filter(entry => entry.ref === 'c8-l1' && (entry.kind === 'refund' || entry.kind === 'fee')).map(entry => entry.cash)).toEqual([-900, -180]);
  });
}
