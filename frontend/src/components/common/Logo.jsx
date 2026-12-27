import React from 'react';
import { Link } from 'react-router-dom';

/**
 * SmartServe Brand Logo
 *
 * Clean, modern, high-end brand mark and wordmark.
 * Props:
 *   variant   — 'default' (dark text) | 'white' (white text, for dark backgrounds)
 *   size      — 'sm' | 'md' | 'lg'
 *   to        — link destination (default '/')
 *   asSpan    — render as <span> instead of <Link> (for inside other links/buttons)
 *   className — extra CSS class
 */

/* ── SVG Mark — Dual-Ribbon "S" Monogram (Smart + Serve Nexus) ───────────── */
const LogoMark = ({ markSize, iconSize }) => (
  <div
    className="logo-mark"
    style={{
      width: markSize,
      height: markSize,
      borderRadius: Math.round(markSize * 0.28),
    }}
    aria-hidden="true"
  >
    <svg
      width={iconSize}
      height={iconSize}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="logo-mark-svg"
    >
      <defs>
        <linearGradient id="ssGoldGrad" x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
        <linearGradient id="ssPlatinumGrad" x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>
      </defs>

      {/* Upper sweep — Champagne Gold (Smart) */}
      <path
        d="M 6.5 8.5 C 6.5 5.5 9 3.5 12.5 3.5 C 16.5 3.5 18.5 5.8 18.5 8.8 C 18.5 11.8 16 13 12.5 14.2 L 9.5 15.2 C 7.2 16.2 6 17.5 6 19.5"
        stroke="url(#ssGoldGrad)"
        strokeWidth="2.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Lower sweep — Platinum White (Serve) */}
      <path
        d="M 17.5 15.5 C 17.5 18.5 15 20.5 11.5 20.5 C 7.5 20.5 5.5 18.2 5.5 15.2 C 5.5 12.2 8 11 11.5 9.8 L 14.5 8.8 C 16.8 7.8 18 6.5 18 4.5"
        stroke="url(#ssPlatinumGrad)"
        strokeWidth="2.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Interlocking Nexus Node */}
      <circle cx="12" cy="12" r="1.5" fill="#fde047" />
    </svg>
  </div>
);

/* ── Clean, Stylish Wordmark ─────────────────────────────────────────────── */
const Wordmark = ({ size, variant }) => {
  return (
    <span className={`logo-wordmark logo-wordmark--${variant} logo-wordmark--${size}`}>
      <span className="logo-smart">Smart</span>
      <span className="logo-serve">Serve</span>
    </span>
  );
};

/* ── Size presets ─────────────────────────────────────────────────────────── */
const SIZE_MAP = {
  sm: { markSize: 28, iconSize: 16 },
  md: { markSize: 34, iconSize: 19 },
  lg: { markSize: 42, iconSize: 23 },
};

export const Logo = ({
  variant   = 'default',
  size      = 'md',
  to        = '/',
  asSpan    = false,
  className = '',
}) => {
  const config = SIZE_MAP[size] || SIZE_MAP.md;

  const inner = (
    <>
      <LogoMark markSize={config.markSize} iconSize={config.iconSize} />
      <Wordmark size={size} variant={variant} />
    </>
  );

  if (asSpan) {
    return (
      <span className={`logo-link ${className}`} aria-label="SmartServe">
        {inner}
      </span>
    );
  }

  return (
    <Link to={to} className={`logo-link ${className}`} aria-label="SmartServe — Home">
      {inner}
    </Link>
  );
};

export default Logo;
