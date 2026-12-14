import { useEffect, useRef, useState } from 'react';
import { RULES } from '../../engine/rules';
import { reactionFor } from '../../engine/sim';
import type { Command } from '../../engine/types';
import { castName, credits } from '../format';
import { capacityCost } from '../game/capacityCosts';
import { FESTIVAL_CASE, festivalCaseSave, festivalCustomers, festivalDeadlineDay, festivalMorning, festivalResult, festivalSavedReceipt } from '../game/festivalPromises';
import { briefFor } from '../game/portfolio';
import { hasSavedPosition, loadRuns, newRunId } from '../persist';
import { CampaignArtwork } from '../portfolio/Artwork';
import { clockLabel } from '../timeline';
import { useRun, type RunInitial } from '../useRun';

function fresh(parentId?: string): RunInitial {
  return { state: festivalMorning(), meta: { label: FESTIVAL_CASE, id: newRunId(), ...(parentId ? { parentId, branchDay: 6 } : {}) } };
}

function resume(): RunInitial | null {
  const pinned = new URLSearchParams(location.search).get('run');
  for (const saved of loadRuns()) {
    if (pinned && saved.id !== pinned) continue;
    const state = festivalCaseSave(saved);
    if (state) return { state, meta: { id: saved.id, label: saved.label, parentId: saved.parentId, branchDay: saved.branchDay, fullStudio: saved.fullStudio } };
  }
  return pinned ? null : fresh();
}

type Receipt = NonNullable<ReturnType<typeof festivalResult>>;

function BookedOutcome({ result }: { result: Receipt }) {
  const first = result.first ? castName(result.first) : '';
  const outcomes = result.jobs.map(row => `${castName(row.customer.castId)} ${row.piece ? 'delivered' : row.job ? 'missed' : 'passed'}`);
  return <p>{first} first · {result.overtime ? 'overtime' : 'regular hours'}<br />
    {outcomes.join(' · ')} · {credits(result.cash)} in the till</p>;
}

export default function FestivalPromises() {
  const [initial, setInitial] = useState(resume);
  useEffect(() => {
    if (!initial) return;
    const url = new URL(location.href);
    url.searchParams.set('run', initial.meta.id);
    history.replaceState(history.state, '', url);
  }, [initial]);
  if (!initial) return <main className="title decision-practice" id="main"><h1>Two promises</h1>
    <p>This booking has moved beyond the rehearsal or its save is unavailable.</p>
    <button className="btn" type="button" onClick={() => setInitial(fresh())}>Start a fresh Day 7 booking</button>
    <a className="btn btn-quiet" href="?practice=decision">Back to decision practice</a></main>;
  return <Booking key={initial.meta.id} initial={initial} onReplay={setInitial} />;
}

