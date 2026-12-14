import { RULES } from '../../engine/rules';
import { OpeningTicket } from '../clem/OpeningTicket';
import { dayLabel } from '../format';
import type { PrintKeepsake as Keepsake } from '../game/printKeepsake';
import { artifactLabel } from '../game/portfolio';
import { clockLabel } from '../timeline';
import { CampaignArtwork } from './Artwork';
import '../../styles/print-keepsake.css';

export function PrintKeepsake({ visit }: { visit: Keepsake }) {
  const { poster, second, place } = visit;
  const school = place === 'school';
  const time = clockLabel(second.deliveredAt! - second.day! * RULES.minutesPerDay);
  return <figure className="print-keepsake" data-place={place} aria-label={school ? 'After class at Yara’s' : 'At Clem’s anniversary'}>
    <div className="keepsake-wall">
      <span className="vh">{school
        ? 'Yara claps as a woman in a yellow dress spins. Your two prints hang together on the noticeboard.'
        : 'Clem waves beside the piano. His sister laughs. Her first ticket is pinned between your two prints.'}</span>
      <div className="keepsake-poster">
        <CampaignArtwork brief={poster.brief} launch={poster.launch} launches={poster.launches} />
      </div>
      <div className="keepsake-second">
        <CampaignArtwork brief={second.brief} launch={second.launch} launches={second.launches} />
      </div>
      {!school && <OpeningTicket />}
    </div>
    <figcaption>
      {school && <p className="keepsake-caption">{artifactLabel(second.brief, second.launch)} · Delivered {dayLabel(second.day!)} at {time}</p>}
      <p className="keepsake-line">{school
        ? '“The woman in yellow asked for another flyer. ‘For my sister,’ she said. ‘We’ve got four left feet between us.’”'
        : '“I moved one chair to the left, just to see. He waved.”'}</p>
      <p className="keepsake-signature">{school ? 'Yara, after class' : 'Clem’s sister, ten years on'}</p>
    </figcaption>
  </figure>;
}
