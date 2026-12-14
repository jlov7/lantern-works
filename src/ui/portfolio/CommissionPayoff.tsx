import { useId, useState, type ReactNode } from 'react';
import { useReducedMotion } from '../useReducedMotion';
import type { CommissionPayoff as Payoff } from '../game/commissionPayoff';
import type { WorkPiece } from '../game/portfolio';
import type { ProjectId } from '../../engine/types';
import { CustomerPortrait } from '../atelier/AtelierWindow';
import { artifactLabel } from '../game/portfolio';
import { CampaignArtwork } from './Artwork';
import { PrintLift } from './PrintLift';
import courtyardPlate from '../neighbourhood/assets/courtyard.webp';
import openStudioPlate from '../neighbourhood/assets/open-studios.webp';
import bakeryPlate from '../neighbourhood/assets/bakery.webp';
import jazzPlate from '../neighbourhood/assets/jazz.webp';
import studioPlate from '../atelier/assets/window.webp';
import '../../styles/commission-payoff.css';
import '../../styles/commission-response.css';
import '../../styles/neighbourhood.css';

const cream = '#f4e6c9', green = '#35534b', dark = '#203b36', amber = '#e8af52', timber = '#a9784c';

export function CommissionPayoff({ payoff: p, variant = 'evening', onInvitation, children }: { payoff: Payoff; children?: ReactNode; variant?: 'evening' | 'hero'; onInvitation?: (id: ProjectId) => void }) {
  const id = useId();
  const reducedMotion = useReducedMotion();
  const [motionSkipped, setMotionSkipped] = useState(false);
  const [trailPrint, setTrailPrint] = useState(0);
  const Heading = variant === 'hero' ? 'h2' : 'h3';
  const milestone = p.kind === 'milestone';
  const delivery = milestone || p.kind === 'ordinary';
  const featured = p.featuredPiece ?? p.pieces[0];
  const clemPrint = p.kind === 'milestone' && p.phase === 'delivered' && featured?.castId === 'clem' && featured.brief.project?.id === 'clem-ten' && !!featured.brief.proof;
  const hasPlacement = delivery ? !!featured : p.kind === 'night' && p.pieces.length > 0;
  const animate = !reducedMotion && !motionSkipped && hasPlacement;
  const contributorOrders = [...new Map(p.contributors.map(piece => [piece.contractId, piece])).values()];
  const trail = p.kind === 'night' && p.approach === 'trail' && !p.calendar.careful;
  return <section className={`commission-payoff payoff-${p.kind} payoff-${p.phase} payoff-${variant}${delivery ? ' payoff-delivery' : ''}`} aria-labelledby={`${id}-title`} data-payoff-kind={p.kind} data-payoff-phase={p.phase} data-scene-motion={animate || undefined}>
    <div className="payoff-heading">{!delivery && <p className="payoff-eyebrow">{p.kind === 'window' ? 'Lantern Works · this season' : `${p.calendar.name} · Day ${p.calendar.day + 1}`}</p>}<Heading id={`${id}-title`}>{p.title}</Heading></div>
    <div className="payoff-body">
      {children}
      {delivery ? clemPrint && featured ? <PrintLift piece={featured} reducedMotion={reducedMotion} onPlacementEnd={() => setMotionSkipped(true)} /> : <div className="payoff-milestone-art" data-payoff-piece={featured?.jobId} onAnimationEnd={() => setMotionSkipped(true)}>{featured ? <CampaignArtwork brief={featured.brief} launch={featured.launch} launches={featured.launches} /> : <div className="payoff-empty">Not delivered</div>}</div> : p.kind === 'window' ? <WindowVignette pieces={p.pieces} /> : <EventVignette payoff={p} contributors={contributorOrders} trailPrint={trailPrint} onPlacementEnd={() => setMotionSkipped(true)} />}
      <div className="payoff-words">{!children && delivery && featured && p.response && <div className="payoff-customer" aria-hidden="true"><CustomerPortrait castId={featured.castId} mood={p.phase === 'delivered' ? 'pleased' : p.phase === 'partial' || p.phase === 'failed' ? 'concerned' : 'listening'} /></div>}{p.response && <p className="payoff-response">{p.response}</p>}<p className="payoff-line">{p.line}</p>{p.consequence && <p className="payoff-consequence">{p.consequence}</p>}
        {p.invitation && onInvitation && <button type="button" className="btn payoff-invitation" onClick={() => onInvitation(p.invitation!.projectId)}>{p.invitation.label}</button>}
        {p.kind === 'night' && p.promised > 1 && <ul className="payoff-parts" aria-label="Promised work">{p.slots.map(slot => <li key={slot.label} className={slot.piece ? 'is-delivered' : 'is-missing'}><span aria-hidden="true">{slot.piece ? '●' : '○'}</span><span>{slot.label}: {slot.piece ? 'delivered' : p.phase === 'preparing' || p.phase === 'ready' ? 'still in the works' : 'not delivered'}</span></li>)}</ul>}
        {trail && p.slots.length > 1 && <div className="payoff-stage-choice">
          <label htmlFor={`${id}-trail-print`}>View a trail print</label>
          <select id={`${id}-trail-print`} value={trailPrint} onChange={event => setTrailPrint(Number(event.currentTarget.value))}>
            {p.slots.map((slot, index) => <option key={slot.label} value={index}>{slot.label}</option>)}
          </select>
        </div>}
        {contributorOrders.length > 0 && <p className="payoff-contributors"><strong>From the completed commissions:</strong> {contributorOrders.map(piece => artifactLabel(piece.brief, piece.launch)).join('; ')}.</p>}
      </div>
    </div>
    {hasPlacement && !reducedMotion && <button type="button" className="scene-skip" onClick={() => setMotionSkipped(!motionSkipped)}>{motionSkipped ? 'Replay placement' : 'Skip placement'}</button>}
  </section>;
}

