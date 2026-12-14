import type { AuthoredBrief } from '../game/portfolio';

/** Letterpress artwork is shared by the foyer, the job ticket and the player's portfolio. */
export function FoyerPrint({ brief, miniature }: { brief: AuthoredBrief; miniature: boolean }) {
  const poster = brief.foyer === 'poster';
  const shop = brief.foyer === 'shop-door';
  const table = brief.foyer === 'table';
  const paper = poster ? '#f8dfa4' : shop ? '#294b4a' : '#f7e9c4';
  const ink = poster ? '#233e42' : shop ? '#f6e6bd' : '#613a4b';
  const red = shop ? '#f4ad76' : '#a74d39';
  const words = brief.headline.split(' ');
  const lines: string[] = [];
  for (const word of words) {
    if (lines.length && lines[lines.length - 1]!.length + word.length < 15) lines[lines.length - 1] += ' ' + word;
    else lines.push(word);
  }
  return <svg className="campaign-art foyer-print" viewBox="0 0 240 320" aria-hidden={miniature || undefined} role={miniature ? undefined : 'img'} aria-label={miniature ? undefined : brief.headline} data-artifact={brief.headline} data-foyer-print={brief.foyer}>
    <rect width="240" height="320" fill={paper} />
    <g fill="none" stroke={ink}><rect x="8" y="8" width="224" height="304" /><path d="M17 43H223M17 282H223" /></g>
    <g fill={ink} textAnchor="middle" fontFamily="var(--font-body, sans-serif)" fontWeight="700">
      <text x="120" y="32" fontSize="11" letterSpacing="2">{poster ? 'THE LITTLE CINEMA' : 'BEA’S MENDING CIRCLE'}</text>
      <text x="120" y="300" fontSize="10" letterSpacing="1.4">{poster ? 'AN AFTERNOON MATINEE' : shop ? 'AT THE LITTLE CINEMA' : table ? 'PULL UP A CHAIR' : 'THROUGH THE FOYER'}</text>
    </g>
    {poster ? <>
      <circle cx="121" cy="133" r="68" fill={red} />
      <path d="M66 177L87 100Q85 75 107 72L149 74Q162 75 159 96L151 138L166 183M90 100L144 102M85 140L148 140L158 151L81 151ZM88 151L78 183M144 151L153 183" stroke={paper} strokeWidth="7" fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M80 172L91 174M147 171L156 171" stroke={ink} strokeWidth="3"/>
    </> : <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M78 80L164 170M150 74L95 174" stroke={ink} strokeWidth="5" />
      <circle cx="117" cy="145" r="42" fill={red} />
      <path d="M85 124Q113 119 145 155M79 135Q109 129 139 166M78 146Q103 143 128 176M104 108Q133 115 153 140M122 106Q142 112 157 129M96 163Q93 172 92 179" stroke={paper} strokeWidth="3.5" />
      <path d={shop ? 'M121 187Q149 205 167 176Q183 147 206 152M196 143L208 152L198 160' : table ? 'M112 185Q83 205 70 180Q64 169 53 177' : 'M119 185Q91 202 69 171Q54 150 34 153M45 145L33 153L45 160'} stroke={ink} strokeWidth="3" />
    </g>}
    <text x="120" y={lines.length > 2 ? 211 : 226} textAnchor="middle" fill={ink} fontFamily="var(--font-sign, Georgia, serif)" fontSize={lines.length > 2 ? 23 : 27}>
      {lines.map((line, i) => <tspan key={i} x="120" dy={i ? 27 : 0}>{line}</tspan>)}
    </text>
  </svg>;
}
