import { expect, test, type Locator, type Page } from '@playwright/test';
import careers from '../src/engine/fixtures/career-7.0.0.json' with { type: 'json' };
import studios from '../src/engine/fixtures/heartfelt-careful.json' with { type: 'json' };
import festival from '../src/ui/game/fixtures/heartfelt-festival.json' with { type: 'json' };
import courtyard from '../src/ui/game/fixtures/heartfelt-courtyard.json' with { type: 'json' };
import { projectQuote } from '../src/engine/projects';
import { applyCommand, replay } from '../src/engine/sim';
import type { Command, RunConfig } from '../src/engine/types';
import { PRESS_CHOICE_RULES_VERSION } from '../src/engine/versions';
import type { SavedRun } from '../src/ui/schema';
import { goPlace } from './workspace-helpers';

async function saves(page: Page): Promise<SavedRun[]> {
  return page.evaluate(() => JSON.parse(localStorage.getItem('lantern.runs.v1')!));
}

async function seed(page: Page, original: SavedRun) {
  await page.goto('/');
  await page.evaluate(run => {
    localStorage.setItem('lantern.stamps.v1', '["first-season"]');
    localStorage.setItem('lantern.guide.v1', 'seen');
    localStorage.setItem('lantern.prefs.v1', '{"studioView":"illustrated"}');
    localStorage.setItem('lantern.runs.v1', JSON.stringify([run]));
  }, original);
  await page.reload();
  await page.getByRole('button', { name: `Look back at ${original.label}`, exact: true }).click();
}

const useButton = (locator: Locator, touch?: boolean) => touch ? locator.tap() : locator.press('Enter');

function practiceSave(routeId: 'prosperous' | 'modest') {
  const practice = careers.routes.find(route => route.id === routeId)!.seasons[1]!;
  const config = practice.config as RunConfig;
  const booking = practice.commands.findIndex(command => command.type === 'acceptProject' && 'projectId' in command && command.projectId === 'clem-ten');
  const rules = PRESS_CHOICE_RULES_VERSION;
  const opening = replay(config, practice.commands.slice(0, booking + 1) as Command[], rules);
  expect(opening.errors).toEqual([]);
  let state = opening.state;
  const move = (command: Command) => {
    const step = applyCommand(state, command);
    expect(step.error).toBeUndefined();
    state = step.state;
  };
  while (!state.finished) {
    const news = state.news.find(item => item.day === state.day && item.choice === null);
    if (news) move({ type: 'choose', newsId: news.id, option: 0 });
    move({ type: 'runDay' });
    if (state.call) move({ type: 'answer', option: 'ride' });
  }
  return { booking, original: { v: 1, rules, config, commands: state.commands, id: routeId, label: `${routeId} practice`, savedAt: '2026-10-26T12:00:00Z' } satisfies SavedRun };
}

test('the press replay opens the other eligible booking and resumes the exact choice after reload', async ({ page }, info) => {
  const { original, booking } = practiceSave('prosperous');
  await seed(page, original);
  const result = page.getByRole('region', { name: 'Result of the shared press choice' });
  await useButton(result.getByRole('button', { name: /^Try Mara’s press booking on Day / }), info.project.use.hasTouch);
  const board = page.locator('.project-board');
  await expect(board.locator('#project-board-h')).toBeFocused();
  await expect(board.locator('[aria-current="true"]')).toContainText('Mara');
  const stored = await saves(page);
  const branch = stored.find(run => run.parentId === original.id)!;
  expect(stored.find(run => run.id === original.id)).toEqual(original);
  expect(branch.commands).toEqual(original.commands.slice(0, booking));
  const decision = replay(branch.config, branch.commands, branch.rules).state;
  expect(projectQuote(decision, 'mara-regular', 'weekly-rhythm')).not.toBeNull();
  expect(decision.contracts.some(contract => contract.project?.id === 'clem-ten')).toBe(false);
  await page.reload();
  await page.getByRole('button', { name: `Continue ${branch.label}`, exact: true }).click();
  await expect(board.locator('#project-board-h')).toBeFocused();
  await expect(board.locator('[aria-current="true"]')).toContainText('Mara');
  await useButton(board.getByRole('button', { name: /^The counter and menu set/ }), info.project.use.hasTouch);
  await page.getByRole('button', { name: 'Review proof & promise', exact: true }).click();
  await page.getByRole('button', { name: 'Book this proof', exact: true }).click();
  await expect(board.locator('.project-receipt')).toContainText('Booked: The counter and menu set');
});

test('the press ending offers the rewind list when the other booking was unavailable', async ({ page }, info) => {
  const { original } = practiceSave('modest');
  await seed(page, original);
  const result = page.getByRole('region', { name: 'Result of the shared press choice' });
  await expect(result).toContainText(/Deliver \d+ more ordinary .* for Mara first/);
  await expect(result.getByRole('button', { name: /^Try Mara’s press booking/ })).toHaveCount(0);
  await useButton(result.getByRole('button', { name: 'Choose an earlier morning' }), info.project.use.hasTouch);
  await expect(page.getByRole('heading', { name: 'What if?', exact: true })).toBeFocused();
  expect(await saves(page)).toEqual([original]);
});

