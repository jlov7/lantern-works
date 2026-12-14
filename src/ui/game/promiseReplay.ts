import { RULES } from '../../engine/rules';
import type { CompanyState } from '../../engine/types';
import type { BranchPromise } from '../schema';
import { workFor } from './portfolio';

/** Match the same order and launch across branches even when other bookings change the sequential job IDs. */
export function promiseAtClose(state: CompanyState, target: BranchPromise) {
  if (state.day <= target.day) return null;
  const end = (target.day + 1) * RULES.minutesPerDay;
  const contract = state.contracts.find(c => c.requestId === target.requestId && c.acceptedDay <= target.day);
  const job = contract && state.jobs.find(j => j.contractId === contract.id && j.launchIndex === target.launch);
  const piece = job ? workFor(state, [job.id], end)[0] : undefined;
  const result = job && state.events.find(e => e.jobId === job.id && e.day <= target.day && (e.type === 'delivered' || e.type === 'missed' || e.type === 'refunded_horizon'));
  const book = state.journal.filter(e => e.day <= target.day);
  const cash = book.reduce((sum, e) => sum + e.cash, state.config.continuation ? 0 : RULES.initialCash);
  const refund = job ? -(book.find(e => e.ref === job.id && e.kind === 'refund')?.cash ?? 0) : 0;
  const fee = job ? -(book.find(e => e.ref === job.id && e.kind === 'fee')?.cash ?? 0) : 0;
  const memory = contract && state.relationshipMemory?.findLast(e => e.contractId === contract.id && e.day <= target.day && (e.kind === 'promise-kept' || e.kind === 'promise-missed'));
  return { piece, result, cash, refund, fee, memory, dueAt: job?.dueAt };
}
