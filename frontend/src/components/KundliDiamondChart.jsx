import React from 'react';

// House center coordinates inside a 400x400 North-Indian Diamond Kundli SVG
const HOUSE_COORDS = {
  1: { x: 200, y: 105, signX: 200, signY: 162 },
  2: { x: 108, y: 48, signX: 108, signY: 75 },
  3: { x: 46, y: 108, signX: 78, signY: 108 },
  4: { x: 105, y: 200, signX: 162, signY: 200 },
  5: { x: 46, y: 292, signX: 78, signY: 292 },
  6: { x: 108, y: 352, signX: 108, signY: 326 },
  7: { x: 200, y: 295, signX: 200, signY: 242 },
  8: { x: 292, y: 352, signX: 292, signY: 326 },
  9: { x: 354, y: 292, signX: 322, signY: 292 },
  10: { x: 295, y: 200, signX: 238, signY: 200 },
  11: { x: 354, y: 108, signX: 322, signY: 108 },
  12: { x: 292, y: 48, signX: 292, signY: 75 }
};

export default function KundliDiamondChart({ chartData, showCallouts = true, compact = false }) {
  const houses = chartData?.houses || [];
  const callouts = chartData?.callouts || [];

  return (
    <div style={{ position: 'relative', width: '100%', maxWidth: compact ? 340 : 440, margin: '0 auto' }}>
      <svg
        viewBox="0 0 400 400"
        style={{
          width: '100%',
          height: 'auto',
          filter: 'drop-shadow(0 0 14px rgba(212, 175, 55, 0.25))'
        }}
      >
        <defs>
          <linearGradient id="kundliGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F5E1A4" />
            <stop offset="50%" stopColor="#D4AF37" />
            <stop offset="100%" stopColor="#A67E2E" />
          </linearGradient>
          <radialGradient id="kundliBg" cx="50%" cy="50%" r="60%">
            <stop offset="0%" stopColor="#1C1E26" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#101218" stopOpacity="0.96" />
          </radialGradient>
        </defs>

        {/* Outer square frame */}
        <rect
          x="12"
          y="12"
          width="376"
          height="376"
          fill="url(#kundliBg)"
          stroke="url(#kundliGold)"
          strokeWidth="2.5"
        />
        <rect
          x="18"
          y="18"
          width="364"
          height="364"
          fill="none"
          stroke="url(#kundliGold)"
          strokeOpacity="0.45"
          strokeWidth="1"
        />

        {/* Diagonals */}
        <line x1="12" y1="12" x2="388" y2="388" stroke="url(#kundliGold)" strokeWidth="1.5" strokeOpacity="0.75" />
        <line x1="388" y1="12" x2="12" y2="388" stroke="url(#kundliGold)" strokeWidth="1.5" strokeOpacity="0.75" />

        {/* Inner North-Indian Diamond */}
        <polygon
          points="200,12 388,200 200,388 12,200"
          fill="none"
          stroke="url(#kundliGold)"
          strokeWidth="2.2"
        />

        {/* House sign numbers and planets */}
        {houses.map((h) => {
          const pos = HOUSE_COORDS[h.house];
          if (!pos) return null;
          const planetsText = (h.planets || []).join(' ');
          return (
            <g key={h.house}>
              <text
                x={pos.signX}
                y={pos.signY}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#A88948"
                fontSize="11"
                fontWeight="600"
              >
                {h.signNum}
              </text>
              {planetsText && (
                <text
                  x={pos.x}
                  y={pos.y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#F5F0E6"
                  fontSize={planetsText.length > 10 ? '10.5' : '12.5'}
                  fontWeight="600"
                >
                  {planetsText}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Floating Diagnostic Callout Badges matching Image 1 */}
      {showCallouts && callouts.length > 0 && (
        <>
          {callouts[0] && (
            <div
              style={{
                position: 'absolute',
                top: '4%',
                right: '-4%',
                background: 'rgba(18, 20, 26, 0.94)',
                border: '1px solid rgba(212, 175, 55, 0.45)',
                borderRadius: 8,
                padding: '6px 11px',
                boxShadow: '0 8px 20px rgba(0,0,0,0.6)'
              }}
            >
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#F3DE9F' }}>{callouts[0].title}</div>
              <div style={{ fontSize: '0.68rem', color: '#B9B2A4' }}>({callouts[0].badge})</div>
            </div>
          )}
          {callouts[1] && (
            <div
              style={{
                position: 'absolute',
                top: '44%',
                left: '-6%',
                background: 'rgba(18, 20, 26, 0.94)',
                border: '1px solid rgba(212, 175, 55, 0.45)',
                borderRadius: 8,
                padding: '6px 11px',
                boxShadow: '0 8px 20px rgba(0,0,0,0.6)'
              }}
            >
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#F3DE9F' }}>{callouts[1].title}</div>
              <div style={{ fontSize: '0.68rem', color: '#B9B2A4' }}>({callouts[1].badge})</div>
            </div>
          )}
          {callouts[2] && (
            <div
              style={{
                position: 'absolute',
                bottom: '10%',
                right: '-4%',
                background: 'rgba(18, 20, 26, 0.94)',
                border: '1px solid rgba(212, 175, 55, 0.45)',
                borderRadius: 8,
                padding: '6px 11px',
                boxShadow: '0 8px 20px rgba(0,0,0,0.6)'
              }}
            >
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#F3DE9F' }}>{callouts[2].title}</div>
              <div style={{ fontSize: '0.68rem', color: '#B9B2A4' }}>({callouts[2].badge})</div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
