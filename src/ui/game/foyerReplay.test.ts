import { expect, it } from 'vitest';
import { replay } from '../../engine/sim';
import { SPARE_CHAIR_CONFIG as config, SPARE_CHAIR_POSTER as poster, SPARE_CHAIR_VISIT as visit } from '../../engine/spareChair';
import type { Command } from '../../engine/types';
import type { SavedRun } from '../schema';
import { beforeFoyerChoice, foyerReceipt, originalFoyerReceipt } from './foyerReplay';

it('forks immediately before Bea’s reply and compares two played closings from that position', () => {
  const open: Command[] = [{ type: 'accept', requestId: poster }, { type: 'runDay' }, { type: 'overtime' }];
  const table: Command = { type: 'accept', requestId: visit };
  const close: Command = { type: 'runDay' };
  const completed = replay(config, [...open, table, close]);
  expect(completed.errors).toEqual([]);
  const parent: SavedRun = { v: 1, id: 'foyer-a', label: 'The spare chair', rules: completed.state.rulesVersion, config, savedAt: '2026-12-09T18:00:00Z', commands: completed.state.commands };
  expect(beforeFoyerChoice(completed.state)?.commands).toEqual(open);
  const branch = replay(config, [...open, { type: 'decline', requestId: visit }, close]);
  expect(branch.errors).toEqual([]);
  expect(foyerReceipt(branch.state)).toMatchObject({ edition: null, hung: 0, earned: 0 });
  expect(originalFoyerReceipt(branch.state, parent)).toMatchObject({ edition: 'table', hung: 1, earned: 500 });
  expect(originalFoyerReceipt(branch.state, { ...parent, commands: [...open, table] })).toBeNull();
  expect(originalFoyerReceipt(branch.state, { ...parent, commands: [open[0]!, open[1]!, table, close] })).toBeNull();
  expect(originalFoyerReceipt(branch.state, undefined)).toBeNull();
});
