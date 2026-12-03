/**
 * YOU KNOW brand mark — an angular Y monogram inside a kinetic diamond.
 * Colours flow cyan → violet → magenta, echoing the four-colour deck.
 */
export function LogoMark({ size = 40, glow = true, className = '' }) {
  const id = `yk-grad-${size}`;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label="YOU KNOW logo"
      style={glow ? { filter: 'drop-shadow(0 0 10px rgba(136,85,255,.55))' } : undefined}
    >
      <defs>
        <linearGradient id={id} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="#00E5FF" />
          <stop offset="0.52" stopColor="#8855FF" />
          <stop offset="1" stopColor="#FF2BD6" />
        </linearGradient>
      </defs>
      <path
        d="M32 2.5 59.5 18v28L32 61.5 4.5 46V18L32 2.5Z"
        fill="rgba(11,12,26,.9)"
        stroke={`url(#${id})`}
        strokeWidth="1.6"
        strokeOpacity=".8"
      />
      <path d="M17 17.5 32 35l15-17.5" stroke={`url(#${id})`} strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M32 35v14M20 49.5 32 38l12 11.5" stroke={`url(#${id})`} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="32" cy="35" r="2.4" fill="#fff" />
    </svg>
  );
}

export function Logo({ size = 38, wordmark = true, tag = false, className = '' }) {
  return (
    <span className={`yk-logo ${className}`}>
      <LogoMark size={size} />
      {wordmark && (
        <span className="yk-logo__type">
          <span className="yk-logo__word">
            YOU <span>KNOW</span>
          </span>
          {tag && <span className="yk-logo__tag">CARD ARENA</span>}
        </span>
      )}
    </span>
  );
}

export default Logo;
