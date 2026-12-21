import React, { useEffect, useRef, useState } from 'react'

/**
 * Notched / Liquid Curve Bottom Navigation Bar.
 * - Real SVG bell-curve cutout with soft silhouette drop-shadow (no hard borders).
 * - Spring-physics rAF loop glides the notch smoothly like liquid across tabs,
 *   dynamically widening the curve and gently stretching the floating orb with velocity.
 */
export default function LiquidBottomNav({ items, activeId, onChange, badgeCounts = {} }) {
  const count = items.length
  const activeIndex = Math.max(0, items.findIndex((it) => it.id === activeId))

  const VIEW_W = 500
  const BAR_TOP = 16
  const BAR_H = 74
  const CORNER = 24
  const slotW = VIEW_W / count
  const targetX = slotW * activeIndex + slotW / 2

  const [springState, setSpringState] = useState({ x: targetX, v: 0 })
  const posRef = useRef(targetX)
  const velRef = useRef(0)
  const rafRef = useRef(null)

  useEffect(() => {
    let lastTime = performance.now()
    const stiffness = 210
    const damping = 19

    const step = (now) => {
      const dt = Math.min(0.032, (now - lastTime) / 1000)
      lastTime = now

      const force = (targetX - posRef.current) * stiffness
      const accel = force - velRef.current * damping
      velRef.current += accel * dt
      posRef.current += velRef.current * dt

      const settled =
        Math.abs(targetX - posRef.current) < 0.08 && Math.abs(velRef.current) < 0.15

      if (settled) {
        posRef.current = targetX
        velRef.current = 0
        setSpringState({ x: targetX, v: 0 })
        rafRef.current = null
        return
      }

      setSpringState({ x: posRef.current, v: velRef.current })
      rafRef.current = requestAnimationFrame(step)
    }

    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = requestAnimationFrame(step)
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [targetX])

  const cx = springState.x
  const speed = Math.min(1, Math.abs(springState.v) / 1200)

  // Dynamic liquid curve parameters (widen notch slightly while flowing!)
  const notchHalf = 48 + speed * 10
  const notchDepth = 34 - speed * 4
  const shoulder = 24 + speed * 6

  const leftEdge = Math.max(CORNER + 2, cx - notchHalf)
  const rightEdge = Math.min(VIEW_W - CORNER - 2, cx + notchHalf)

  // Seamless rounded bar path with silky concave cubic Bézier cutout at cx
  const svgPath = [
    `M 0 ${BAR_TOP + CORNER}`,
    `Q 0 ${BAR_TOP} ${CORNER} ${BAR_TOP}`,
    `L ${leftEdge.toFixed(2)} ${BAR_TOP}`,
    `C ${(leftEdge + shoulder).toFixed(2)} ${BAR_TOP}, ${(cx - 28).toFixed(2)} ${(BAR_TOP + notchDepth).toFixed(2)}, ${cx.toFixed(2)} ${(BAR_TOP + notchDepth).toFixed(2)}`,
    `C ${(cx + 28).toFixed(2)} ${(BAR_TOP + notchDepth).toFixed(2)}, ${(rightEdge - shoulder).toFixed(2)} ${BAR_TOP}, ${rightEdge.toFixed(2)} ${BAR_TOP}`,
    `L ${VIEW_W - CORNER} ${BAR_TOP}`,
    `Q ${VIEW_W} ${BAR_TOP} ${VIEW_W} ${BAR_TOP + CORNER}`,
    `L ${VIEW_W} ${BAR_H - CORNER}`,
    `Q ${VIEW_W} ${BAR_H} ${VIEW_W - CORNER} ${BAR_H}`,
    `L ${CORNER} ${BAR_H}`,
    `Q 0 ${BAR_H} 0 ${BAR_H - CORNER}`,
    `Z`,
  ].join(' ')

  const orbLeftPct = (cx / VIEW_W) * 100
  const orbStretchX = 1 + speed * 0.14
  const orbStretchY = 1 - speed * 0.08
  const ActiveIcon = items[activeIndex]?.icon

  return (
    <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 z-30 h-[74px] select-none">
      {/* Curved liquid bar surface with soft physical drop shadow */}
      <svg
        viewBox={`0 0 ${VIEW_W} ${BAR_H}`}
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
        style={{
          filter:
            'drop-shadow(0 10px 24px rgba(15, 23, 42, 0.11)) drop-shadow(0 2px 6px rgba(29, 78, 216, 0.07))',
        }}
      >
        <defs>
          <linearGradient id="liquidBarFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#FAFBFD" />
          </linearGradient>
        </defs>
        <path
          d={svgPath}
          fill="url(#liquidBarFill)"
          stroke="rgba(226, 232, 240, 0.65)"
          strokeWidth="1"
        />
      </svg>

      {/* Floating Royal Blue Orb riding the liquid notch */}
      <div
        className="pointer-events-none absolute top-[-1px] z-20 flex h-[44px] w-[44px] items-center justify-center rounded-full bg-gradient-to-br from-[#2563EB] via-[#1D4ED8] to-[#1E3A8A] text-white"
        style={{
          left: `${orbLeftPct}%`,
          transform: `translate(-50%, 0) scale(${orbStretchX.toFixed(3)}, ${orbStretchY.toFixed(3)})`,
          boxShadow:
            'inset 0 1px 0 rgba(255,255,255,0.35), 0 10px 22px -4px rgba(29,78,216,0.52), 0 3px 8px rgba(15,23,42,0.12)',
        }}
      >
        {ActiveIcon && (
          <ActiveIcon
            key={activeId}
            className="animate-nav-pop h-[20px] w-[20px]"
            strokeWidth={2.35}
          />
        )}
      </div>

      {/* Interactive Tab Hit Targets & Labels */}
      <div className="relative z-10 flex h-full items-end pb-[7px]">
        {items.map((item) => {
          const Icon = item.icon
          const active = item.id === activeId
          const badge = badgeCounts[item.id] || 0
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className="pointer-events-auto relative flex h-[56px] flex-1 flex-col items-center justify-end gap-0.5 pb-0.5 focus:outline-none"
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
            >
              {/* Inactive icon fades smoothly away while active orb takes over */}
              <div
                className={`relative flex h-6 w-6 items-center justify-center transition-all duration-200 ${
                  active
                    ? 'pointer-events-none -translate-y-3 scale-75 opacity-0'
                    : 'translate-y-0 scale-100 text-slate-400 opacity-100 hover:text-slate-700'
                }`}
              >
                <Icon className="h-[19px] w-[19px]" strokeWidth={2} />
                {badge > 0 && (
                  <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
                )}
              </div>

              <span
                className={`text-[9.5px] leading-none transition-all duration-200 ${
                  active
                    ? 'translate-y-0 font-bold text-blue-700'
                    : 'font-medium text-slate-400'
                }`}
              >
                {item.label}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
