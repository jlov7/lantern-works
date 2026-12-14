import type { CompanyState } from '../../engine/types';
import { windowRequests } from '../../engine/selectors';
import { DesignedArtwork } from '../creative/DesignedArtwork';
import { castName, dayLabel } from '../format';

export function SeasonMemory({ state, onPatterns, onSelect }: { state: CompanyState; onPatterns: () => void; onSelect: (id: string) => void }) {
  const firstMorning = state.day === 0;
  const carried = firstMorning && state.config.continuation?.pieces[0];
  const due = firstMorning ? state.modifiers.flatMap(modifier => modifier.kind === 'returns' && modifier.day === 1 && state.lostCast.includes(modifier.castId) ? [castName(modifier.castId)] : []) : [];
  const waiting = firstMorning ? [] : windowRequests(state).filter(request => request.source === 'amends' && request.status === 'waiting');
  return <>
    {due.length > 0 && <section className="season-returns" aria-label="Neighbours due back">
      <p><strong>Due back on {dayLabel(1)}</strong> · {due.join(', ')}. There’s a chance to put things right.</p>
    </section>}
    {waiting.length > 0 && <section className="season-returns" aria-label="Neighbours back at the window">
      <p><strong>Back at the window</strong> · Choose a repair request to see what they need.</p>
      <ul>{waiting.map(request => <li key={request.id}><button type="button" className="btn" onClick={() => onSelect(request.id)}>See {castName(request.castId)}’s request</button></li>)}</ul>
    </section>}
    {carried && <details className="season-memory">
      <summary>Kept in the studio · {carried.title}</summary>
      <figure data-carried-print={carried.id}>
        <DesignedArtwork piece={carried.design} copy={carried.copy} label={carried.title} />
        <figcaption>{castName(carried.castId)} commissioned this in Season {carried.sourceSeason}.<br /><button type="button" className="btn btn-small" onClick={onPatterns}>Visit the pattern shelf</button></figcaption>
      </figure>
    </details>}
  </>;
}
