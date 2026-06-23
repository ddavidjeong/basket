// basket logo — a woven basket whose weave nodes double as a constellation/web.
// Single source of truth for the mark; render at any size. `glow` lights the
// constellation nodes (used in the arrow / toolbar idle states).
//
// Visual language:
//   - lower half: 3 woven horizontal staves + a rim => the "basket"
//   - upper half: 5 nodes + connecting edges rising out of the rim => the "web"
//   - the brand gradient (sky -> violet) ties it to the canvas accent palette.

interface Props {
  size?: number
  className?: string
  /** brighten the constellation nodes (hover / active) */
  glow?: boolean
  /** override the mark color with a single currentColor (e.g. monochrome tray) */
  mono?: boolean
  title?: string
}

let _uid = 0

export default function BasketLogo({
  size = 24,
  className,
  glow = false,
  mono = false,
  title = 'basket'
}: Props): JSX.Element {
  const uid = `bk${++_uid}`
  const stroke = mono ? 'currentColor' : `url(#${uid}-weave)`
  const node = mono ? 'currentColor' : `url(#${uid}-node)`
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      role="img"
      aria-label={title}
    >
      <defs>
        <linearGradient id={`${uid}-weave`} x1="6" y1="18" x2="26" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7dd3fc" />
          <stop offset="1" stopColor="#a78bfa" />
        </linearGradient>
        <radialGradient id={`${uid}-node`} cx="0.5" cy="0.5" r="0.5">
          <stop stopColor="#e0f2fe" />
          <stop offset="1" stopColor="#7dd3fc" />
        </radialGradient>
        <filter id={`${uid}-soft`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation={glow ? 1.1 : 0} result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* --- constellation / web (top) --- */}
      <g stroke={stroke} strokeWidth="1.4" strokeLinecap="round" opacity={glow ? 0.95 : 0.8}>
        <path d="M16 4 L9 11" />
        <path d="M16 4 L23 11" />
        <path d="M9 11 L16 14" />
        <path d="M23 11 L16 14" />
        <path d="M9 11 L23 11" />
      </g>
      <g filter={`url(#${uid}-soft)`}>
        {[
          [16, 4],
          [9, 11],
          [23, 11],
          [16, 14]
        ].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r={i === 0 ? 2 : 1.6} fill={node} />
        ))}
      </g>

      {/* --- woven basket (bottom) --- */}
      <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" fill="none">
        {/* rim */}
        <path d="M6 16 H26" />
        {/* tapering body */}
        <path d="M7 16 L9.5 27 Q16 29 22.5 27 L25 16" />
        {/* woven staves */}
        <path d="M8 20 Q16 22 24 20" opacity="0.85" />
        <path d="M9 24 Q16 26 23 24" opacity="0.7" />
        {/* two vertical weaves for the "woven" read */}
        <path d="M13 16.5 L12 27.5" opacity="0.55" />
        <path d="M19 16.5 L20 27.5" opacity="0.55" />
      </g>
    </svg>
  )
}

/** A small "mind-map" glyph for the arrow launcher's hover morph. */
export function MapGlyph({ size = 24, className }: Props): JSX.Element {
  const uid = `mg${++_uid}`
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} role="img" aria-label="map">
      <defs>
        <linearGradient id={`${uid}-g`} x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7dd3fc" />
          <stop offset="1" stopColor="#a78bfa" />
        </linearGradient>
      </defs>
      <g stroke={`url(#${uid}-g)`} strokeWidth="1.3" strokeLinecap="round" opacity="0.9">
        <line x1="16" y1="16" x2="7" y2="8" />
        <line x1="16" y1="16" x2="25" y2="9" />
        <line x1="16" y1="16" x2="9" y2="25" />
        <line x1="16" y1="16" x2="24" y2="24" />
      </g>
      <g fill={`url(#${uid}-g)`}>
        <circle cx="16" cy="16" r="2.6" />
        <circle cx="7" cy="8" r="2" />
        <circle cx="25" cy="9" r="2" />
        <circle cx="9" cy="25" r="2" />
        <circle cx="24" cy="24" r="2" />
      </g>
    </svg>
  )
}
