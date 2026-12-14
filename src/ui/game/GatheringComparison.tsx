import { useEffect, useMemo, useState } from 'react';
import { approachFor } from '../../engine/projects';
import type { CompanyState } from '../../engine/types';
import { castName, credits, dayLabel, signed } from '../format';
import { loadRuns } from '../persist';
import { CampaignArtwork } from '../portfolio/Artwork';
import { resumeRun } from '../resume';
import { artifactLabel } from './portfolio';
import { gatheringAtClose, sameGatheringDecision } from './gatheringReplay';
import '../../styles/closing-window.css';

type GatheringClose = NonNullable<ReturnType<typeof gatheringAtClose>>;

function GatheringOutcome({ label, state, close }: { label: string; state: CompanyState; close: GatheringClose }) {
  const { project, pieces, hosts, cash } = close;
  return <li>
    <h3>{label} · {approachFor(state, project.approach).name}</h3>
    <p>{project.delivered} of {project.promised} prints delivered</p>
    <ul className="gathering-comparison__prints" aria-label={`${label} prints`} role="list">
      {pieces.map(piece => <li key={piece.jobId}>
        {piece.deliveredAt !== null && <CampaignArtwork brief={piece.brief} launch={piece.launch} launches={piece.launches} miniature />}
        <span>{artifactLabel(piece.brief, piece.launch)}{piece.deliveredAt === null && <small>Missed the gathering</small>}</span>
      </li>)}
    </ul>
    <p>Hosts in the plan · {hosts.length ? hosts.map(castName).join(', ') : 'None'}</p>
    <p>Cash at close · {credits(cash)}</p>
  </li>;
}

function GatheringOutcomes({ state, parentId, commandCount, alternate }: { state: CompanyState; parentId: string; commandCount: number; alternate: GatheringClose }) {
  const [saved] = useState(() => loadRuns().find(run => run.id === parentId && sameGatheringDecision(run, state, commandCount)));
  const [original, setOriginal] = useState<GatheringClose | null | undefined>(saved ? undefined : null);
  useEffect(() => {
    if (!saved) return;
    let live = true;
    const task = resumeRun(saved);
    void task.promise.then(rebuilt => { if (live) setOriginal(rebuilt ? gatheringAtClose(rebuilt.state) : null); }, () => { if (live) setOriginal(null); });
    return () => { live = false; task.cancel(); };
  }, [saved]);
  if (original === undefined) return <p role="status">Reading the original gathering…</p>;
  if (!original) return <p role="status">The original gathering result is unavailable from this browser’s saves.</p>;
  const delta = alternate.cash - original.cash;
  return <>
    <p>The earlier moves match. Here’s what each studio had at the close of {dayLabel(alternate.calendar.day)}.</p>
    <ul className="gathering-comparison__plans" aria-label="Original and replay gatherings" role="list">
      <GatheringOutcome label="Original" state={state} close={original} />
      <GatheringOutcome label="Replay" state={state} close={alternate} />
    </ul>
    <p className="promise-comparison-cash">{delta === 0 ? 'Same cash at close.' : `${signed(delta)} cr in the replay at the same close.`}</p>
  </>;
}

export function GatheringComparison({ state, parentId, commandCount }: { state: CompanyState; parentId: string; commandCount: number }) {
  const [opened, setOpened] = useState(false);
  const alternate = useMemo(() => gatheringAtClose(state), [state]);
  if (!alternate) return null;
  return <details className="promise-comparison gathering-comparison" onToggle={event => setOpened(event.currentTarget.open)}>
    <summary>Compare the gatherings at {dayLabel(alternate.calendar.day)} close</summary>
    {opened && <GatheringOutcomes state={state} parentId={parentId} commandCount={commandCount} alternate={alternate} />}
  </details>;
}
