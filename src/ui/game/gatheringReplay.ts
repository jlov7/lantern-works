import { nightCalendar, nightResult } from '../../engine/projects';
import { RULES } from '../../engine/rules';
import type { CompanyState } from '../../engine/types';
import type { SavedRun } from '../schema';
import { workFor } from './portfolio';

export function sameGatheringDecision(original: SavedRun, state: CompanyState, count: number): boolean {
  const booking = original.commands[count];
  return booking?.type === 'acceptProject' && booking.projectId === 'lantern-night'
    && original.rules === state.rulesVersion && JSON.stringify(original.config) === JSON.stringify(state.config)
    && JSON.stringify(original.commands.slice(0, count)) === JSON.stringify(state.commands.slice(0, count));
}

export function gatheringAtClose(state: CompanyState) {
  const calendar = nightCalendar(state);
  if (state.day <= calendar.day) return null;
  const cutoff = (calendar.day + 1) * RULES.minutesPerDay;
  const { project, contributors } = nightResult(state, cutoff);
  if (!project) return null;
  const pieces = workFor(state, project.jobs.map(job => job.id), cutoff);
  const cash = state.journal.filter(entry => entry.day <= calendar.day).reduce((total, entry) => total + entry.cash, state.config.continuation ? 0 : RULES.initialCash);
  return { calendar, project, pieces, cash, hosts: contributors.filter(item => item.earned && item.host).map(item => item.contract.castId) };
}
