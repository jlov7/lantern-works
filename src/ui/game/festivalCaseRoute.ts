import type { SavedRun } from '../schema';
import { SPARE_CHAIR_RULES_VERSION } from '../../engine/versions';

export const FESTIVAL_CASE = 'Festival Week: Two promises';
export const festivalCustomers = ['d6-r15', 'd6-r7'] as const;
export const festivalCaseSetup: SavedRun['commands'] = [
  { type: 'choose', newsId: 'n6', option: 0 },
  ...['d6-r1', 'd6-r2', 'd6-r6', 'd6-r14'].map(requestId => ({ type: 'accept' as const, requestId })),
];
export const festivalFixtureLength = 83;

/** Lightweight title routing. Opening the case also verifies the complete fixture prefix and replay. */
export function isFestivalCaseSave(save: SavedRun): boolean {
  const { config, commands } = save;
  const start = festivalFixtureLength + festivalCaseSetup.length;
  if (save.label !== FESTIVAL_CASE || save.rules !== SPARE_CHAIR_RULES_VERSION || config.scenarioId !== 'festival-week'
    || config.seed !== '8000' || config.continuation || config.opening || commands.length < start || commands.length > start + 6
    || JSON.stringify(commands.slice(festivalFixtureLength, start)) !== JSON.stringify(festivalCaseSetup)) return false;
  const moves = commands.slice(start);
  let first = false;
  const answered = new Set<string>();
  let overtime = false;
  let days = 0;
  for (const command of moves) {
    if (command.type === 'overtime' && !overtime && !days) overtime = true;
    else if (command.type === 'runDay' && !command.calls && answered.size === 2 && days < 3) days++;
    else if ((command.type === 'accept' || command.type === 'decline') && !days && (first || command.type === 'accept')
        && festivalCustomers.some(id => id === command.requestId) && !answered.has(command.requestId)
        && Object.keys(command).length === 2) {
      answered.add(command.requestId);
      first = true;
    } else return false;
  }
  return true;
}