function PrintedPiece({ piece, x, y, width, rotate = 0 }: { piece: WorkPiece; x: number; y: number; width: number; rotate?: number }) {
  const height = width * 4 / 3;
  return <g className="payoff-printed-piece" transform={`translate(${x} ${y}) rotate(${rotate} ${width / 2} ${height / 2})`} data-payoff-piece={piece.jobId}><rect x={-5} y={-5} width={width + 10} height={height + 10} fill={timber} /><rect x={-1} y={-1} width={width + 2} height={height + 2} fill={cream} /><svg width={width} height={height} viewBox="0 0 240 320"><CampaignArtwork brief={piece.brief} launch={piece.launch} launches={piece.launches} miniature /></svg></g>;
}

function EmptyPiece({ x, y, width, label }: { x: number; y: number; width: number; label: string }) {
  return <g transform={`translate(${x} ${y})`}><rect width={width} height={width * 4 / 3} fill="#d7c7a9" stroke={timber} strokeWidth={2} strokeDasharray="5 4" /><path d={`M12 15L${width - 12} ${width * 4 / 3 - 15}M${width - 12} 15L12 ${width * 4 / 3 - 15}`} stroke={timber} opacity={.4} /><text x={width / 2} y={width * 2 / 3} textAnchor="middle" fontSize={11} fill={dark}>{label}</text></g>;
}

