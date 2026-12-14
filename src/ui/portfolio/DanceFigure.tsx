/** The same silhouette on the teacher's sketch and the finished flyer. */
export function DanceFigure({ ink, accent }: { ink: string; accent: string }) {
  return <g>
    <circle cx={10} cy={-53} r={13} fill={ink} />
    <path d="M7-38L-4 8L-36 26L2 37L25 12L16-36Z" fill={accent} stroke={ink} strokeWidth={3} />
    <path d="M9-29L-34-52L-49-39M13-26L50-51L61-74M-3 30L-34 67M18 29L50 62L64 57"
      fill="none" stroke={ink} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
  </g>;
}
