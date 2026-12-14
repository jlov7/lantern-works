import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { RULES } from '../../engine/rules';
import { CustomerPortrait } from '../atelier/AtelierWindow';
import { castName, credits, dayLabel } from '../format';
import { openRehearsal, rehearse, secondChances, type PressPlan } from '../game/oneMoreRun';
import { CampaignArtwork } from '../portfolio/Artwork';
import { clockLabel } from '../timeline';
import '../../styles/one-more-run.css';

const voices = {
  clem: '“That’s my sister by the door. Can you bring out her smile?”',
  zainab: '“I’ve put one rose aside for Mum. The rest need homes tonight.”',
  rosa: '“I saved the crooked buns for you. They catch more icing.”',
};

function when(minute: number) {
  const day = Math.floor((minute - 1) / RULES.minutesPerDay);
  return `${dayLabel(day)}, ${clockLabel(minute - day * RULES.minutesPerDay)}`;
}

function ShopClock({ at }: { at: number }) {
  const time = 9 * 60 + (at - 1) % RULES.minutesPerDay + 1;
  return <svg viewBox="-37 -37 74 74" aria-hidden="true" className="shop-clock">
    <circle r="35" fill="#59331f" cy="1.5" />
    <circle r="33.5" fill="#18372d" stroke="#c79753" strokeWidth="2" />
    <circle r="28.7" fill="#ffefc7" stroke="#a87032" strokeWidth="1.4" />
    <circle r="25.6" fill="none" stroke="#916a43" strokeWidth="1.8" strokeDasharray=".24 .76" pathLength="60" />
    {Array.from({ length: 12 }, (_, hour) => <path key={hour} d="M0 -27v4" stroke="#483722" strokeWidth={hour % 3 ? 1.6 : 3} transform={`rotate(${hour * 30})`} />)}
    <path fill="#1c392f" d="M0 -18 2.7 -7 1 5h-2L-2.7 -7z" transform={`rotate(${time / 2})`} />
    <path fill="#8b361e" d="M0 -24 1.5 -7 1.1 6h-2.2L-1.5 -7z" transform={`rotate(${time * 6})`} />
    <circle r="2.7" fill="#c79443" stroke="#5f3d21" />
  </svg>;
}