for (const [name, tape, day, originalPrints, difference] of [
  ['festival', festival, 8, 3, 200],
  ['open studios', studios, 12, 2, 500],
] as const) test(`the ${name} replay preserves the booking moves and compares actual prints at Day ${day} close`, async ({ page }, info) => {
  const original = { v: 1, rules: tape.rules, config: tape.config as RunConfig, commands: tape.commands as Command[], id: 'original-gathering', label: 'Original gathering', savedAt: '2026-10-26T12:00:00Z' } satisfies SavedRun;
  const booking = original.commands.findIndex(command => command.type === 'acceptProject' && command.projectId === 'lantern-night');
  await seed(page, original);
  const area = page.getByRole('region', { name: 'Revisit the gathering choice' });
  await useButton(area.getByRole('button', { name: /^Try the courtyard on Day / }), info.project.use.hasTouch);
  const board = page.locator('.project-board');
  await expect(board.locator('#project-board-h')).toBeFocused();
  await expect(board.locator('[aria-current="true"]')).toContainText(name === 'festival' ? 'The lantern walk' : 'Open studios');
  const branch = (await saves(page)).find(run => run.parentId === original.id)!;
  expect(branch.commands).toEqual(original.commands.slice(0, booking));
  expect(branch.branchCommission).toEqual({ projectId: 'lantern-night', commandCount: booking });
  await useButton(board.getByRole('button', { name: /^One courtyard/ }), info.project.use.hasTouch);
  await page.getByRole('button', { name: 'Review proof & promise', exact: true }).click();
  await page.getByRole('button', { name: 'Book this proof', exact: true }).click();
  const confirm = board.getByRole('button', { name: 'Yes, book this commission anyway', exact: true });
  if (await confirm.isVisible()) await useButton(confirm, info.project.use.hasTouch);
  await expect(board.locator('.project-receipt')).toContainText('Booked: One courtyard');
  await goPlace(page, 'Work');
  await expect(page.locator('.gathering-comparison')).toHaveCount(0);

  // Keep the alternate UI booking, then replay the recorded downstream moves to the announced closing morning.
  const booked = (await saves(page)).find(run => run.id === branch.id)!;
  let state = replay(booked.config, booked.commands, booked.rules).state;
  for (const command of original.commands.slice(booking + 1)) {
    if (command.type === 'runDay' && state.day === day - 1) break;
    const step = applyCommand(state, command);
    expect(step.error).toBeUndefined();
    state = step.state;
  }
  expect(state.day).toBe(day - 1);
  await page.evaluate(({ original, branch }) => localStorage.setItem('lantern.runs.v1', JSON.stringify([branch, original])), { original, branch: { ...booked, commands: state.commands } });
  await page.reload();
  await useButton(page.getByRole('button', { name: 'Continue the season', exact: true }), info.project.use.hasTouch);
  await expect(page.getByRole('navigation', { name: 'Game places' })).toBeVisible();
  await page.getByRole('region', { name: 'Day controls' }).getByRole('button', { name: new RegExp(`^Open .*Day ${day}`) }).click();
  const skip = page.getByRole('button', { name: 'Skip to evening', exact: true });
  if (await skip.isVisible()) await skip.click();
  const call = page.getByRole('alertdialog', { name: /^A call at/ });
  if (await call.count()) await call.getByRole('button', { name: 'Leave it', exact: true }).click();
  const comparison = page.locator('.gathering-comparison');
  await expect(comparison.locator('summary')).toHaveText(`Compare the gatherings at Day ${day} close`);
  await useButton(comparison.locator('summary'), info.project.use.hasTouch);
  const results = comparison.getByRole('list', { name: 'Original and replay gatherings' });
  await expect(results).toContainText(`${originalPrints} of ${originalPrints} prints delivered`);
  await expect(results).toContainText('1 of 1 prints delivered');
  await expect(results.getByRole('list', { name: 'Original prints' }).locator('.campaign-art')).toHaveCount(originalPrints);
  await expect(results.getByRole('list', { name: 'Replay prints' }).locator('.campaign-art')).toHaveCount(1);
  await expect(comparison).toContainText(`${difference} cr in the replay at the same close`);
  expect((await saves(page)).find(run => run.id === original.id)).toEqual(original);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await comparison.screenshot({ path: info.outputPath(`gatherings-${day}.png`) });
  if (day === 12) {
    await page.getByRole('button', { name: 'See how the season went', exact: true }).click();
    await expect(comparison.locator('summary')).toBeVisible();
  } else {
    const continued = (await saves(page)).find(run => run.id === branch.id)!;
    await page.evaluate(save => localStorage.setItem('lantern.runs.v1', JSON.stringify([save])), continued);
    await page.reload();
    await page.getByRole('button', { name: `Continue ${branch.label}`, exact: true }).click();
    await goPlace(page, 'Work');
    await expect(page.locator('#workspace-heading')).toBeFocused();
    await useButton(comparison.locator('summary'), info.project.use.hasTouch);
    await expect(comparison).toContainText('The original gathering result is unavailable');
    await expect(results).toHaveCount(0);
  }
});

test('a one-host gathering explains why a trail could not be replayed', async ({ page }) => {
  const original = { v: 1, rules: courtyard.rules, config: courtyard.config as RunConfig, commands: courtyard.commands as Command[], id: 'one-host', label: 'One courtyard', savedAt: '2026-10-26T12:00:00Z' } satisfies SavedRun;
  await seed(page, original);
  const area = page.getByRole('region', { name: 'Revisit the gathering choice' });
  await expect(area).toContainText('two hosts');
  await expect(area.getByRole('button', { name: /^Try the trail/ })).toHaveCount(0);
});
