import { useMemo, useState } from 'react';
import { beforeFoyerChoice } from '../game/foyerReplay';
import { hasSavedPosition, loadRuns, newRunId } from '../persist';
import { saveRunState, type RunHandle, type RunInitial } from '../useRun';

export function FoyerRevisit({ run, primary = false, onRevisit }: { run: RunHandle; primary?: boolean; onRevisit: (run: RunInitial) => void }) {
  const [error, setError] = useState('');
  const fork = useMemo(() => beforeFoyerChoice(run.state), [run.state]);
  if (!fork || run.meta.readOnly || run.saved !== 'saved') return null;
  const revisit = () => {
    try {
      if (!hasSavedPosition(run.meta.id, run.current())) {
        setError('This season changed in another tab. Open the latest save to try another booking.');
        return;
      }
      const attempt = loadRuns().reduce((last, save) => Math.max(last, save.foyerAttempt ?? 1), 1) + 1;
      const next: RunInitial = { state: fork, meta: {
        id: newRunId(), label: `The spare chair · Visit ${attempt}`, parentId: run.meta.id, branchDay: fork.day, foyerAttempt: attempt,
      } };
      if (saveRunState(next.state, next.meta) === 'saved') {
        onRevisit(next);
        return;
      }
    } catch { /* Storage can be disabled between opening a season and making a branch. */ }
    setError('This browser could not save another visit. Your original season is still here.');
  };
  return <><button className={primary ? 'btn btn-primary' : 'btn'} type="button" onClick={revisit}>Try another booking with Bea</button>
    {error && <p role="alert">{error}</p>}</>;
}
