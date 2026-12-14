import fixture from './fixtures/heartfelt-festival.json';
import { RULES } from '../../engine/rules';
import { replay } from '../../engine/sim';
import type { Command, CompanyState } from '../../engine/types';
import { SPARE_CHAIR_RULES_VERSION } from '../../engine/versions';
import { restore } from '../persist';
import { shareSchema, type SavedRun } from '../schema';
import { portfolioAt } from './portfolio';

import { festivalCaseSetup, festivalCustomers, festivalFixtureLength, isFestivalCaseSave } from './festivalCaseRoute';
export { FESTIVAL_CASE, festivalCustomers } from './festivalCaseRoute';

export const festivalDeadlineDay = 9;
const prefix = shareSchema.parse({
  v: 1, config: fixture.config, rules: SPARE_CHAIR_RULES_VERSION,
  commands: [...fixture.commands.slice(0, festivalFixtureLength), ...festivalCaseSetup],
});

export function festivalMorning(): CompanyState {
  const result = replay(prefix.config, prefix.commands, prefix.rules);
  if (result.errors.length || result.state.day !== 6) throw new Error('The festival booking morning could not be read.');
  return result.state;
}

/** A season played on in the full studio is still theirs, but it is no longer this rehearsal. */
export function festivalCaseSave(save: SavedRun): CompanyState | null {
  if (!isFestivalCaseSave(save) || JSON.stringify(save.commands.slice(0, prefix.commands.length)) !== JSON.stringify(prefix.commands)) return null;
  return restore(save);
}

export function festivalResult(state: CompanyState) {
  if (state.day !== festivalDeadlineDay) return null;
  const prints = portfolioAt(state);
  const jobs = festivalCustomers.map(id => {
    const contract = state.contracts.find(c => c.requestId === id);
    const job = state.jobs.find(j => j.contractId === contract?.id);
    const customer = state.requests.find(r => r.id === id)!;
    const money = state.journal.filter(e => job && e.ref === job.id);
    const paid = (kind: 'earn' | 'refund' | 'fee') => money.filter(e => e.kind === kind).reduce((sum, e) => sum + (kind === 'earn' ? e.revenue : -e.cash), 0);
    return { customer, job, piece: prints.find(p => p.jobId === job?.id), earned: paid('earn'), refund: paid('refund'), fee: paid('fee') };
  });
  const others = state.jobs.filter(job => job.status === 'missed' && job.dueAt > 6 * RULES.minutesPerDay
    && job.dueAt <= festivalDeadlineDay * RULES.minutesPerDay && !jobs.some(item => item.job?.id === job.id));
  const first = state.commands.slice(prefix.commands.length).find((c): c is Extract<Command, {type: 'accept'}> => c.type === 'accept');
  return { jobs, others, first: state.requests.find(r => r.id === first?.requestId)?.castId, cash: state.cash, overtime: state.overtimeDays.includes(6) };
}

/** Later studio decisions cannot change what happened at the end of Day 9. */
export function festivalSavedReceipt(save: SavedRun) {
  let days = 0;
  for (let i = prefix.commands.length; i < save.commands.length; i++) {
    if (save.commands[i]!.type === 'runDay' && ++days === 3) {
      const state = festivalCaseSave({ ...save, commands: save.commands.slice(0, i + 1) });
      return state ? festivalResult(state) : null;
    }
  }
  return null;
}
