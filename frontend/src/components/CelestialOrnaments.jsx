import React from 'react';

export function NakshatraLogo({ size = 44 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="naGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F5E1A4" />
          <stop offset="50%" stopColor="#D4AF37" />
          <stop offset="100%" stopColor="#8C6A22" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="45" stroke="url(#naGold)" strokeWidth="1.8" strokeOpacity="0.6" />
      <circle cx="50" cy="50" r="39" stroke="url(#naGold)" strokeWidth="0.9" strokeDasharray="3 3" strokeOpacity="0.45" />
      {/* Crescent Moon */}
      <path
        d="M54 16 C35 18, 22 33, 22 50 C22 68, 36 82, 54 84 C41 78, 34 65, 34 50 C34 35, 41 22, 54 16 Z"
        fill="url(#naGold)"
        opacity="0.92"
      />
      {/* 8-point Nakshatra Star */}
      <polygon
        points="58,28 62,43 77,47 62,51 58,66 54,51 39,47 54,43"
        fill="none"
        stroke="url(#naGold)"
        strokeWidth="1.6"
      />
      <circle cx="58" cy="47" r="3.5" fill="url(#naGold)" />
      {/* Orbital arc */}
      <ellipse cx="50" cy="52" rx="34" ry="12" transform="rotate(-18 50 52)" stroke="url(#naGold)" strokeWidth="1.2" strokeOpacity="0.7" />
    </svg>
  );
}

export function CelestialCornerOrnaments() {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 0,
        overflow: 'hidden'
      }}
      aria-hidden="true"
    >
      {/* Top-left constellation */}
      <svg
        width="320"
        height="320"
        viewBox="0 0 320 320"
        style={{ position: 'absolute', top: 60, left: -30, opacity: 0.35 }}
      >
        <circle cx="60" cy="90" r="2.2" fill="#D4AF37" />
        <circle cx="115" cy="65" r="1.8" fill="#F3DE9F" />
        <circle cx="155" cy="110" r="2.5" fill="#D4AF37" />
        <circle cx="95" cy="155" r="1.8" fill="#D4AF37" />
        <circle cx="185" cy="175" r="1.5" fill="#F3DE9F" />
        <polyline points="60,90 115,65 155,110 95,155 60,90" fill="none" stroke="#D4AF37" strokeWidth="0.8" strokeOpacity="0.45" />
        <line x1="155" y1="110" x2="185" y2="175" stroke="#D4AF37" strokeWidth="0.7" strokeOpacity="0.35" />
        <circle cx="20" cy="240" r="85" fill="none" stroke="#D4AF37" strokeWidth="0.7" strokeOpacity="0.28" />
        <circle cx="20" cy="240" r="115" fill="none" stroke="#D4AF37" strokeWidth="0.6" strokeDasharray="3 4" strokeOpacity="0.25" />
      </svg>

      {/* Top-right orbital geometry */}
      <svg
        width="360"
        height="360"
        viewBox="0 0 360 360"
        style={{ position: 'absolute', top: 55, right: -40, opacity: 0.36 }}
      >
        <circle cx="290" cy="70" r="65" fill="none" stroke="#D4AF37" strokeWidth="0.8" strokeOpacity="0.45" />
        <circle cx="290" cy="70" r="100" fill="none" stroke="#D4AF37" strokeWidth="0.7" strokeDasharray="4 4" strokeOpacity="0.35" />
        <circle cx="290" cy="70" r="145" fill="none" stroke="#D4AF37" strokeWidth="0.6" strokeOpacity="0.22" />
        <circle cx="290" cy="70" r="16" fill="#D4AF37" fillOpacity="0.22" />
        <circle cx="220" cy="190" r="2.2" fill="#F3DE9F" />
        <circle cx="265" cy="225" r="2" fill="#D4AF37" />
        <circle cx="305" cy="200" r="2.5" fill="#D4AF37" />
        <polyline points="220,190 265,225 305,200" fill="none" stroke="#D4AF37" strokeWidth="0.8" strokeOpacity="0.4" />
      </svg>
    </div>
  );
}
