import { motion } from 'framer-motion';

/* Original card artwork for YOU KNOW. Every face is rendered from the
   shared colour + value data model so the table, hero and hand stay in sync. */

const COLOR_LABEL = {
  red: 'Red',
  blue: 'Blue',
  green: 'Green',
  yellow: 'Yellow',
  wild: 'Wild',
};

const VALUE_LABEL = {
  skip: 'Skip',
  reverse: 'Reverse',
  draw2: 'Draw Two',
  wild: 'Wild',
  wild4: 'Wild Draw Four',
};

export function SymbolIcon({ type, className = '' }) {
  if (type === 'skip') {
    return (
      <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="23" stroke="currentColor" strokeWidth="5" />
        <path d="M16.5 16.5l31 31" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'reverse') {
    return (
      <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M14 25h26a10 10 0 0 1 0 20H28" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
        <path d="M23 16L13 25l10 9" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M41 9v12" stroke="currentColor" strokeWidth="5" strokeLinecap="round" opacity=".35" />
      </svg>
    );
  }
  if (type === 'draw2' || type === 'draw4') {
    return (
      <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="15" y="11" width="26" height="36" rx="5" stroke="currentColor" strokeWidth="3.4" opacity=".45" transform="rotate(-10 28 29)" />
        <rect x="23" y="17" width="26" height="36" rx="5" fill="currentColor" fillOpacity=".1" stroke="currentColor" strokeWidth="3.4" />
        <path d="M32 45V28M25 35l7-7 7 7" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (type === 'wild' || type === 'wild4') {
    return (
      <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M32 9l8.5 15.5L56 29l-11 13.5L47 59l-15-7-15 7 2-16.5L8 29l15.5-4.5L32 9Z" fill="currentColor" fillOpacity=".92" />
        <circle cx="32" cy="33" r="8" fill="#0b0c18" />
        <path d="M32 29v10M27 35l5 4 5-4" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return null;
}

export function CardCorner({ value, color, rotated = false, size = 'normal' }) {
  const isSpecial = typeof value === 'string';
  return (
    <span className={`pcard__corner ${rotated ? 'is-rotated' : ''} ${size === 'mini' ? 'is-mini' : ''}`}>
      <span className="pcard__corner-value">{isSpecial ? <SymbolIcon type={value} className="pcard__corner-icon" /> : value}</span>
      <span className="pcard__corner-color" data-color={color} />
    </span>
  );
}

export function CardFace({ color = 'red', value = '7', compact = false }) {
  const isNumber = typeof value === 'number' || /^\d$/.test(String(value));
  const display = isNumber ? String(value) : null;
  const hasSymbol = !isNumber && value !== 'wild' && value !== 'wild4';

  return (
    <div className="pcard__art" data-color={color} data-value={value}>
      <div className="pcard__gloss" />
      <div className="pcard__ring" />
      <CardCorner value={value} color={color} />
      <CardCorner value={value} color={color} rotated size="mini" />
      <div className="pcard__center">
        {isNumber ? (
          <>
            <span className={`pcard__number ${compact ? 'is-compact' : ''}`}>{display}</span>
            <span className="pcard__small-mark">{display}</span>
          </>
        ) : (
          <>
            <SymbolIcon type={value === 'wild4' ? 'wild4' : value} className="pcard__symbol" />
            <span className="pcard__label">
              {value === 'wild4' ? '+4' : value === 'draw2' ? '+2' : value === 'wild' ? 'WILD' : value.toUpperCase()}
            </span>
          </>
        )}
      </div>
      {hasSymbol && <span className="pcard__watermark">{value === 'draw2' ? '+2' : ''}</span>}
      {color === 'wild' && (
        <div className="pcard__quadrants" aria-hidden="true">
          <span data-c="red" /><span data-c="blue" /><span data-c="green" /><span data-c="yellow" />
        </div>
      )}
    </div>
  );
}

export function CardBack({ label = 'YK' }) {
  return (
    <div className="pcard__art pcard__art--back">
      <div className="pcard__back-grid" />
      <div className="pcard__back-emblem">
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M13 15l19 23 19-23" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M32 38v13M17 51l15-13 15 13" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span>{label}</span>
      </div>
      <span className="pcard__back-corner">YK</span>
      <span className="pcard__back-corner is-bottom">YK</span>
    </div>
  );
}

/**
 * Reusable 3D card. `size` maps to CSS widths: xs/sm/md/lg/hero.
 */
export default function PlayingCard({
  color = 'red',
  value = '7',
  faceDown = false,
  size = 'md',
  className = '',
  style,
  onClick,
  disabled = false,
  onBlocked,
  selected = false,
  playable = false,
  layoutId,
  as = 'div',
  ariaLabel,
  ...rest
}) {
  const Comp = as === 'button' ? motion.button : motion.div;
  // Phones keep unplayable cards tappable so the table can answer with a
  // shake and a tone instead of silently ignoring the touch.
  const inert = disabled && !onBlocked;
  const label = faceDown
    ? 'Face-down card'
    : `${COLOR_LABEL[color] || color} ${VALUE_LABEL[value] || value}`;

  return (
    <Comp
      layoutId={layoutId}
      type={as === 'button' ? 'button' : undefined}
      className={`pcard pcard--${size} ${playable ? 'is-playable' : ''} ${selected ? 'is-selected' : ''} ${disabled ? 'is-disabled' : ''} ${className}`}
      style={style}
      onClick={disabled && onBlocked ? onBlocked : onClick}
      disabled={as === 'button' ? inert : undefined}
      aria-disabled={disabled || undefined}
      aria-label={ariaLabel || label}
      whileHover={onClick && !disabled ? { y: -14, rotateX: -4, scale: 1.03 } : undefined}
      whileTap={onClick && !disabled ? { scale: 0.97 } : undefined}
      {...rest}
    >
      <div className={`pcard__inner ${faceDown ? 'is-flipped' : ''}`}>
        <div className="pcard__face pcard__face--front">
          <CardFace color={color} value={value} compact={size === 'sm' || size === 'xs'} />
        </div>
        <div className="pcard__face pcard__face--back">
          <CardBack />
        </div>
      </div>
    </Comp>
  );
}
