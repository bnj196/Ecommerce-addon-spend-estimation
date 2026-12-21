import React from 'react'

/**
 * Self-drawing SVG checkmark inside a blooming emerald ring (for Order Confirmed).
 */
export function AnimatedCheckSuccess({ size = 68 }) {
  return (
    <div
      className="relative mx-auto flex items-center justify-center rounded-full bg-emerald-50 ring-8 ring-emerald-50/70"
      style={{ width: size, height: size }}
    >
      <span className="animate-live-ping absolute inset-0 rounded-full bg-emerald-400/35" />
      <svg
        width={size * 0.68}
        height={size * 0.68}
        viewBox="0 0 60 60"
        fill="none"
        className="relative z-10"
      >
        <circle
          cx="30"
          cy="30"
          r="26"
          stroke="#059669"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray="164"
          strokeDashoffset="164"
          style={{
            transformOrigin: 'center',
            animation: 'drawRing 560ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
          }}
        />
        <path
          d="M19 31L26.5 38.5L42 22.5"
          stroke="#059669"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="42"
          strokeDashoffset="42"
          style={{
            animation: 'drawTick 380ms cubic-bezier(0.22, 1, 0.36, 1) 340ms forwards',
          }}
        />
      </svg>
    </div>
  )
}

const CONFETTI_PIECES = [
  { dx: '-58px', dy: '-54px', rot: '-210deg', color: '#1D4ED8', shape: 'h-2 w-2 rounded-full', delay: '0ms' },
  { dx: '56px', dy: '-58px', rot: '240deg', color: '#059669', shape: 'h-2.5 w-1.5 rounded-sm', delay: '40ms' },
  { dx: '-74px', dy: '-20px', rot: '-160deg', color: '#F59E0B', shape: 'h-2 w-2 rounded-sm', delay: '60ms' },
  { dx: '76px', dy: '-22px', rot: '180deg', color: '#E11D48', shape: 'h-2.5 w-1.5 rounded-full', delay: '20ms' },
  { dx: '-34px', dy: '-76px', rot: '-260deg', color: '#6366F1', shape: 'h-2 w-2 rounded-sm', delay: '80ms' },
  { dx: '32px', dy: '-78px', rot: '280deg', color: '#10B981', shape: 'h-1.5 w-2.5 rounded-full', delay: '50ms' },
  { dx: '-64px', dy: '18px', rot: '-140deg', color: '#3B82F6', shape: 'h-2 w-2 rounded-full', delay: '100ms' },
  { dx: '64px', dy: '16px', rot: '190deg', color: '#F43F5E', shape: 'h-2 w-2 rounded-sm', delay: '90ms' },
  { dx: '-20px', dy: '-64px', rot: '-120deg', color: '#FBBF24', shape: 'h-1.5 w-1.5 rounded-full', delay: '110ms' },
  { dx: '18px', dy: '-68px', rot: '150deg', color: '#8B5CF6', shape: 'h-2 w-1.5 rounded-sm', delay: '70ms' },
  { dx: '-46px', dy: '-38px', rot: '-200deg', color: '#14B8A6', shape: 'h-1.5 w-2 rounded-sm', delay: '30ms' },
  { dx: '48px', dy: '-36px', rot: '220deg', color: '#2563EB', shape: 'h-2 w-2 rounded-full', delay: '65ms' },
]

/**
 * Lightweight celebratory confetti burst (pure CSS, GPU-only transforms).
 */
export function ConfettiBurst() {
  return (
    <div className="pointer-events-none absolute left-1/2 top-12 z-20 h-0 w-0">
      {CONFETTI_PIECES.map((c, i) => (
        <span
          key={i}
          className={`absolute block ${c.shape}`}
          style={{
            backgroundColor: c.color,
            '--dx': c.dx,
            '--dy': c.dy,
            '--rot': c.rot,
            animation: `confettiFly 880ms cubic-bezier(0.16, 1, 0.3, 1) ${c.delay} forwards`,
          }}
        />
      ))}
    </div>
  )
}

/**
 * Floating "+1" badge burst triggered whenever an item is added to cart.
 */
export function FlyingCartPop({ triggerKey, label = '+1' }) {
  if (!triggerKey) return null
  return (
    <span
      key={triggerKey}
      className="animate-fly-plus pointer-events-none absolute -top-2 left-1/2 z-50 rounded-full bg-blue-700 px-2 py-0.5 text-[10px] font-extrabold text-white shadow-md"
    >
      {label}
    </span>
  )
}