function EventVignette({ payoff: p, contributors, trailPrint, onPlacementEnd }: { payoff: Payoff; contributors: WorkPiece[]; trailPrint: number; onPlacementEnd: () => void }) {
  const light = useId();
  const complete = p.phase === 'delivered' || p.phase === 'compromised';
  const waiting = p.phase === 'ready' || p.phase === 'preparing';
  const courtyard = p.approach === 'courtyard';
  const openStudios = p.approach === 'trail' && p.calendar.careful;
  const scene = courtyard ? 'courtyard' : openStudios ? 'open-studios' : 'trail';
  const catering = p.catering ?? p.contributors.some(piece => piece.brief.project?.approach === 'weekly-rhythm');
  const stop = contributors.filter(piece => piece.castId === 'mara' || piece.castId === 'clem')[trailPrint];
  const plate = courtyard ? courtyardPlate : openStudios ? openStudioPlate : stop?.castId === 'mara' ? bakeryPlate : stop?.castId === 'clem' ? jazzPlate : studioPlate;
  const active = p.slots[trailPrint];
  const missing = waiting ? 'In the works' : 'Not delivered';
  const subject = courtyard ? 'The courtyard invitation and contributed work.' : openStudios ? 'The open-studios invitation and shared catalogue.' : `${active?.label ?? 'The trail'}, ${active?.piece ? 'delivered' : missing.toLowerCase()}.`;
  const slots = scene === 'trail' ? p.slots.slice(trailPrint, trailPrint + 1) : p.slots;
  const main = { x: 42, y: 65, width: 150, rotate: -2 };
  const folios = [{ x: 122, y: 68, width: 145, rotate: -3 }, { x: 278, y: 150, width: 83, rotate: 5 }];

  return <svg className="payoff-vignette" onAnimationEnd={onPlacementEnd} viewBox="0 0 960 660" role="img" aria-label={`${p.calendar.name}. ${subject} ${p.line}`} data-payoff-scene={scene} strokeLinejoin="round" fontFamily="var(--font-body)">
    <defs><linearGradient id={light} x1="0" x2="1" y1="1" y2="0"><stop stopColor="#25190e" stopOpacity=".56" /><stop offset="1" stopColor="#14251f" stopOpacity=".08" /></linearGradient></defs>
    <g transform="scale(2)">
      <rect width={480} height={330} fill={complete ? '#3c463b' : '#534433'} />
      <image href={plate} width={480} height={330} preserveAspectRatio="xMidYMid slice" opacity={complete ? 1 : .66} />
      <rect width={480} height={330} fill={`url(#${light})`} />
      {slots.map((slot, index) => {
        const mount = openStudios ? folios[index] ?? main : main;
        return slot.piece ? <PrintedPiece key={slot.label} piece={slot.piece} {...mount} /> : <EmptyPiece key={slot.label} {...mount} label={missing} />;
      })}
      {courtyard && contributors[0] && <>
        <ellipse cx={319} cy={216} rx={39} ry={5} fill="#1c120db0" />
        <PrintedPiece piece={contributors[0]} x={286} y={123} width={68} rotate={-4} />
      </>}
      {courtyard && catering && <g data-payoff-catering="bread" transform="translate(353 203) scale(.5)"><ellipse cx={24} cy={23} rx={28} ry={8} fill={cream} /><path d="M1 22Q-3 0 18 1Q42 2 49 22Z" fill={amber} stroke={timber} strokeWidth={2} /><path d="M9 6L13 16M20 5L24 15M32 8L36 18" stroke={timber} strokeWidth={2} /></g>}
    </g>
  </svg>;
}

function WindowVignette({ pieces }: { pieces: WorkPiece[] }) {
  return <svg className="payoff-vignette" viewBox="0 0 960 660" role="img" aria-label="The studio window, with the launches actually delivered" data-payoff-scene="window"><g transform="scale(2)">
    <rect width={480} height={330} rx={8} fill="#e7d8bd" />
    <rect x={20} y={24} width={440} height={281} rx={7} fill={timber} /><rect x={31} y={36} width={418} height={257} fill={green} />
    <path d="M20 54H460" stroke={timber} strokeWidth={9} /><text x={240} y={47} textAnchor="middle" fill={cream} fontSize={14} fontFamily="var(--font-sign)">Lantern Works</text>
    {pieces.slice(0, 6).map((piece, i) => <PrintedPiece key={piece.jobId} piece={piece} x={48 + (i % 3) * 145} y={i < 3 ? 73 : 187} width={70} rotate={i % 2 ? 3 : -3} />)}
    <path d="M13 308H467" stroke={timber} strokeWidth={12} />
  </g></svg>;
}
