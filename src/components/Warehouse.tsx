const SLOTS = 24 // 8 columns × 3 rows, stacked bottom-up like a real deposito
const COLS = 8
const CRATE = 24
const GAP = 3

/** Simple line-art warehouse that fills with crates as stock grows. */
export default function Warehouse({ fraction }: { fraction: number }) {
  const filled = fraction <= 0 ? 0 : Math.max(1, Math.min(SLOTS, Math.round(fraction * SLOTS)))

  const crates = Array.from({ length: SLOTS }, (_, i) => {
    const row = Math.floor(i / COLS) // 0 = floor level
    const col = i % COLS
    return {
      i,
      x: 13 + col * (CRATE + GAP),
      y: 136 - row * (CRATE + GAP) - CRATE,
      visible: i < filled,
    }
  })

  return (
    <svg viewBox="0 0 240 150" className="w-full drop-shadow-[0_0_18px_rgba(216,168,64,0.12)]">
      {/* roof */}
      <path d="M4 46 L120 8 L236 46 L236 54 L4 54 Z" fill="#1d160c" stroke="#6b5426" strokeWidth="2.5" strokeLinejoin="round" />
      <text
        x="120"
        y="42"
        textAnchor="middle"
        fill="#d8a840"
        fontSize="12"
        letterSpacing="4"
        style={{ fontFamily: "'Cinzel Variable', serif", fontWeight: 700 }}
      >
        DEPOSITO
      </text>
      {/* walls */}
      <rect x="8" y="54" width="224" height="86" fill="rgba(0,0,0,0.3)" stroke="#6b5426" strokeWidth="2" />
      {/* floor */}
      <line x1="8" y1="140" x2="232" y2="140" stroke="#6b5426" strokeWidth="2.5" />

      {crates.map(c => (
        <g
          key={c.i}
          className="transition-all duration-300 ease-out"
          style={{
            opacity: c.visible ? 1 : 0,
            transform: c.visible ? 'scale(1)' : 'scale(0)',
            transformOrigin: `${c.x + CRATE / 2}px ${c.y + CRATE / 2}px`,
            transitionDelay: `${(c.visible ? c.i : SLOTS - c.i) * 20}ms`,
          }}
        >
          <rect x={c.x} y={c.y} width={CRATE} height={CRATE} rx="2" fill="#8a6420" stroke="#4a3612" strokeWidth="1.5" />
          <line x1={c.x + 4} y1={c.y + 4} x2={c.x + CRATE - 4} y2={c.y + CRATE - 4} stroke="#4a3612" strokeWidth="1.5" />
          <line x1={c.x + CRATE - 4} y1={c.y + 4} x2={c.x + 4} y2={c.y + CRATE - 4} stroke="#4a3612" strokeWidth="1.5" />
          <rect x={c.x} y={c.y} width={CRATE} height={6} rx="2" fill="rgba(255,255,255,0.09)" />
        </g>
      ))}
    </svg>
  )
}
