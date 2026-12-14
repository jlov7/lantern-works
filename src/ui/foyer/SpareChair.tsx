import { useEffect, useMemo, useRef, useState } from 'react';
import { forecast, fits } from '../../engine/selectors';
import { applyCommand } from '../../engine/sim';
import { SPARE_CHAIR_OFFERS as offers, SPARE_CHAIR_POSTER as posterId, SPARE_CHAIR_VISIT as visitId, spareChairScene } from '../../engine/spareChair';
import type { Command } from '../../engine/types';
import { foyerReceipt, originalFoyerReceipt } from '../game/foyerReplay';
import { credits } from '../format';
import { hasSavedPosition, loadRuns, subscribeRuns } from '../persist';
import { useChristmas } from '../useChristmas';
import { useRun, type RunInitial } from '../useRun';
import { FoyerWall } from './FoyerWall';
import { FoyerRevisit } from './FoyerRevisit';
import { afterClosing, atThePress, editionName } from './dialogue';

type Receipt = NonNullable<ReturnType<typeof foyerReceipt>>;
type Draft = 'table' | 'doors' | 'doors-ada';

function ReceiptLine({ receipt }: { receipt: Receipt }) {
  return <span>{receipt.promised ? `${receipt.hung} of ${receipt.promised} hung · ${credits(receipt.earned)} earned` : 'No prints promised'}{receipt.refunded > 0 && ` · ${credits(receipt.refunded)} refunded`}{receipt.fee > 0 && ` · ${credits(receipt.fee)} fee`}</span>;
}

