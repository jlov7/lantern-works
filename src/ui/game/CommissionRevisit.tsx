import { useEffect, useState } from 'react';
import type { CompanyState } from '../../engine/types';
import { dayLabel } from '../format';
import { hasSavedEvening } from '../persist';
import { readCommissionDecision } from '../resume';
import type { CommissionDecision } from '../resumeReplay';
import type { BranchCommission } from '../schema';
import { branchBeforeCommission, saveRunState, type RunInitial, type RunMeta } from '../useRun';

export function CommissionRevisit({ state, meta, bookingId, alternative, onRevisit, onEarlier }: {
  state: CompanyState;
  meta: RunMeta;
  bookingId: BranchCommission['projectId'];
  alternative: string;
  onRevisit: (run: RunInitial) => void;
  onEarlier: () => void;
}) {
  const [decision, setDecision] = useState<CommissionDecision | null>();
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let live = true;
    const task = readCommissionDecision({ rules: state.rulesVersion, config: state.config, commands: state.commands }, bookingId);
    void task.promise.then(result => { if (live) setDecision(result); }, () => { if (live) setDecision(null); });
    return () => { live = false; task.cancel(); };
  }, [state, bookingId, retry]);

  if (decision === undefined) return <p className="small" role="status">Reading the booking history…</p>;
  if (decision === null) return <><p role="status">The booking history could not be read.</p><button type="button" className="btn" onClick={() => { setDecision(undefined); setRetry(n => n + 1); }}>Read the booking history again</button></>;
  if (!decision.state) return <><p>{bookingId === 'lantern-night' ? 'The other plan was unavailable at the booking.' : `No saved moment before the booking had ${alternative} ready.`} {decision.blocked}</p><button type="button" className="btn" onClick={onEarlier}>Choose an earlier morning</button></>;

  const morning = decision.state;
  const revisit = () => {
    if (!meta.readOnly && !hasSavedEvening(meta.id, state)) {
      setError('The original save has changed. Reopen it from the street map before trying the booking again.');
      return;
    }
    const run = branchBeforeCommission(morning, meta, decision.projectId);
    if (saveRunState(run.state, run.meta) !== 'saved') {
      setError('This browser could not save the new branch. The original season is still here.');
      return;
    }
    onRevisit(run);
  };
  return <>
    <button type="button" className="btn" onClick={revisit}>Try {alternative} on {dayLabel(morning.day)}</button>
    <p className="small">A new save starts before the booking, with the earlier moves in place.</p>
    {error && <p role="status">{error}</p>}
  </>;
}
