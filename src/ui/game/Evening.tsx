// The evening card: one sentence, three numbers, the race with the ghost studios, and at most two notes you can act on.
import { memo, useMemo, type CSSProperties, type JSX, type ReactNode } from 'react';
import { RULES } from '../../engine/rules';
import { medalParFor, servedByDay, summarize } from '../../engine/selectors';
import { castName, credits, dayLabel, pct, signed } from '../format';
import { type Playback } from './clock';
import { LogList } from './DayLog';
import { dayUtil, eveningFacts, noteOf, goalMoved, insightsFor, overtaken, paceLine, prepFor, regularLoss, type InsightAction } from './eveningFacts';
import type { Command, CompanyState, ProjectId } from '../../engine/types';
import type { Opens } from './firstSeason';
import { logLines } from './log';
import { Coach } from './Guide';
import { GHOSTS } from '../../engine/policies';
import { GHOST_IDS, type GhostId, type GhostResult } from '../screens/ghosts';
import { eveningCommissionAftermath, eveningCommissionPayoffs } from './commissionPayoff';
import { CommissionPayoff } from '../portfolio/CommissionPayoff';
import { PrintKeepsake } from '../portfolio/PrintKeepsake';
import { printKeepsake } from './printKeepsake';
import { CampaignArtwork } from '../portfolio/Artwork';
import { artifactLabel, portfolioAt } from './portfolio';
import { fillFraction } from './fill';
import { hasAuthorshipRules } from '../../engine/versions';
import { closingDispatch } from './closingDispatch';
import { ClosingWindow } from './ClosingWindow';
import { PromiseComparison } from './PromiseComparison';
import { GatheringComparison } from './GatheringComparison';
import { nightCalendar } from '../../engine/projects';
import { PromiseRevisit } from './PromiseRevisit';
import type { RunInitial, RunMeta } from '../useRun';

const DAY = RULES.minutesPerDay;


// Notes shown each evening, per street and seed, so a note that hasn't changed since yesterday stays quiet.
const shownNotes = new Map<string, string[]>();

const GHOST_LABEL = (id: GhostId) => GHOSTS[id].label;

interface Props {
  play: Playback;
  /** The studio now, with any moves made since the day closed: a move taken from this card shows as done. */
  live: CompanyState;
  /** The ghost studios on this street, or null while they are still being worked out. */
  ghosts: Record<GhostId, GhostResult> | null;
  reducedMotion: boolean;
  christmas?: boolean;
  onAction: (a: InsightAction) => void;
  onHourByHour: () => void;
  onInvitation?: (id: ProjectId) => void;
  /** Whether Noor can still be hired, from the live state: once hired from this card, its button says so. */
  canHire: boolean;
  /** Apply one move for tomorrow; the morning is already open below. */
  onPrep: (c: Command) => void;
  /** First season: moves for systems not open yet tomorrow are left out. */
  opens: Opens;
  /** More for the folded day in full, from the morning below (the season's running tally). */
  extra?: ReactNode;
  meta: RunMeta;
  onRevisit?: (run: RunInitial) => void;
}

