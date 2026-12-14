import { RULES } from '../../engine/rules';
import type { CompanyState, SimEvent } from '../../engine/types';
import { artifactLabel, workFor } from './portfolio';

function dispatchCharges(state: CompanyState, event: SimEvent) {
  const charges = state.journal.filter(entry => entry.day === event.day && entry.minute === event.minute && entry.ref === event.jobId);
  return {
    refund: -(charges.find(entry => entry.kind === 'refund')?.cash ?? 0),
    fee: -(charges.find(entry => entry.kind === 'fee')?.cash ?? 0),
  };
}

const REPAIR_RETURN_DELAY = 2;

/** A season return follows the miss that first put this neighbour on the lost list. */
export function missedPromiseForReturn(state: CompanyState, castId: string, returnDay: number) {
  if (!state.modifiers.some(modifier => modifier.kind === 'returns' && modifier.castId === castId && modifier.day === returnDay)) return null;
  const jobs = new Map(state.jobs.filter(job => job.castId === castId).map(job => [job.id, job]));
  const event = state.events.find(event => event.type === 'missed' && event.day === returnDay - REPAIR_RETURN_DELAY && event.jobId && jobs.has(event.jobId));
  const job = event?.jobId ? jobs.get(event.jobId) : undefined;
  const contract = job && state.contracts.find(contract => contract.id === job.contractId);
  if (!event || !job || !contract || contract.project || contract.price === 0) return null;
  const piece = workFor(state, [job.id], event.minute)[0]!;
  return { jobId: job.id, title: artifactLabel(piece.brief, piece.launch), day: event.day, ...dispatchCharges(state, event) };
}

/** A closing dispatch belongs to the day of its event, including deliveries exactly at closing. */
export function closingDispatch(after: CompanyState, day: number) {
  const end = Math.min(after.minute, (day + 1) * RULES.minutesPerDay);
  const projects = new Set(after.contracts.filter(contract => contract.project).map(contract => contract.id));
  const ordinary = new Map(after.jobs.filter(job => !projects.has(job.contractId)).map(job => [job.id, job]));
  const amends = new Map(after.requests.filter(request => request.source === 'amends' && request.contractId).map(request => [request.contractId, request]));
  const events = after.events.flatMap(event => {
    if (event.day !== day || event.minute > end || !event.jobId) return [];
    if (event.type !== 'delivered' && event.type !== 'missed' && event.type !== 'refunded_horizon') return [];
    const job = ordinary.get(event.jobId);
    return job ? [{ event, job, outcome: event.type }] : [];
  });
  const dispatched = events.filter(entry => entry.outcome === 'delivered');
  const repairs = dispatched.filter(({ job }) => amends.has(job.contractId));
  const ordinaryDeliveries = dispatched.filter(({ job }) => !amends.has(job.contractId));
  const failed = events.find(entry => entry.outcome !== 'delivered');
  const first = after.events.find(event => event.type === 'delivered');
  // Repairs stay visible even when they went out a day early. Otherwise foreground a deadline or first delivery.
  const sent = ordinaryDeliveries.findLast(({ job }) => job.dueAt === (day + 1) * RULES.minutesPerDay)
    ?? ordinaryDeliveries.find(({ event }) => event === first)
    ?? (failed && repairs.length === 0 ? ordinaryDeliveries.at(-1) : undefined);

  const selected = [...repairs, sent, failed].filter(entry => entry !== undefined);
  if (selected.length === 0) return [];
  const pieces = workFor(after, selected.map(({ job }) => job.id), end);
  return selected.map(({ event, job, outcome }) => {
    const request = outcome === 'delivered' ? amends.get(job.contractId) : undefined;
    const repair = request ? {
      original: missedPromiseForReturn(after, job.castId, request.day),
      relationshipOpen: !after.lostCast.includes(job.castId),
    } : undefined;
    const proposedReturn = day + REPAIR_RETURN_DELAY;
    const upcomingReturn = outcome === 'missed'
      && !after.requests.some(request => request.source === 'amends' && request.castId === job.castId && request.day < proposedReturn)
      && missedPromiseForReturn(after, job.castId, proposedReturn)?.jobId === job.id
      ? proposedReturn : undefined;
    return {
      piece: pieces.find(piece => piece.jobId === job.id)!,
      outcome: repair ? 'repaired' as const : event === first ? 'first' as const : outcome,
      minute: event.minute - day * RULES.minutesPerDay,
      due: job.dueAt / RULES.minutesPerDay - 1,
      ...dispatchCharges(after, event),
      repair,
      upcomingReturn,
    };
  });
}
