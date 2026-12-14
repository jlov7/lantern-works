import fixture from '../../../test-fixtures/replays/festival-season1.json';
import { RULES } from '../../engine/rules';
import { applyCommand, simulateDay } from '../../engine/sim';
import { restore } from '../persist';
import { shareSchema } from '../schema';
import { capacityCost } from './capacityCosts';
import { workFor } from './portfolio';

export const secondChances = [
  { customer: 'clem', plans: ['pass', 'take'] },
  { customer: 'zainab', plans: ['pass', 'take'] },
  { customer: 'rosa', plans: ['take', 'overtime', 'temp'] },
] as const;
export type SecondChance = typeof secondChances[number];
export type PressPlan = SecondChance['plans'][number];

/** Rehearse an earlier morning from the same Festival Week as decision practice. */
export function openRehearsal() {
  const day = restore(shareSchema.parse({ v: 1, rules: fixture.rules, config: fixture.config, commands: fixture.commands.slice(0, 23) }));
  if (!day || day.day !== 3) throw new Error('This rehearsal needs Festival Week, Day 4.');
  const requestId = 'd3-r0';
  const order = applyCommand(day, { type: 'accept', requestId });
  const contract = order.state.contracts.at(-1)!;
  if (order.error || contract.castId !== 'rosa') throw new Error('Rosa’s rehearsal order is missing.');
  const ids = ['project-clem-ten', 'd3-r1', requestId].map(id => order.state.contracts.find(c => c.requestId === id)!.jobIds[0]!);
  const pieces = workFor(order.state, ids, order.state.minute);
  const jobs = secondChances.map(turn => {
    const piece = pieces.find(p => p.castId === turn.customer)!;
    const due = order.state.jobs.find(j => j.id === piece.jobId)!.dueAt;
    return { ...piece, due };
  });
  return {
    day, requestId, jobs, price: contract.price,
    temp: capacityCost(day, 'temp').now, overtime: capacityCost(day, 'overtime').opening,
  };
}

export type Rehearsal = ReturnType<typeof openRehearsal>;

/** A rehearsal uses the chosen reprints only. Resolve the combined case
 * together because two separate forecasts cannot predict a shared queue. */
export function rehearse(morning: Rehearsal, turn: SecondChance, plan: PressPlan) {
  if (!turn.plans.some(option => option === plan)) throw new Error('That plan belongs to another rehearsal.');
  const { day, requestId, jobs } = morning;
  const crew = plan === 'temp' || plan === 'overtime' ? applyCommand(day, { type: plan }) : null;
  const order = applyCommand(crew?.state ?? day, plan === 'pass' ? { type: 'decline', requestId } : { type: 'accept', requestId });
  if (crew?.error || order.error) throw new Error('This rehearsal could not be booked.');
  const future = order.state;
  const redo = jobs.filter(p => turn.customer === 'rosa' || p.castId === turn.customer).map(p => p.jobId);
  for (const job of future.jobs) if (job.stage !== 'rework') job.reworkFlag = false;
  const deadline = Math.max(...jobs.map(job => job.due));
  while (!future.finished && future.minute < deadline) simulateDay(future, { forecast: true, redo });
  const prints = jobs.map(piece => {
    const match = future.jobs.find(job => job.id === piece.jobId);
    const start = future.events.find(event => event.jobId === piece.jobId && event.type === 'task_start' && event.stage === 'rework');
    const maker = start && future.resources.find(person => person.id === start.resourceId)?.name;
    const shift = piece.due / RULES.minutesPerDay - 1;
    const close = shift * RULES.minutesPerDay + (future.overtimeDays.includes(shift) ? RULES.aiShift : RULES.humanShift);
    // These reprints are each one uninterrupted human task on the day due.
    // If finishing ran late, the reprint never started and has no margin.
    const margin = start && match?.stage === 'rework' ? -match.remaining
      : start && match?.deliveredAt ? close - match.deliveredAt : null;
    return { piece, retry: redo.includes(piece.jobId), start: start?.minute, maker, close, margin, delivered: match?.deliveredAt, status: match?.status ?? 'passed' };
  });
  return {
    plan, prints, cash: future.cash, day: future.minute / RULES.minutesPerDay - 1,
    kept: prints.every(print => print.status === 'delivered' || print.status === 'passed'),
  };
}
