import { useId } from 'react';

/** The stub Clem's sister kept. It can sit beside a live proof without changing its design. */
export function OpeningTicket() {
  const paper = useId();
  return <svg className="opening-ticket" viewBox="0 0 240 96" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={paper} y2=".12">
        <stop stopColor="var(--lw-brass)" />
        <stop offset=".4" stopColor="var(--lw-linen)" />
        <stop offset=".47" stopColor="var(--lw-brass)" />
        <stop offset=".48" stopColor="var(--lw-linen)" />
        <stop offset="1" stopColor="var(--lw-brass)" />
      </linearGradient>
    </defs>
    <path fill={`url(#${paper})`} d="M0 0H182a6 6 0 0 0 12 0H240V39a9 9 0 0 0 0 18V96H194a6 6 0 0 0-12 0H0V57a9 9 0 0 0 0-18Z" />
    <path fill="currentColor" opacity=".12" d="M0 0L20 0 0 18ZM108 0L115 0 125 96 121 96ZM224 96L240 78V96Z" />
    <g fill="none" stroke="currentColor">
      <path strokeWidth="2" d="M18 8H167Q167 17 176 17V79Q167 79 167 88H18Q18 79 9 79V63Q26 48 9 33V17Q18 17 18 8Z" />
      <path d="M188 10V86" strokeWidth="2" strokeDasharray="2 3" />
      <path d="M32 29H73M112 29H153M32 68H153M201 10V86M227 10V86" />
      <path strokeWidth="3" d="M88 34V21L101 18V31" />
    </g>
    <ellipse cx="85" cy="34" rx="4.5" ry="3.5" fill="currentColor" />
    <ellipse cx="98" cy="31" rx="4.5" ry="3.5" fill="currentColor" />
    <g fill="currentColor" textAnchor="middle">
      <text x="94" y="59" fontFamily="var(--font-sign)" fontSize="21">Opening night</text>
      <text x="94" y="81" fontSize="13" fontWeight="700">Clem’s Jazz Bar</text>
      <text transform="translate(221 48) rotate(-90)" fontSize="19" fontWeight="700">No. 001</text>
    </g>
  </svg>;
}
