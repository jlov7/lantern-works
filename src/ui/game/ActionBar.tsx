// The current decision: opening the morning, playing the day, reviewing its evening or approving a proof.
import { memo, useEffect, useRef, type JSX } from 'react';
import { RULES } from '../../engine/rules';
import { credits, dayLabel } from '../format';
import { clockLabel } from '../timeline';
import { useClock, type Playback } from './clock';
import { Coach } from './Guide';

const DAY = RULES.minutesPerDay;

interface Props {
  planning?: boolean;
  proofDecision?: { reviewing: boolean; blocked: boolean; invalid: boolean; onReturn: () => void };
  place: 'window' | 'work' | 'studio';
  onPlace: (place: 'window' | 'work' | 'studio') => void;
  onReview: () => void;
  onReviewReplies?: () => void;
  day: number;
  finished: boolean;
  play: Playback | null;
  canUndo: boolean;
  onUndo: () => void;
  onOpen: () => void;
  onNext: () => void;
  /** What opening now brings by tonight if nothing needs redoing. */
  outlook: { delivered: number; earned: number; missed: number; running: number; leaving: number; buyersLeaving: number; fitLeaving: number; fitValue: number; haggling: number; regularsLeaving: string[] } | null;
  /** This morning's street news still needs an answer: the shop opens once it has one. */
  newsWaiting: boolean;
  /** Neighbours who named their own price and still need an answer before the shop opens. */
  haggling: number;
}

function Playing({ play }: { play: Playback }): JSX.Element {
  const { clock } = play;
  const t = useClock(clock, (c) => Math.floor(c.t));
  const paused = useClock(clock, (c) => c.paused);
  const held = useClock(clock, (c) => c.held);
  const offset = t - clock.start;
  return (
    <div className="playbar" role="group" aria-label="Day playback">
      <span className="clock" aria-hidden="true">
        {clockLabel(offset)}
      </span>
      <div className="playbar-track" aria-hidden="true">
        <div style={{ width: `${(offset / DAY) * 100}%` }} />
      </div>
      {held ? (
        <span className="small playbar-held">The day waits for your answer.</span>
      ) : (
        <>
          <button type="button" className="btn btn-small btn-quiet" onClick={() => clock.pause(!paused)} aria-keyshortcuts="Space">
            {paused ? 'Resume' : 'Pause'}
          </button>
          {paused && (
            <button type="button" className="btn btn-small" onClick={() => clock.stepHour()}>
              Next hour
            </button>
          )}
          <button type="button" className="btn btn-small" onClick={() => clock.skip()} aria-keyshortcuts="S">
            Skip to evening
          </button>
        </>
      )}
    </div>
  );
}

