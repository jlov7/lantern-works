import { lazy, Suspense, useState, type ReactNode } from 'react';
import type { CompanyState } from '../../engine/types';
import { SPARE_CHAIR_POSTER } from '../../engine/spareChair';

const Wall = lazy(() => import('./FoyerWall').then(module => ({ default: module.FoyerWall })));

export function FoyerVisit({ state, minute = state.minute, children }: { state: CompanyState; minute?: number; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  if (state.config.opening !== 'spare-chair') return null;
  const matinee = state.requests.find(request => request.id === SPARE_CHAIR_POSTER);
  if (!matinee?.contractId || !state.jobs.some(job => job.contractId === matinee.contractId && job.deliveredAt !== null && job.deliveredAt <= minute)) return null;
  return <details className="fold" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Visit Mina’s cinema foyer</summary>
    {open && <><Suspense fallback={<p role="status">Opening the foyer…</p>}><Wall state={state} minute={minute} /></Suspense>{children}</>}
  </details>;
}
