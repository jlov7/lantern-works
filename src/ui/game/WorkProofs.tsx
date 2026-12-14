import type { Ref } from 'react';
import { CAST_BY_ID } from '../../engine/rules';
import type { CarriedPiece } from '../../engine/types';
import { DesignedPrint } from '../creative/DesignedArtwork';
import { CampaignArtwork } from '../portfolio/Artwork';
import type { WorldFrame } from '../timeline';
import { artifactLabel, type WorkPiece } from './portfolio';
import '../../styles/miniature.css';

export type BenchProof = { key: string; piece: WorkPiece; stage: string; waiting: boolean };

function stageLabel(stage: string, waiting: boolean): string {
  if (waiting) return stage === 'produce' ? 'Waiting to be made' : stage === 'brief' ? 'Waiting for a brief' : stage === 'rework' ? 'Waiting for rework' : 'Waiting for finishing';
  return stage === 'produce' ? 'Making' : stage === 'brief' ? 'Briefing' : stage === 'rework' ? 'Reworking' : 'Finishing';
}

export function WorkProofs({ items, workers, focusedKey, pattern, patternLabel, inspection, onInspect, onClose }: {
  items: BenchProof[]; workers: WorldFrame['workers']; focusedKey: string | null;
  pattern?: CarriedPiece; patternLabel?: string; inspection: Ref<HTMLElement>;
  onInspect: (key: string) => void; onClose: () => void;
}) {
  const worker = (key: string) => workers.find(person => person.jobId === key)?.name;
  const focused = pattern ? undefined : items.find(art => art.key === focusedKey);
  const stage = focused ? [stageLabel(focused.stage, focused.waiting), worker(focused.key)].filter(Boolean).join(' · ') : patternLabel;
  return <>
    {items.length > 0 && <div className="miniature-world__work" role="group" aria-label="Work on the benches">
      {items.map(art => <button key={art.key} type="button" data-inspect-job={art.key} aria-pressed={focusedKey === art.key} onClick={() => onInspect(art.key)}>
        Inspect {worker(art.key) ?? CAST_BY_ID[art.piece.castId]?.name}’s work<span>{stageLabel(art.stage, art.waiting)}</span>
      </button>)}
    </div>}
    {(focused || pattern) && <section ref={inspection} tabIndex={-1} className="miniature-work-inspection" aria-label="Current work inspection" data-work-job={focused?.key} data-work-stage={focused?.stage} data-pattern-source={pattern?.id}>
      <figure>{pattern ? <DesignedPrint piece={pattern.design} copy={pattern.copy} label={pattern.title} /> : focused && <CampaignArtwork brief={focused.piece.brief} launch={focused.piece.launch} launches={focused.piece.launches} />}</figure>
      <div><p className="miniature-work-inspection__stage">{stage}</p><h3>{pattern?.title ?? (focused && artifactLabel(focused.piece.brief, focused.piece.launch))}</h3><p>{pattern ? `The composition kept from Season ${pattern.sourceSeason}.` : focused?.piece.brief.detail}</p><button type="button" onClick={onClose}>Close print</button></div>
    </section>}
  </>;
}