function Booking({ initial, onReplay }: { initial: RunInitial; onReplay: (value: RunInitial) => void }) {
  const run = useRun(initial);
  const { state, meta } = run;
  const [error, setError] = useState<string | null>(null);
  const [changedElsewhere, setChangedElsewhere] = useState(false);
  const [original] = useState(() => {
    const saved = meta.parentId && loadRuns().find(s => s.id === meta.parentId);
    return saved ? festivalSavedReceipt(saved) : null;
  });
  useEffect(() => { document.title = 'Two promises · Festival Week'; }, []);
  const neighbours = festivalCustomers.map(id => state.requests.find(r => r.id === id)!);
  const waiting = neighbours.filter(r => r.status === 'waiting');
  const overtime = state.overtimeDays.includes(6);
  const cost = state.day === 6 && !overtime ? capacityCost(state, 'overtime').total : null;
  const result = festivalResult(state);
  const question = useRef<HTMLHeadingElement>(null);
  const stage = result ? 'receipt' : waiting.length === 0 ? 'deadline' : waiting.length === 1 ? 'second' : 'first';
  useEffect(() => { question.current?.focus(); }, [stage]);
  const stale = changedElsewhere || run.saved === 'stale';
  function current() {
    if (stale) return false;
    try {
      if (run.saved !== 'saved' || hasSavedPosition(meta.id, run.current())) return true;
    } catch { return true; }
    setChangedElsewhere(true);
    return false;
  }
  function move(command: Command) {
    if (!current()) return false;
    const problem = run.apply(command);
    setError(problem);
    return !problem;
  }
  function runToDeadline() {
    for (let d = run.current().day; d < festivalDeadlineDay; d++) if (!move({ type: 'runDay' })) break;
  }
  return <main className="title decision-practice festival-promises" id="main">
    <a className="btn btn-quiet" href="?practice=decision">Back to decision practice</a>
    <header><p className="practice-street">Festival Week · {result ? 'Day 9, after closing' : `Day ${state.day + 1}`}</p>
      <h1>Two promises</h1><p>{result ? 'The prints that left your studio by the deadline.' : 'Saoirse came back after you missed her perfume poster. Lorna has a visiting potter on the bill. Both want a print by Day 9.'}</p></header>
    {!result && <>
      <section className="practice-card" aria-label="Festival bookings">
        <h2 ref={question} tabIndex={-1}>{waiting.length === 2 ? 'Who gets booked first?' : waiting.length === 1 ? 'Will you take the other booking?' : 'The orders are in'}</h2>
        {waiting.length === 2 && <p>Zainab’s flower stand and Rory’s popcorn cart already have work due tonight. The order you write in the book can change whose print gets made.</p>}
        <ul className="practice-plans">{neighbours.map(req => {
          const reaction = reactionFor(state, req);
          if (reaction.kind !== 'buy') return null;
          const who = castName(req.castId);
          return <li className="practice-plan" key={req.id}><h3>{who}</h3><p>{briefFor(req).headline}</p>
            <p>{req.source === 'amends' ? 'A free replacement for the missed print.' : `${credits(reaction.price)} up front. Refund and a ${credits(Math.floor(reaction.price * RULES.missedFeePercent / 100))} fee if late.`}</p>
            {req.status === 'waiting' ? <><button className="btn" type="button" disabled={stale} onClick={() => move({ type: 'accept', requestId: req.id })}>Book {who}{waiting.length === 2 ? ' first' : ''}</button>
              {waiting.length === 1 && <button className="btn btn-quiet" type="button" disabled={stale} onClick={() => move({ type: 'decline', requestId: req.id })}>Pass on {who}</button>}</>
              : <strong>{req.status === 'accepted' ? 'Booked' : 'Passed'}</strong>}</li>;
        })}</ul>
        {overtime ? <p>Overtime booked for Day 7. Tomorrow’s shift runs slower.</p>
          : cost !== null && <button type="button" className="btn btn-quiet" disabled={stale} onClick={() => move({ type: 'overtime' })}>Book Day 7 overtime · {credits(cost)}</button>}
        {cost !== null && <p>The crew can stay until 5 today. They work {RULES.staff.tiredPercent - 100}% slower tomorrow and cannot stay late again tomorrow.</p>}
      </section>
      {waiting.length === 0 && <section className="practice-card"><p>The studio will work these orders through Day 9, taking no new bookings and using the usual answers to street news.</p>
        <button type="button" className="btn btn-primary" disabled={stale} onClick={runToDeadline}>Run to the Day 9 deadline</button></section>}
    </>}
    {result && <>
      <section className="practice-card" aria-label="Print receipts"><h2 ref={question} tabIndex={-1}>At the deadline</h2>
        <ul className="practice-plans">{result.jobs.map(row => <li className="practice-plan" key={row.customer.id}><h3>{castName(row.customer.castId)}</h3>
          {row.piece ? <figure data-job={row.job!.id}><CampaignArtwork brief={row.piece.brief} launch={row.piece.launch} launches={row.piece.launches} />
            <figcaption>{row.piece.brief.headline} · Day {row.piece.day! + 1}, {clockLabel(row.piece.deliveredAt! - row.piece.day! * RULES.minutesPerDay)}</figcaption></figure>
            : <p>{row.job ? 'Missed the deadline. No print delivered.' : 'You passed on this booking.'}</p>}
          {row.job && <p>{credits(row.earned)} earned · {credits(row.refund)} refunded · {credits(row.fee)} fee</p>}</li>)}</ul>
        <p><strong>{credits(result.cash)} in the till.</strong> Other missed promises: {result.others.map(j => castName(j.castId)).join(', ') || 'none'}.</p>
      </section>
      {original && <section className="practice-compare" aria-label="Your two runs"><h2>Your two runs</h2><h3>Original booking</h3><BookedOutcome result={original}/><h3>This booking</h3><BookedOutcome result={result}/></section>}
      {run.saved === 'saved' && <button type="button" className="btn btn-primary" disabled={stale} onClick={() => { if (current()) onReplay(fresh(meta.parentId ?? meta.id)); }}>Replay the Day 7 bookings</button>}
    </>}
    {run.saved === 'saved' && !stale && <a className="btn btn-quiet" href={`./#studio=${encodeURIComponent(meta.id)}`}>Open this season in the full studio</a>}
    {stale && <p role="alert">Another tab changed this season. Reload to return to its saved position.</p>}
    {run.saved === 'unavailable' && <p role="status">This browser could not save these bookings.</p>}
    {error && <p role="alert">{error}</p>}
  </main>;
}