export default function SpareChair({ initial, onExit, onContinue, onRevisit }: { initial: RunInitial; onExit: () => void; onContinue: (run: RunInitial) => void; onRevisit: (run: RunInitial) => void }) {
  const run = useRun(initial);
  const { state, meta } = run;
  const scene = spareChairScene(state)!;
  const draftKey = `lantern.foyer-draft.${meta.id}`;
  const [draft, setDraft] = useState<Draft | null>(() => {
    if (meta.readOnly) return null;
    try {
      const saved = sessionStorage.getItem(draftKey);
      return saved === 'table' || saved === 'doors' || saved === 'doors-ada' ? saved : null;
    } catch { return null; }
  });
  const edition = draft === 'doors-ada' ? 'doors' : draft;
  const solo = draft === 'doors-ada';
  const chooseDraft = (value: Draft) => {
    setDraft(value);
    try { sessionStorage.setItem(draftKey, value); } catch { /* Choosing still works when this tab cannot save. */ }
  };
  const [error, setError] = useState<string | null>(null);
  const [changedElsewhere, setChangedElsewhere] = useState(false);
  const [saves, setSaves] = useState(loadRuns);
  useEffect(() => subscribeRuns(setSaves), []);
  const christmas = useChristmas();
  const first = state.requests.find(request => request.id === posterId);
  const closed = state.day >= 2 || (state.day > 0 && !scene.visit);
  const waitingMina = state.day === 0 && first?.status === 'waiting';
  const waitingBea = state.day === 1 && scene.visit?.status === 'waiting';
  const chapterStep = closed ? 'close' : waitingMina ? 'mina' : waitingBea ? 'bea' : state.day === 0 ? 'matinee-press' : 'circle-press';
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    document.title = 'The spare chair · Lantern Works';
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [chapterStep]);
  const receipt = useMemo(() => closed ? foyerReceipt(state) : null, [state, closed]);
  const original = useMemo(() => closed && meta.foyerAttempt && meta.parentId ? originalFoyerReceipt(state, saves.find(s => s.id === meta.parentId)) : null, [closed, state, meta.foyerAttempt, meta.parentId, saves]);
  const choice = useMemo((): Command | null => {
    if (!edition || !waitingBea) return null;
    if (edition === 'table') return { type: 'accept', requestId: visitId };
    return { type: 'accept', requestId: visitId, edition, ...(solo ? { maker: 'h1' } : {}) };
  }, [edition, solo, waitingBea]);
  const quote = useMemo(() => {
    if (!choice) return null;
    const booking = applyCommand(state, choice);
    if (booking.error) return { blocked: true, line: booking.error };
    return { blocked: false, line: fits(forecast(booking.state)) ? 'The work fits by closing if it goes to plan. Bea pays up front.' : 'The press plan leaves work unfinished at closing. Bea pays up front.' };
  }, [state, choice]);
  const stale = run.saved === 'stale' || changedElsewhere;
  const blocked = meta.readOnly || stale;
  const isCurrent = () => {
    if (blocked) return false;
    if (run.saved === 'unavailable') return true;
    try { if (hasSavedPosition(meta.id, run.current())) return true; } catch { return true; }
    setChangedElsewhere(true);
    return false;
  };
  const move = (command: Command) => {
    if (isCurrent()) setError(run.apply(command));
  };
  const press = atThePress(state.day === 0, !!scene.poster, scene.edition);
  const ending = afterClosing(!!scene.visit, receipt?.edition ?? null, receipt?.hung ?? 0);
  const titles = { mina: 'The spare chair', bea: 'Bea brings her mending', close: ending.title, 'matinee-press': press.title, 'circle-press': press.title };
  return <main className="foyer-chapter" id="main" data-foyer-stage={chapterStep}>
    <header className="foyer-top"><span>Lantern Works</span><button type="button" onClick={onExit}>Back to title</button></header>
    <div className="foyer-spread">
      <div className="foyer-title"><p>{closed ? 'After closing' : `Day ${state.day + 1} · The Little Cinema`}</p><h1 ref={heading} tabIndex={-1} data-screen-heading>{titles[chapterStep]}</h1></div>
      <FoyerWall state={state} />
      <section className="foyer-counter" aria-label="At the counter">
        {waitingMina && <>
          <p className="foyer-voice">Mina</p><blockquote>“Mum sat in that folding chair for every matinee. I still put it out. Could you make me a poster for the afternoon showing?”</blockquote>
          <p className="foyer-terms">One poster by closing today. Mina pays {credits(offers.poster.price)} up front.</p>
          <button className="btn btn-primary" type="button" disabled={blocked} onClick={() => move({ type: 'accept', requestId: posterId })}>Take Mina’s matinee poster</button>
          <button className="foyer-link" type="button" disabled={blocked} onClick={() => move({ type: 'decline', requestId: posterId })}>Pass on the matinee</button>
        </>}
        {waitingBea && <>
          <p className="foyer-voice">Bea</p><blockquote>{christmas ? '“I saw Mina’s matinee poster. I used to mend gloves with her mum before Christmas. Could we put a table by the chair this year?”' : '“I saw your poster. Mina’s mum taught me to darn a heel in that foyer. I’ve still got her needles. Could I put a mending table by the chair?”'}</blockquote>
          <fieldset className="foyer-editions" disabled={blocked}><legend>What will you print by closing?</legend>
            <label><input type="radio" name="foyer-edition" checked={edition === 'table'} onChange={() => chooseDraft('table')} /><span><strong>One table notice</strong><small>For the foyer table · {credits(offers.table.price)}</small></span></label>
            <label><input type="radio" name="foyer-edition" checked={edition === 'doors'} onChange={() => chooseDraft('doors')} /><span><strong>A print for each door</strong><small>For the cinema and knit shop · {credits(offers.doors.price)}</small></span></label>
          </fieldset>
          {edition === 'doors' && <label className="foyer-solo"><input type="checkbox" disabled={blocked} checked={solo} onChange={event => chooseDraft(event.currentTarget.checked ? 'doors-ada' : 'doors')} />Give both prints to Ada. Otherwise the makers share the work.</label>}
          {quote && <p className="foyer-terms" role="status">{quote.line}</p>}
          {choice && <button type="button" className="btn btn-primary" disabled={blocked || quote?.blocked} onClick={() => move(choice)}>Book {edition === 'doors' ? 'the two door prints' : 'the table notice'}</button>}
          <button className="foyer-link" type="button" disabled={blocked} onClick={() => move({ type: 'decline', requestId: visitId })}>Pass on Bea’s booking</button>
        </>}
        {!closed && !waitingMina && !waitingBea && <>
          <p className="foyer-voice">{press.voice}</p>
          <blockquote>“{press.words}”</blockquote>
          <p className="foyer-terms">{press.terms}</p>
          <button type="button" className="btn btn-primary" disabled={blocked} onClick={() => move({ type: 'runDay' })}>{press.hasOrder ? 'Run the press until closing' : 'Close the studio for today'}</button>
          {run.canUndo && <button type="button" className="foyer-link" disabled={blocked} onClick={() => { if (isCurrent()) { run.undo(); setError(null); } }}>Change the booking</button>}
        </>}
        {closed && <>
          <p className="foyer-voice">{ending.voice}</p>
          <blockquote>“{ending.words}”</blockquote>
          {receipt && !original && <p className="foyer-terms"><ReceiptLine receipt={receipt} /></p>}
          {!scene.visit && <p className="foyer-terms">{scene.poster?.status === 'missed' ? 'The matinee poster missed its deadline.' : 'No matinee poster went up.'} Bea did not come to the studio.</p>}
          {original && receipt && <section className="foyer-compare" aria-label="Your two bookings"><h2>Your two bookings</h2><dl>
            {[{ item: original, label: 'Previous visit' }, { item: receipt, label: 'This visit' }].map(({ item, label }) =>
              <div key={label}><dt>{label} · {editionName(item.edition)}</dt><dd><ReceiptLine receipt={item} /></dd></div>)}
          </dl></section>}
          {receipt && !blocked && <FoyerRevisit run={run} primary={!original} onRevisit={onRevisit} />}
          <button className={original || !receipt ? 'btn btn-primary' : 'btn'} type="button" disabled={stale} onClick={() => { if (meta.readOnly || isCurrent()) onContinue({ state, meta, history: run.history }); }}>Continue this season</button>
        </>}
        {meta.readOnly && <p>This is a shared replay. <button type="button" className="foyer-link" onClick={run.keepCopy}>Keep a playable copy</button></p>}
        {stale && <p role="alert">This season changed in another tab. Return to the title to open the latest save.</p>}
        {run.saved === 'unavailable' && <p role="status">This browser could not save this visit.</p>}
        {error && <p role="alert">{error}</p>}
      </section>
    </div>
  </main>;
}