export default function OneMoreRun() {
  const [morning] = useState(openRehearsal);
  const [round, setRound] = useState(0);
  const [choice, setChoice] = useState<PressPlan | null>(null);
  const turn = secondChances[round]!;
  const forecasts = useMemo(() => turn.plans.map(plan => rehearse(morning, turn, plan)), [morning, turn]);
  const result = forecasts.find(attempt => attempt.plan === choice);
  const final = turn.customer === 'rosa';
  const featured = morning.jobs[round]!;
  const question = useRef<HTMLHeadingElement>(null);
  const verdict = useRef<HTMLHeadingElement>(null);
  const started = useRef(false);
  useEffect(() => { document.title = 'One more run - Lantern Works'; }, []);
  useLayoutEffect(() => {
    if (!started.current) return;
    const target = result ? verdict.current : question.current;
    target?.focus({ preventScroll: true });
    if (result) {
      const slip = target?.parentElement;
      slip?.scrollIntoView({ block: slip.offsetHeight > window.innerHeight ? 'start' : 'nearest' });
    }
    else {
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (target && target.getBoundingClientRect().bottom > window.innerHeight) target.scrollIntoView({ block: 'start' });
    }
  }, [result, round]);

  const options: Record<PressPlan, string> = {
    pass: 'Pass on Rosa’s order',
    take: final ? 'Regular crew' : 'Take Rosa’s order',
    temp: 'Temp',
    overtime: 'Overtime',
  };
  const bills: Partial<Record<PressPlan, string>> = {
    temp: `${credits(morning.temp)} now`,
    overtime: `${credits(morning.overtime)} at opening`,
  };
  const retry = final ? 'clem' : turn.customer;
  const retried = result?.prints.find(print => print.piece.castId === retry);
  const otherStart = !final && result ? forecasts.find(attempt => attempt !== result)?.prints.find(row => row.piece.castId === retry)?.start : undefined;
  const lead = retried?.start !== undefined && otherStart !== undefined ? otherStart - retried.start : 0;
  const missed = result?.prints.find(print => print.status === 'missed');
  const next = () => {
    setRound(final ? 0 : round + 1);
    setChoice(null);
  };

  return <main id="main" className="one-more-run">
    <header>
      <a href="?practice=decision">Back to practice</a>
      <p>Festival Week · Day 4</p>
    </header>
    <div className="rehearsal-title">
      <h1>One more run</h1><span>Rehearsal {round + 1} of {secondChances.length}</span>
    </div>
    <div className="rehearsal-stage">
      <figure>
        <div className="rehearsal-window">
          <div className="rehearsal-visitor"><CustomerPortrait castId={turn.customer} /></div>
          <div className="rehearsal-proof">
            <CampaignArtwork brief={featured.brief} launch={featured.launch} launches={featured.launches} />
          </div>
        </div>
        <figcaption>{voices[turn.customer]} <span>{castName(turn.customer)}</span></figcaption>
      </figure>
      <section className="rehearsal-slip" key={round} aria-labelledby="rehearsal-question">
        <h2 id="rehearsal-question" tabIndex={-1} ref={question}>{final ? 'Can you get all three out?' : turn.customer === 'clem' ? 'Keep the photograph on time' : 'Get the roses out tonight'}</h2>
        <p>{final ? 'Same morning. You’ve said yes to Rosa. This time all three prints need a second run.'
          : turn.customer === 'clem' ? 'Clem’s anniversary photo needs another run by tomorrow. Rosa offers ' + credits(morning.price) + ' for a cinnamon bun poster due tonight.'
            : 'Rewind. Only Zainab’s flower poster needs another run. Rosa is back with the same offer.'}</p>
        {final && <p className="rehearsal-hint">Overtime buys two hours today. Tomorrow new tasks take {RULES.staff.tiredPercent - 100}% longer.</p>}
        <details className="rehearsal-times">
          <summary>Compare redo start times</summary>
          <p>Who can start {castName(retry)}’s second run? The regular shift ends at {clockLabel(RULES.humanShift)}.</p>
          <dl>{forecasts.map(attempt => {
            const print = attempt.prints.find(row => row.piece.castId === retry)!;
            return <div key={attempt.plan}>
              <dt>{options[attempt.plan]}</dt>
              <dd>{print.start !== undefined && print.maker ? `${print.maker} · ${when(print.start)}` : 'No start before the deadline'}</dd>
            </div>;
          })}</dl>
        </details>
        <div className="rehearsal-choices">
          {turn.plans.map(plan => <button key={plan} type="button" aria-pressed={result?.plan === plan}
            onClick={() => {
              started.current = true;
              setChoice(plan);
            }}>{options[plan]}{bills[plan] && <span>{bills[plan]}</span>}</button>)}
        </div>
        {result && <div className="rehearsal-result" key={result.plan}>
          <h3 ref={verdict} tabIndex={-1} data-kept={result.kept}>{missed
            ? `${castName(missed.piece.castId)} misses the deadline`
            : final ? 'Three prints, three promises kept' : turn.customer === 'clem' ? 'In time for the anniversary' : 'Roses ready before closing'}</h3>
          {retried && <div className="rehearsal-margin">
            <ShopClock at={retried.delivered ?? retried.close} />
            <p>{retried.margin === null ? 'The crew is still finishing the original when the shift ends. Clem’s redo never starts.'
              : retried.margin < 0 ? `${retried.maker} still has ${-retried.margin} minutes of work left at ${clockLabel(RULES.humanShift)}.`
                : `${retried.maker} finishes with ${retried.margin} minutes to spare.`}
              {lead > 0 && <> The redo starts {lead} minutes earlier {result.plan === 'take' ? 'with' : 'without'} Rosa’s order.</>}
            </p>
          </div>}
          <ul aria-label="Forecast deliveries">
            {result.prints.map(({ piece, delivered, status }) => <li key={piece.jobId}>
              <strong>{castName(piece.castId)}</strong>
              <span>{status === 'passed' ? 'Order declined' : delivered ? when(delivered) : 'Late'}</span>
            </li>)}
          </ul>
          <p>Forecast cash after {dayLabel(result.day)} <strong>{credits(result.cash)}</strong></p>
          {result.kept ? <>
            {final && <div className="rehearsal-note">
              <CampaignArtwork brief={morning.jobs[0]!.brief} />
              <p>“We had six chairs on opening night. I’m saving the seventh for you.” <span>Clem</span></p>
            </div>}
            <button className="btn btn-primary" onClick={next} type="button">{final ? 'Play again' : round === 0 ? 'Rewind for Zainab' : 'Try all three'}</button>
            {final && <a className="rehearsal-story" href="?opening=promise">Print Clem’s first poster</a>}
          </> : <p className="rehearsal-hint">Try another choice above. The morning starts over each time.</p>}
        </div>}
      </section>
    </div>
    <footer>Try the same morning three ways. Your saved studio stays as you left it.</footer>
  </main>;
}
