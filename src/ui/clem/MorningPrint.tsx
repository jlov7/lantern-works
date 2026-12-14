import type { ReactNode } from 'react';
import clem from '../atelier/assets/clem.webp';
import yara from '../atelier/assets/yara.webp';
import { DanceFigure } from '../portfolio/DanceFigure';
import { OpeningTicket } from './OpeningTicket';

function FlyerSketch() {
  return <svg className="morning-sketch" viewBox="0 0 180 210" aria-hidden="true" focusable="false">
    <path fill="#f8e8c7" d="M0 3L177 0 180 192 163 209 4 205Z" />
    <path fill="#c3a585" d="M163 209L159 190 180 192Z" />
    <g fill="none" stroke="#835840" strokeWidth="1.7" opacity=".5">
      <path d="M12 25L162 20M30 39L142 36M22 178L161 174M17 185L124 182M85 44L88 166M32 135L161 112" />
      <path d="M35 119Q56 40 134 66M38 117Q48 31 140 67M48 156Q126 181 150 98" />
    </g>
    <g transform="translate(87 110) rotate(-8) scale(.81)">
      <DanceFigure ink="#593551" accent="#d99662" />
    </g>
    <path fill="none" stroke="#7e3654" strokeWidth="3" strokeLinecap="round" d="M23 74V52L42 47V69M157 46Q166 46 165 37M26 161L41 152M31 168L47 156" />
    <g fill="#7e3654"><ellipse cx="18" cy="75" rx="6" ry="4" /><ellipse cx="37" cy="70" rx="6" ry="4" /></g>
  </svg>;
}

/** Keep the printed artwork intact. Only the things on the sill change. */
export function MorningPrint({ room, returned, children, caption }: {
  room: boolean; returned: boolean; children: ReactNode; caption: string;
}) {
  return <figure className="first-order-morning-print">
    {children}
    <div className="morning-view" aria-hidden="true">
      <img src={returned ? yara : clem} className="morning-portrait" alt="" />
      {room ? <OpeningTicket /> : returned && <FlyerSketch />}
    </div>
    <figcaption>{caption}</figcaption>
  </figure>;
}
