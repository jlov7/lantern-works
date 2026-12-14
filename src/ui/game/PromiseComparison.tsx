import { useEffect, useState } from 'react';
import { RULES } from '../../engine/rules';
import type { CompanyState } from '../../engine/types';
import { castName, credits, dayLabel, signed } from '../format';
import { loadRuns } from '../persist';
import { CampaignArtwork } from '../portfolio/Artwork';
import { resumeRun } from '../resume';
import type { BranchPromise } from '../schema';
import { clockLabel } from '../timeline';
import { artifactLabel } from './portfolio';
import { promiseAtClose } from './promiseReplay';
import '../../styles/closing-window.css';

type Close = NonNullable<ReturnType<typeof promiseAtClose>>;

function Outcome({ label, close }: { label: string; close: Close }) {
  const { piece, result, dueAt } = close;
  const delivered = result?.type === 'delivered';
  const outcome = delivered ? 'Delivered' : result?.type === 'missed' ? 'Missed deadline' : result?.type === 'refunded_horizon' ? 'Unfinished at season close' : piece ? 'Still promised' : 'Order left unbooked';
  const timing = delivered ? `${dayLabel(result.day)} · ${clockLabel(result.minute - result.day * RULES.minutesPerDay)}`
    : result ? `${credits(close.refund)} refunded${close.fee ? ` · ${credits(close.fee)} fee` : ''}`
    : dueAt !== undefined ? `Due ${dayLabel(dueAt / RULES.minutesPerDay - 1)}` : null;
  return <li data-outcome={result?.type ?? (piece ? 'open' : 'unbooked')}>
    <figure>
      <div className="closing-window-mount" aria-hidden="true">
        {delivered && piece && <CampaignArtwork brief={piece.brief} launch={piece.launch} launches={piece.launches} miniature />}
      </div>
      <figcaption>
        <p className="closing-window-status">{label} · {outcome}</p>
        {piece && <p className="closing-window-title">{artifactLabel(piece.brief, piece.launch)}</p>}
        {timing && <p className="closing-window-detail">{timing}</p>}
        {close.memory && <p className="closing-window-detail">{castName(close.memory.castId)} remembers {close.memory.kind === 'promise-kept' ? 'the promise you kept' : 'the missed promise'}.</p>}
        <p className="closing-window-customer">Cash at close {credits(close.cash)}</p>
      </figcaption>
    </figure>
  </li>;
}

function SavedOutcomes({ state, target, parentId }: { state: CompanyState; target: BranchPromise; parentId: string }) {
  const [saved] = useState(() => loadRuns().find(run => run.id === parentId && run.rules === state.rulesVersion && JSON.stringify(run.config) === JSON.stringify(state.config)));
  const [original, setOriginal] = useState<Close | null | undefined>(saved ? undefined : null);
  useEffect(() => {
    if (!saved) return;
    let live = true;
    const task = resumeRun(saved);
    void task.promise.then(rebuilt => {
      if (!live) return;
      const close = rebuilt && promiseAtClose(rebuilt.state, target);
      setOriginal(close?.result?.day === target.day && ['missed', 'refunded_horizon'].includes(close.result.type) ? close : null);
    }, () => { if (live) setOriginal(null); });
    return () => { live = false; task.cancel(); };
  }, [saved, target]);
  const alternate = promiseAtClose(state, target);
  if (!alternate) return null;
  if (original === undefined) return <p role="status">Reading the original result…</p>;
  if (!original) return <p role="status">The original result is unavailable in this browser.</p>;
  const delta = alternate.cash - original.cash;
  return <>
    <ul className="closing-window" aria-label="Original and replay" role="list">
      <Outcome label="Original" close={original} />
      <Outcome label="Replay" close={alternate} />
    </ul>
    <p className="promise-comparison-cash">{delta === 0 ? 'Same cash at close.' : `${signed(delta)} cr in the replay at the same close.`}</p>
  </>;
}

export function PromiseComparison({ state, target, parentId }: { state: CompanyState; target: BranchPromise; parentId: string }) {
  const [opened, setOpened] = useState(false);
  return <details className="promise-comparison" onToggle={event => setOpened(event.currentTarget.open)}>
    <summary>Compare {dayLabel(target.day)} with your original</summary>
    {opened && <SavedOutcomes state={state} target={target} parentId={parentId} />}
  </details>;
}
