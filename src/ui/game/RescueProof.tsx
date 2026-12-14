import { useId, useRef, useState } from 'react';
import { RULES } from '../../engine/rules';
import type { Command, CompanyState } from '../../engine/types';
import { castName, credits, dayLabel } from '../format';
import { CampaignArtwork } from '../portfolio/Artwork';
import { lateNames } from './forecastRisk';
import { artifactLabel, workFor } from './portfolio';
import { affectedPromises, RESCUE_CAUTION, RESCUE_LABELS, type RescueMove, type RescuePlan } from './promiseRescue';

const booking = { overtime: 'Book overtime', temp: 'Book a temp', push: 'Set today to Push' };
function price(move: RescueMove): string {
  if (!move.cost.total) return 'No charge today';
  if (move.cost.now && move.cost.opening) return `${credits(move.cost.now)} now and ${credits(move.cost.opening)} at opening`;
  return `${credits(move.cost.total)} ${move.cost.now ? 'now' : 'at opening'}`;
}

export function RescueProof({ state, plan, paceOpen, proposedBuyer, disabled, onBook }: {
  state: CompanyState; plan: RescuePlan; paceOpen: boolean; proposedBuyer?: string; disabled: boolean;
  onBook: (commands: Command[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<RescueMove['id'] | 'current'>('current');
  const panel = useRef<HTMLDetailsElement>(null);
  const priceId = useId();
  const moves = plan.moves.filter(move => paceOpen || move.id !== 'push');
  const move = moves.find(move => move.id === preview);
  const shown = move?.forecast ?? plan.before;
  const affected = affectedPromises(plan.before);
  const job = state.jobs.find(job => job.id === (move?.onTime[0] ?? affected[0]))!;
  const piece = open ? workFor(state, [job.id], state.minute)[0] : undefined;
  const due = Math.ceil(job.dueAt / RULES.minutesPerDay) - 1;
  const ownRisk = shown.newAtRisk.length + shown.newAfterSeason.length;
  const jobFits = !shown.existingAfterSeason.includes(job.id) && !shown.atRisk.includes(job.id);
  const jobStatus = shown.existingAfterSeason.includes(job.id) ? 'Unfinished at closing' : shown.atRisk.includes(job.id) ? 'Due date at risk' : 'Fits in this plan without rework';
  const redo = move?.redoRisk;
  const redoLate = redo ? [...redo.atRisk.map(id => lateNames(state, [id])), ...(redo.newAtRisk.length ? ['the new order'] : [])] : [];
  const redoRefunds = redo ? [...redo.existingAfterSeason.map(id => lateNames(state, [id])), ...(redo.newAfterSeason.length ? ['the new order'] : [])] : [];
  const outcome = proposedBuyer ? `If you take ${proposedBuyer}’s order` : 'For the promises already made';
  const choose = (id: RescueMove['id'] | 'current') => {
    setPreview(id);
    if (window.innerHeight <= 580) requestAnimationFrame(() => panel.current?.scrollIntoView({ block: 'start', behavior: 'instant' }));
  };
  return <details ref={panel} className="rescue-proof" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary><span className="rescue-proof__stamp" aria-hidden="true" /><span><strong>Compare ways to protect your promises</strong><small>{outcome}</small></span></summary>
    {open && <div className="rescue-proof__body">
      <div className="rescue-proof__moves" role="group" aria-label="Preview a studio plan">
        <button type="button" aria-pressed={!move} onClick={() => choose('current')}>{proposedBuyer ? 'With this order' : 'Current plan'}</button>
        {moves.map(option => <button key={option.id} type="button" aria-pressed={move?.id === option.id} onClick={() => choose(option.id)}>{RESCUE_LABELS[option.id]}</button>)}
      </div>
      <div className="rescue-proof__result" aria-live="polite">
        <div className="rescue-proof__print">
          {piece && <div className="rescue-proof__art" aria-hidden="true"><CampaignArtwork brief={piece.brief} launch={piece.launch} launches={piece.launches} miniature /></div>}
          <div><small>{castName(job.castId)} · Due {dayLabel(due)}</small><strong>{piece ? artifactLabel(piece.brief, piece.launch) : lateNames(state, [job.id])}</strong>
            <span className="rescue-proof__status" data-fits={jobFits}>{jobStatus}</span></div>
        </div>
        {move && move.onTime.length > 1 && <p><strong>Fits without rework</strong> · {lateNames(state, move.onTime)}.</p>}
        {move && !move.onTime.length && <p>This move brings none of these promises back on time.</p>}
        {shown.atRisk.length > 0 && <p><strong>Forecast late</strong> · {lateNames(state, shown.atRisk)}.</p>}
        {shown.existingAfterSeason.length > 0 && <p><strong>Forecast refund at closing</strong> · {lateNames(state, shown.existingAfterSeason)}.</p>}
        {shown.newAtRisk.length > 0 && <p>{shown.newAtRisk.length} of the proposed order’s launches would be late.</p>}
        {shown.newAfterSeason.length > 0 && <p>{shown.newAfterSeason.length} of the proposed order’s launches would be refunded at closing.</p>}
        {proposedBuyer && !ownRisk && <p>{proposedBuyer}’s order fits its deadlines.</p>}
        {redoLate.length > 0 && <p><strong>If this order needs rework</strong>, it puts {redoLate.join(' and ')} at risk of missing the deadline.</p>}
        {redoRefunds.length > 0 && <p><strong>If this order needs rework</strong>, it puts {redoRefunds.join(' and ')} at risk of a closing refund.</p>}
        {move && <p className="rescue-proof__price" id={priceId}><strong>{price(move)}.</strong>{(move.id !== 'overtime' || state.day < RULES.days - 1) && ` ${RESCUE_CAUTION[move.id]}`}</p>}
        {!moves.length && <p>Overtime, a temp and Push are unavailable today.</p>}
      </div>
      {move && move.onTime.length > 0 && <button type="button" className="btn btn-paper" aria-describedby={priceId} disabled={disabled} onClick={() => onBook([move.command])}>{booking[move.id]}</button>}
      <p className="rescue-proof__assumption">Forecast assumes no further redos, interruptions or orders.</p>
    </div>}
  </details>;
}
