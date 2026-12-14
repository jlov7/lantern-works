import { CAST_BY_ID, RULES } from './rules';
import type { CompanyState, Job, OfferSpec, Request, RunConfig } from './types';

export const SPARE_CHAIR_CONFIG = { scenarioId: 'main-street', seed: 'spare-chair', opening: 'spare-chair' } as const satisfies RunConfig;
export const SPARE_CHAIR_POSTER = 'foyer-matinee';
export const SPARE_CHAIR_VISIT = 'foyer-bea';

const sameDay = { spacingDays: 0, turnaroundDays: 1, scope: 'simple', style: 'custom' } as const;
export const SPARE_CHAIR_OFFERS = {
  poster: { ...sameDay, name: 'The matinee poster', launches: 1, price: 900 },
  table: { ...sameDay, name: 'The table notice', launches: 1, price: 500 },
  doors: { ...sameDay, name: 'Two door prints', launches: 2, price: 900 },
} satisfies Record<string, OfferSpec>;

function jobsFor(state: CompanyState, requestId: string): Job[] {
  const contract = state.contracts.find(c => c.requestId === requestId);
  return contract ? state.jobs.filter(j => j.contractId === contract.id) : [];
}

/** These two mornings replace the window on this opening's tape. Other mornings use the street. */
export function spareChairArrivals(state: CompanyState, day: number): Request[] | null {
  if (state.config.opening !== 'spare-chair' || day > 1) return null;
  if (day === 1 && !jobsFor(state, SPARE_CHAIR_POSTER).some(j => j.status === 'delivered' && j.deliveredAt !== null && j.deliveredAt <= RULES.minutesPerDay)) return [];
  const castId = day === 0 ? 'mina' : 'bea';
  return [{ id: day === 0 ? SPARE_CHAIR_POSTER : SPARE_CHAIR_VISIT, day, index: 0,
    castId, segment: CAST_BY_ID[castId]!.segment, need: 'simple', wtpPercent: 100,
    lineIndex: 0, status: 'waiting', source: 'walkin', offer: { ...(day === 0 ? SPARE_CHAIR_OFFERS.poster : SPARE_CHAIR_OFFERS.table) } }];
}

function printAt(job: Job, minute: number) {
  const deliveredAt = job.deliveredAt !== null && job.deliveredAt <= minute ? job.deliveredAt : null;
  const status = deliveredAt !== null ? 'delivered' : minute >= job.dueAt && job.status === 'missed' ? 'missed' : 'active';
  return { id: job.id, contractId: job.contractId, launchIndex: job.launchIndex, allocation: job.allocation, dueAt: job.dueAt, status, deliveredAt } as const;
}

/** Only receipts on this tape create mounts. Installation follows each job's actual delivery minute. */
export function spareChairScene(state: CompanyState, minute = state.minute) {
  if (state.config.opening !== 'spare-chair') return null;
  const poster = jobsFor(state, SPARE_CHAIR_POSTER)[0];
  const visit = minute >= RULES.minutesPerDay ? state.requests.find(r => r.id === SPARE_CHAIR_VISIT) ?? null : null;
  const prints = visit ? jobsFor(state, SPARE_CHAIR_VISIT).map(j => printAt(j, minute)) : [];
  const edition = prints.length === 2 ? 'doors' : prints.length === 1 ? 'table' : null;
  return { poster: poster ? printAt(poster, minute) : null, visit, edition, prints } as const;
}