export const Evening = memo(function Evening({ play, live, ghosts, reducedMotion, christmas, onAction, onHourByHour, onInvitation, canHire, onPrep, opens, extra, meta, onRevisit }: Props): JSX.Element {
  const { before, after } = play;
  const f = eveningFacts(play);
  const day = f.day;
  const payoffs = useMemo(() => eveningCommissionPayoffs(after, day, Math.min(after.minute, (day + 1) * DAY)), [after, day]);
  const hasPayoffs = payoffs.length > 0;
  const { dispatches, prints, deadline, visit } = useMemo(() => {
    const closing = hasAuthorshipRules(after.rulesVersion) ? closingDispatch(after, day) : [];
    const minute = Math.min(after.minute, (day + 1) * DAY);
    const portfolio = portfolioAt(after, minute);
    const pair = printKeepsake(after, portfolio, minute);
    const visit = pair?.second.day === day ? pair : null;
    const delivered = portfolio.filter(piece => piece.day === day && piece !== visit?.second);
    if (!payoffs.length) {
      return { visit, dispatches: closing, prints: delivered.slice(-3).filter(piece => !closing.some(dispatch => dispatch.piece.jobId === piece.jobId)) };
    }
    // The commission remains the focal scene. Keep a separate same-day promise and the other ordinary prints available.
    const pictured = new Set(payoffs.flatMap(payoff => payoff.pieces.map(piece => piece.jobId)));
    const ordinary = delivered.filter(piece => !piece.brief.project && !pictured.has(piece.jobId)
      && !closing.some(dispatch => dispatch.outcome === 'repaired' && dispatch.piece.jobId === piece.jobId));
    const dueToday = new Set(after.jobs.filter(job => job.dueAt === (day + 1) * DAY).map(job => job.id));
    const deadline = ordinary.findLast(piece => dueToday.has(piece.jobId));
    const others = ordinary.filter(piece => piece.jobId !== deadline?.jobId).slice(deadline ? -2 : -3);
    return {
      visit,
      dispatches: closing.filter(({ piece, outcome }) => piece.deliveredAt === null || outcome === 'repaired'),
      deadline,
      prints: deadline ? [deadline, ...others] : others,
    };
  }, [after, day, payoffs]);
  const missed = dispatches.find(dispatch => dispatch.outcome === 'missed' || dispatch.outcome === 'refunded_horizon');
  const repaired = christmas && after.relationshipMemory?.find(memory => memory.kind === 'amends-kept' && memory.day === day
    && !dispatches.some(dispatch => dispatch.outcome === 'repaired' && dispatch.piece.castId === memory.castId));
  const firstPrint = christmas && dispatches.find(dispatch => dispatch.outcome === 'first')?.piece;
  const comparedPromise = meta.branchPromise?.day === f.day ? meta.branchPromise : undefined;
  const printsInDetail = (visit || hasPayoffs || dispatches.length > 0) && prints.length > 0;
  const printRail = prints.length > 0 && (
    <ul className="evening-prints" aria-label={printsInDetail ? 'Other prints delivered today' : 'Latest prints delivered today'} role="list">
      {prints.map(piece => (
        <li key={piece.jobId} data-delivered-print={piece.jobId}>
          <figure>
            <CampaignArtwork brief={piece.brief} launch={piece.launch} launches={piece.launches} miniature />
            <figcaption>{artifactLabel(piece.brief, piece.launch)}</figcaption>
          </figure>
        </li>
      ))}
    </ul>
  );
  const aftermath = eveningCommissionAftermath(after, f.day);
  const you = servedByDay(after)[f.day] ?? 0;
  const util = dayUtil(before, after);
  const today = (kind: string) => after.journal.filter((e) => e.day === f.day && e.kind === kind).reduce((a, e) => a + e.cash, 0);
  const running = today('wages') + today('shop') + today('ai');
  const refunds = today('refund') + today('fee');
  // Earned so far less every cost so far: the number that shows whether the studio is paying its way.
  const profit = summarize(after).operatingResult;

  const key = `${after.config.scenarioId}|${after.config.seed}`;
  const all = insightsFor(before, after, f.day, f.missed);
  const lost = regularLoss(after, f.day);
  const yesterday = shownNotes.get(`${key}|${f.day - 1}`) ?? [];
  // With the next morning open below, one note is enough: the evening above it stays a headline, not a report.
  const fresh = all.filter((n) => n.text !== lost && !yesterday.includes(n.text));
  // The evening ends on a choice: one move for tomorrow aimed at what today lost, or carry on as you are.
  const preps = prepFor(before, after, f.day).filter((p) => !(opens && ((p.command.type === 'flyers' && after.day < opens.flyers) || (p.command.type === 'buy' && after.day < opens.upgrades))));
  const covered = (a: InsightAction) => preps.length > 0 && (a === 'hire' || a === 'studio');
  // Above the next morning, one thing to act on: the prep moves when there are any, otherwise one note. A street that
  // changes tomorrow always says so.
  const notes = after.finished ? fresh.slice(0, 2) : preps.length ? fresh.filter((n) => n.text.startsWith('Tomorrow the street changes')).slice(0, 1) : fresh.slice(0, 1);
  // Moves made since the day closed (Undo takes them back, and the button returns).
  const since = live.commands.slice(after.commands.length).map((c) => JSON.stringify(c));
  shownNotes.set(`${key}|${f.day}`, notes.map((n) => n.text));

  const race = [{ id: 'you', label: 'You', n: you }, ...GHOST_IDS.map((id) => ({ id, label: GHOST_LABEL(id), n: ghosts?.[id].served[f.day] ?? 0 }))];
  const top = Math.max(1, ...race.map((r) => r.n));
  const par = medalParFor(after);
  const passed = ghosts ? overtaken(servedByDay(after), GHOST_IDS.map((id) => ({ label: GHOST_LABEL(id), served: ghosts[id].served })), f.day) : [];
  const goal = goalMoved(before, after);
  // The rivals' race and the money's small print: on screen on the season's last evening, folded into the day in
  // full while the next morning waits below, so the evening above it stays short.
  const extras = (
    <>
      {/* Only when the two figures could look contradictory: cash down on a day that earned, or the first evening. */}
      {(f.day === 0 || (f.cashChange < 0 && f.earned > 0)) && (
        <p className="small cash-why">
          Pay up front counts as earned once it ships. Today: {signed(today('receipt'))} paid, {signed(running)} running costs
          {refunds ? `, ${signed(refunds)} refunds and fees` : ''}
          {f.cashChange - today('receipt') - running - refunds ? `, ${signed(f.cashChange - today('receipt') - running - refunds)} other` : ''}.
        </p>
      )}
      {!after.config.continuation && <div className="race">
        <p className="race-title small">
          <span aria-hidden="true">{ghosts ? 'Served so far on this street' : 'Working out the other studios on this street...'}</span>
          <span className="vh">
            {ghosts ? `Neighbours served so far on this street: you ${you}, ${GHOST_IDS.map((id) => `${GHOST_LABEL(id)} ${ghosts[id].served[f.day] ?? 0}`).join(', ')}.` : 'Working out the other studios on this street.'}
          </span>
        </p>
        {/* Always one row per studio, so nothing below moves when the ghosts arrive. */}
        <ul className="race-bars" aria-hidden="true">
          {race.map((r) => (
            <li key={r.id} className={r.id === 'you' ? 'is-you' : ''}>
              <span className="race-name">{r.label}</span>
              <span className="race-bar" style={{ '--fill': r.id === 'you' || ghosts ? fillFraction(r.n, top) : 0 } as CSSProperties} />
              <span className="race-n">{r.id === 'you' || ghosts ? r.n : ''}</span>
            </li>
          ))}
        </ul>
      </div>}
    </>
  );
  const moment = f.first ?? (passed.length ? `You passed ${passed.join(' and ')} today, counting neighbours served.` : null);
  // The money and a lost regular stay beside today's delivery result; chatter and the race fold away.
  const brief = !after.finished;
  const stats = (
    <dl className="evening-stats">
      <div className="hero">
        <dt>Earned today</dt>
        <dd>{credits(f.earned)}</dd>
      </div>
      <div>
        <dt>Running costs today</dt>
        <dd>{credits(-running)}</dd>
      </div>
      <div>
        <dt>Profit so far</dt>
        <dd className={profit < 0 ? 'neg' : ''}>{signed(profit)}</dd>
      </div>
    </dl>
  );
  const note = visit ? noteOf(after, day, visit.second.jobId) : f.note;
  const lead = lost ?? moment ?? note;

  return (
    <section className="evening" aria-labelledby="evening-h">
      <header className="evening-opening" data-prints={!printsInDetail && prints.length || undefined}>
        <div>
          <h2 id="evening-h" tabIndex={-1}>
            {dayLabel(f.day)}, evening{after.finished ? ', season over' : ''}
          </h2>
          {visit?.place === 'school' && <PrintKeepsake visit={visit} />}
          {payoffs.map(payoff => (
            <CommissionPayoff key={payoff.id} payoff={payoff} onInvitation={onInvitation}>
              {visit?.place === 'jazz' && visit.second.contractId === payoff.id && <PrintKeepsake visit={visit} />}
            </CommissionPayoff>
          ))}
          {deadline && <p className="small">Also delivered on time today: {artifactLabel(deadline.brief, deadline.launch)}.</p>}
          {dispatches.length > 0 && <ClosingWindow dispatches={dispatches} />}
          {comparedPromise && meta.parentId && <PromiseComparison state={after} target={comparedPromise} parentId={meta.parentId} />}
          {meta.branchCommission?.projectId === 'lantern-night' && meta.parentId && day === nightCalendar(after).day && <GatheringComparison state={after} parentId={meta.parentId} commandCount={meta.branchCommission.commandCount} />}
          {missed && onRevisit && !comparedPromise && <PromiseRevisit key={missed.piece.jobId} state={after} piece={missed.piece} day={f.day} meta={meta} onRevisit={onRevisit} />}
          {repaired ? <p className="christmas-story">You finished {castName(repaired.castId)}’s repair. As you close for the night, there’s something of theirs in the light again.</p> : firstPrint && <p className="christmas-story">You leave {castName(firstPrint.castId)}’s print facing the street so people can see it by the Christmas lights.</p>}
          <p className="evening-sentence">{f.sentence}</p>
        </div>
        {!printsInDetail && printRail}
      </header>
      {aftermath && <div className="evening-aftermath"><p className="evening-note">{aftermath}</p><p className="small">A composition you made can become a pattern for another season. You choose which work to keep.</p><button type="button" className="btn btn-small btn-paper" onClick={() => onAction('patterns')}>Visit the pattern shelf</button></div>}
      {!brief && <p className="evening-chatter">{f.chatter}</p>}
      {brief ? lead && <p className={!lost && moment ? 'evening-first' : 'evening-note'}>{lead}</p> : moment && <p className="evening-first">{moment}</p>}
      {!brief && lost && <p className="evening-note">{lost}</p>}
      {!brief && note && <p className="evening-note">{note}</p>}
      {/* Paid capacity that sat idle, the evening it happens: the panel found players paying for a desk at 10%. */}
      {util.ai !== null && util.ai < 0.5 && today('ai') < 0 && (
        <p className="small idle-line">
          The AI desk was busy {pct(util.ai)} of its hours today, for {credits(-today('ai'))}.
        </p>
      )}
      {!brief && goal && <p className="evening-note evening-goal">{goal}</p>}
      {stats}
      {after.unearned > 0 && <p className="small cash-why">Customers have paid {credits(after.unearned)} for work you still owe.</p>}
      {after.finished && extras}
      {notes.map((n) => (
        <div key={n.text} className="insight">
          <p>{n.text}</p>
          {!after.finished &&
            !covered(n.action) &&
            (n.action === 'hire' && !canHire ? (
              <p className="small insight-done">Hired.</p>
            ) : (
              <button type="button" className="btn btn-small btn-paper" onClick={() => onAction(n.action)}>
                {n.verb}
              </button>
            ))}
        </div>
      ))}
      {preps.length > 0 && !after.finished && (
        <div className="prep">
          <p className="prep-head">
            <strong>Before you open {dayLabel(after.day)}</strong> (or change nothing):
          </p>
          <ul>
            {preps.map((p) => (
              <li key={p.label}>
                {since.includes(JSON.stringify(p.command)) ? (
                  <p className="small insight-done">Done: {p.label}.</p>
                ) : (
                  <button type="button" className="btn btn-small btn-paper" onClick={() => onPrep(p.command)}>
                    {p.label}
                  </button>
                )}
                <span className="small">{p.why}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Coach step={3} manual />
      <details className="evening-more">
        <summary>{printsInDetail ? 'The day in full, including other prints' : after.finished ? 'The day in full' : 'The day in full: the money, the street race, the log'}</summary>
        {printsInDetail && printRail}
        {brief && (
          <>
            {par && f.day > 0 && <p className="small medal-pace">{paceLine(you, f.day, par)}</p>}
            <p className="evening-chatter">{f.chatter}</p>
            {lost && moment && <p className="evening-first">{moment}</p>}
            {(moment || lost) && note && <p className="evening-note">{note}</p>}
            {goal && <p className="evening-note evening-goal">{goal}</p>}
            {extras}
          </>
        )}
        {extra}
        <p className="small">
          Cash change today {signed(f.cashChange)}.{' '}
          Paid up front {signed(today('receipt'))}, running costs {signed(running)}
          {refunds ? `, refunds and fees ${signed(refunds)}` : ''}. Earned means delivered; the rest is still owed.
        </p>
        <p className="small">
          People were busy {pct(util.people)} of their hours{util.ai === null ? '.' : `; the AI desk ${pct(util.ai)}.`}
        </p>
        <LogList lines={logLines(after, f.day, before.minute + DAY)} full />
        {reducedMotion && (
          <button type="button" className="btn btn-small btn-paper" onClick={onHourByHour}>
            Step through the day hour by hour
          </button>
        )}
      </details>
    </section>
  );
});
