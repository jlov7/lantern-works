import { useMemo, useRef, useState } from 'react';
import { adaptCareerContinuation, buildContinuation } from '../../engine/continuation';
import { careerStage } from '../../engine/career';
import { approachFor, lendingSources } from '../../engine/projects';
import { CAREER_RULES_VERSION, PRESS_CHOICE_RULES_VERSION, hasCareerRules, hasPracticePressRules } from '../../engine/versions';
import { patternSources } from '../../engine/patterns';
import { CAST_BY_ID } from '../../engine/rules';
import type { CompanyState, RunConfig } from '../../engine/types';
import { Modal } from '../Dialogs';
import { credits } from '../format';
import { spareChairHandoff } from '../game/careerContinuity';
import { DesignedArtwork } from './DesignedArtwork';
import '../../styles/continuing-studio.css';

export function ContinueStudio({ state, onClose, onContinue }: { state: CompanyState; onClose: () => void; onContinue: (config: RunConfig, rulesVersion: string) => void }) {
  const pieces = useMemo(() => patternSources(state).toReversed(), [state]);
  const [selected, setSelected] = useState(() => pieces.slice(0, 3).map(p => p.id));
  const [swapOut, setSwapOut] = useState('');
  const archiveHeading = useRef<HTMLHeadingElement>(null);
  const season = (state.config.continuation?.season ?? 1) + 1;
  const [seed, setSeed] = useState(`${state.config.seed.slice(0, 30)}-next`);
  const [adapt, setAdapt] = useState(false);
  const [newPractice, setNewPractice] = useState(false);
  const oldStudio = state.rulesVersion === 'lantern-6.0.0' || state.rulesVersion === 'lantern-6.1.0';
  const stage = careerStage(state);
  const nextStage = stage === 'opening' ? 'practice' : stage === 'practice' ? 'legacy' : stage ? 'open' : adapt ? state.config.continuation ? 'legacy' : 'practice' : null;
  const canChooseNewPractice = state.rulesVersion === CAREER_RULES_VERSION && stage === 'opening';
  const nextRules = newPractice ? PRESS_CHOICE_RULES_VERSION : adapt ? CAREER_RULES_VERSION : state.rulesVersion;
  const practicePurpose = newPractice || hasPracticePressRules(state.rulesVersion) ? 'Next: choose whether Clem or Mara gets the shared press booking. Ivo is opening his own workshop.' : 'Next: build a practice with Clem’s archive, Mara’s market and Ivo’s independent workshop.';
  const next = useMemo(() => {
    try { return { config: adapt ? adaptCareerContinuation(state, selected, seed) : buildContinuation(state, selected, seed), error: null }; }
    catch (error) { return { config: null, error: error instanceof Error ? error.message : 'The studio could not continue.' }; }
  }, [state, selected, seed, adapt]);
  const futureStudio = next.config && { config: next.config, rulesVersion: nextRules };
  const bea = spareChairHandoff(state, next.config);
  const archive = futureStudio && approachFor(futureStudio, 'first-night').requiresSource;
  const retained = futureStudio && lendingSources(futureStudio, 'clem-ten', 'first-night')[0];
  const lendable = archive && pieces.find(piece => piece.castId === 'clem' && piece.sourceSeason < season);
  const full = selected.length === 3;
  const replacement = selected.includes(swapOut) ? swapOut : '';
  return <Modal title={`A new season for your studio`} onClose={onClose} wide>
    <div className="continuation-body">
      {oldStudio && <fieldset className="continuation-rules"><legend>How this studio continues</legend><label><input type="radio" name="continuation-rules" checked={!adapt} onChange={() => setAdapt(false)} /> Continue under the original rules</label><label><input type="radio" name="continuation-rules" checked={adapt} onChange={() => setAdapt(true)} /> Enter the career: {state.config.continuation ? 'legacy' : 'practice'}</label><p className="small">Entering the career closes earlier one-time chapters. Missing historical outcomes are marked unknown. Your original season stays unchanged.</p></fieldset>}
      {canChooseNewPractice && <fieldset className="continuation-rules"><legend>Choose the practice season</legend><label><input type="radio" name="practice-rules" checked={!newPractice} onChange={() => setNewPractice(false)} /> Continue under the original rules</label><label><input type="radio" name="practice-rules" checked={newPractice} onChange={() => setNewPractice(true)} /> One shared press booking for Clem or Mara</label><p className="small">In the new practice season, booking one of their commissions leaves the other waiting. The opening season and its saved history stay as played.</p></fieldset>}
      {nextStage && <p className="continuation-purpose">{nextStage === 'practice' ? practicePurpose : nextStage === 'legacy' ? 'Next: decide what to leave with the neighbourhood through shared archives, a table and repair knowledge.' : 'The authored career ends here. Open studio continues with recurring commissions and gatherings, without more story chapters.'}</p>}
      <p>The same studio, with another season ahead. Choose up to three pieces to keep close at hand. Their patterns come with them.</p>
      <dl className="continuation-facts"><div><dt>Opening cash</dt><dd>{credits(state.cash)}</dd></div><div><dt>The studio</dt><dd>Your equipment, current AI desk and Noor’s completed skills carry on.</dd></div><div><dt>The street</dt><dd>Kept promises and broken ones stay part of the relationship.</dd></div></dl>
      <p className="small">The new season opens with this balance, then pays its first morning’s running costs. It receives no new starting grant. The season you just finished stays in your saves.</p>
      <p className="small">The offer menu resets for the new season. Ongoing staff, equipment and recurring costs carry on, along with the street’s relationships. Prepared patterns carry only with the pieces you keep. {hasCareerRules(state.rulesVersion) || adapt ? 'Featured-work choices start empty.' : ''}</p>
      {bea && <section className="continuation-archive" aria-labelledby="continuation-bea">
        <h3 id="continuation-bea">Bea and the foyer order</h3>
        <p>{bea.print} {bea.nextSeason}</p>
        <p>{bea.reservation}</p>
      </section>}
      {archive && <section className="continuation-archive" aria-labelledby="continuation-archive">
        <h3 id="continuation-archive" ref={archiveHeading} tabIndex={-1}>Clem’s archive</h3>
        <p role="status">{retained ? <>Clem can borrow <strong>{retained.title}</strong> once you earn his archive invitation.</> : lendable ? <>Keep <strong>{lendable.title}</strong> so Clem has a print to borrow once you earn his archive invitation.</> : 'To lend a print, you need one from a past job for Clem. Once invited, you can still plan a new display.'}</p>
        {!retained && lendable && <div className="continuation-archive-actions">
          {full && <label>Choose a print to leave behind<select value={replacement} onChange={event => setSwapOut(event.target.value)}><option value="">Choose a print</option>{selected.map(id => <option key={id} value={id}>{pieces.find(piece => piece.id === id)?.title}</option>)}</select></label>}
          <button type="button" className="btn" disabled={full && !replacement} onClick={() => {
            archiveHeading.current?.focus();
            setSelected(full ? selected.map(id => id === replacement ? lendable.id : id) : [...selected, lendable.id]);
            setSwapOut('');
          }}>Keep this print</button>
        </div>}
      </section>}
      <fieldset className="continuation-pieces"><legend>Keep in the studio · {selected.length} of 3</legend>
        {pieces.length ? <div className="continuation-grid">{pieces.map(piece => <label key={piece.id} className={`continuation-piece${selected.includes(piece.id) ? ' is-kept' : ''}`}><input type="checkbox" checked={selected.includes(piece.id)} disabled={!selected.includes(piece.id) && selected.length === 3} onChange={event => setSelected(ids => event.target.checked ? [...ids, piece.id] : ids.filter(id => id !== piece.id))} /><DesignedArtwork piece={piece.design} copy={piece.copy} label={piece.title} /><span>{CAST_BY_ID[piece.castId]?.name} · Season {piece.sourceSeason}</span></label>)}</div> : <p>No authored commission was delivered this season. You can still carry the studio and its relationships forward.</p>}
      </fieldset>
      <label className="continuation-seed">Next season’s street seed<input value={seed} maxLength={40} onChange={event => setSeed(event.target.value)} /></label>
      <p className="small">The seed sets the next visits and surprises. Returning commissions also depend on what happened here.</p>
      {next.error && <p role="alert">{next.error}</p>}
    </div>
    <div className="continuation-actions">
      <button type="button" className="btn btn-primary" disabled={!next.config} onClick={() => next.config && onContinue(next.config, nextRules)}>{nextStage === 'open' ? 'Continue in open studio' : `Open season ${season}`}</button>
    </div>
  </Modal>;
}
