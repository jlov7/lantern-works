import { useEffect, useState } from 'react';
import type { CompanyState } from '../../engine/types';
import { castName, dayLabel } from '../format';
import { hasSavedEvening } from '../persist';
import { readPromiseDecision } from '../resume';
import { branchFrom, saveRunState, type RunInitial, type RunMeta } from '../useRun';
import type { WorkPiece } from './portfolio';
import type { PromiseDecision } from '../resumeReplay';

export function PromiseRevisit({ state, piece, day, meta, onRevisit }: { state: CompanyState; piece: WorkPiece; day: number; meta: RunMeta; onRevisit: (run: RunInitial) => void }) {
  const [decision, setDecision] = useState<PromiseDecision | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let live = true;
    const task = readPromiseDecision({ rules: state.rulesVersion, config: state.config, commands: state.commands }, piece.jobId);
    void task.promise.then(result => { if (live) setDecision(result); }, () => { if (live) setError('The order history could not be read.'); });
    return () => { live = false; task.cancel(); };
  }, [state, piece.jobId, retry]);

  if (!decision) return error ? <div className="promise-revisit"><p role="status">{error}</p><button type="button" className="btn btn-paper" onClick={() => { setError(null); setRetry(n => n + 1); }}>Read the order history again</button></div> : null;
  const revisit = () => {
    if (!hasSavedEvening(meta.id, state)) {
      setError('The original save has changed. Reopen it from the street map before trying this morning again.');
      return;
    }
    const run = branchFrom(state, meta, decision.day, { requestId: piece.requestId, launch: piece.launch - 1, day, decisionRequestId: decision.requestId });
    if (saveRunState(run.state, run.meta) !== 'saved') {
      setError('This browser could not save the replay. Your original season is still here.');
      return;
    }
    onRevisit(run);
  };
  return <div className="promise-revisit">
    <p>{decision.action === 'reserve' ? 'Reserving' : 'Taking'} {castName(decision.castId)}’s order on {dayLabel(decision.day)} put {castName(piece.castId)}’s print at risk in the work plan.</p>
    <button type="button" className="btn btn-paper" onClick={revisit}>Try {dayLabel(decision.day)} in a new save</button>
    {error && <p className="risk" role="status">{error}</p>}
  </div>;
}