export const ActionBar = memo(function ActionBar({ place, onPlace, onReview, onReviewReplies, day, finished, play, canUndo, onUndo, onOpen, onNext, outlook, newsWaiting, haggling, planning = false, proofDecision }: Props): JSX.Element | null {
  const done = useClock(play?.clock ?? null, (c) => c.done);
  const next = useRef<HTMLButtonElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const evening = play !== null && done;
  const hasPlaces = !proofDecision;
  // The page keeps room for the bar at its real height, so the last cards can always scroll clear of it.
  useEffect(() => {
    const el = bar.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const places = el.querySelector<HTMLElement>('.place-nav');
    const measure = () => {
      const height = Math.ceil(el.getBoundingClientRect().height);
      const shortMorning = !evening && window.innerHeight <= 580;
      const flowing = shortMorning || height > window.innerHeight / 3;
      if (el.dataset.flowing !== String(flowing)) el.dataset.flowing = String(flowing);
      const fixedHeight = shortMorning && places ? Math.ceil(places.getBoundingClientRect().height) : 0;
      const inset = flowing ? fixedHeight : height;
      const style = document.documentElement.style;
      if (style.getPropertyValue('--actionbar-h') !== `${inset}px`) style.setProperty('--actionbar-h', `${inset}px`);
      const action = document.activeElement;
      if (!action?.matches('[data-clear-dock]')) return;
      const { top, bottom } = action.getBoundingClientRect();
      if (top < 0 || bottom > window.innerHeight - inset) {
        action.scrollIntoView({ block: 'center', behavior: 'instant' });
      }
    };
    // Focus can arrive before ResizeObserver reserves space for a larger dock.
    const onFocus = (event: FocusEvent) => {
      if (event.target instanceof Element && event.target.matches('[data-clear-dock]')) measure();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    if (places) observer.observe(places);
    window.addEventListener('resize', measure);
    document.addEventListener('focusin', onFocus);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      document.removeEventListener('focusin', onFocus);
      document.documentElement.style.removeProperty('--actionbar-h');
    };
  }, [evening, hasPlaces]);
  // The evening's way on gets focus, so keyboard and screen-reader players land on it.
  useEffect(() => {
    if (evening) next.current?.focus({ preventScroll: true });
  }, [evening]);

  const regulars = outlook?.regularsLeaving ?? [];
  const reviewWaiting = !newsWaiting && (!!outlook?.fitLeaving || regulars.length > 0);
  const review = onReview;

  if (finished && !play) return null;
  return (
    <div ref={bar} className="actionbar workspace-dock" data-evening={evening || undefined} role="region" aria-label="Day controls">
      <Coach step={2} className="coach-up" />
      {!play && !proofDecision && newsWaiting && <p className="small outlook news-waiting" id="news-waiting">Answer the street news first.</p>}
      {!play && !proofDecision && !newsWaiting && haggling > 0 && (
        <p className="small outlook news-waiting" id="haggle-waiting">
          {haggling === 1 ? '1 neighbour named their own price' : `${haggling} neighbours named their own price`} at the window. Take any you want first: opening the shop turns the rest down.
        </p>
      )}
      {!play && !proofDecision && !newsWaiting && regulars.length > 0 && <p className="small outlook news-waiting" id="regulars-waiting">Opening now loses {regulars.length === 1 ? 'a regular' : `${regulars.length} regulars`} over unanswered new orders: {regulars.join(', ')}. They will not return.</p>}
      <div className="actionbar-row">
        {play && !done ? (
          <Playing play={play} />
        ) : evening ? (
          <button ref={next} type="button" className="btn btn-primary btn-open" onClick={onNext} aria-keyshortcuts="Enter">
            {finished ? 'See how the season went' : "Review tomorrow's window"}
          </button>
        ) : (
          <>
            <button type="button" className="btn btn-quiet" onClick={onUndo} disabled={!canUndo}>
              Undo
            </button>
            {proofDecision ? proofDecision.blocked ? <button type="button" className="btn btn-primary" onClick={proofDecision.onReturn}>Return to customers</button> : <button type="submit" form="project-proof-decision" className="btn btn-primary" disabled={planning || proofDecision.invalid}>{proofDecision.reviewing ? 'Book this proof' : 'Review proof & promise'}</button> : <>
            {(newsWaiting || reviewWaiting) && <button type="button" className="btn btn-primary btn-review" onClick={review}>{newsWaiting ? 'Answer street news' : 'Review waiting buyers'}</button>}
            {!newsWaiting && onReviewReplies && <button type="button" className="btn btn-small btn-reply" disabled={planning} onClick={event => { event.currentTarget.focus(); onReviewReplies(); }}>Review replies</button>}
            <button type="button" className={`btn btn-open${newsWaiting || reviewWaiting ? '' : ' btn-primary'}`} onClick={onOpen} disabled={planning} aria-keyshortcuts="Space" aria-describedby={newsWaiting ? 'news-waiting' : [haggling ? 'haggle-waiting' : '', regulars.length ? 'regulars-waiting' : '', outlook ? 'outlook' : ''].filter(Boolean).join(' ') || undefined}>
              <span>Open <span className="open-words">the shop for </span>{dayLabel(day)}</span>
              {haggling > 0 && !newsWaiting && <span className="open-sub"><span className="vh">, </span>turning down {haggling === 1 ? '1 price offer' : `${haggling} price offers`}</span>}
              {!haggling && !newsWaiting && outlook && outlook.fitLeaving > 0 && <span className="open-sub"><span className="vh">, </span>turning away {outlook.fitLeaving} buyer{outlook.fitLeaving === 1 ? '' : 's'} who fit ({credits(outlook.fitValue)})</span>}
            </button>
            </>}
          </>
        )}
      </div>
      {hasPlaces && <nav className="place-nav" aria-label="Game places">{(['window', 'work', 'studio'] as const).map(destination => <button key={destination} type="button" className="btn" aria-current={place === destination ? 'page' : undefined} onClick={() => onPlace(destination)}>{destination === 'window' ? 'Window' : destination === 'work' ? 'Work' : 'Studio'}</button>)}</nav>}
    </div>
  );
});
