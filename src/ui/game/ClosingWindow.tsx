import { castName, credits, dayLabel } from '../format';
import { CampaignArtwork } from '../portfolio/Artwork';
import { clockLabel } from '../timeline';
import type { closingDispatch } from './closingDispatch';
import { artifactLabel } from './portfolio';
import '../../styles/closing-window.css';

export function ClosingWindow({ dispatches }: { dispatches: ReturnType<typeof closingDispatch> }) {
  return (
    <ul className="closing-window" aria-label="At the closing window" role="list">
      {dispatches.map(({ piece, outcome, minute, due, refund, fee, repair, upcomingReturn }) => {
        const sent = outcome === 'first' || outcome === 'delivered' || outcome === 'repaired';
        const title = artifactLabel(piece.brief, piece.launch);
        const name = castName(piece.castId);
        return (
          <li key={piece.jobId} data-dispatch-job={piece.jobId} data-outcome={outcome}>
            <figure>
              <div className="closing-window-mount" aria-hidden="true">
                {sent && <CampaignArtwork brief={piece.brief} launch={piece.launch} launches={piece.launches} miniature />}
              </div>
              <figcaption>
                <p className="closing-window-status">{repair ? 'Repair delivered' : outcome === 'first' ? 'First delivery' : sent ? 'Delivered' : outcome === 'missed' ? 'Missed deadline' : 'Unfinished at season close'}</p>
                <p className="closing-window-title">{title}</p>
                <p className="closing-window-customer">{name}{piece.launches > 1 ? ` · Print ${piece.launch} of ${piece.launches}` : ''}</p>
                <p className="closing-window-detail">{repair ? `Out at ${clockLabel(minute)} · Free launch` : sent ? `Out at ${clockLabel(minute)} · Due ${dayLabel(due)}` : `${credits(refund)} refunded${fee ? ` · ${credits(fee)} fee` : ''}`}</p>
                {repair?.original && <div className="closing-window-original">
                  <p>Missed {dayLabel(repair.original.day)} · {repair.original.title}</p>
                  <p>{credits(repair.original.refund)} refunded{repair.original.fee ? ` · ${credits(repair.original.fee)} fee` : ''}</p>
                </div>}
                {repair?.relationshipOpen && <p className="closing-window-repair">You’ve made things right with {name}.</p>}
                {upcomingReturn !== undefined && <p className="closing-window-repair">{name} is due back on {dayLabel(upcomingReturn)} with a chance to make it right.</p>}
              </figcaption>
            </figure>
          </li>
        );
      })}
    </ul>
  );
}
