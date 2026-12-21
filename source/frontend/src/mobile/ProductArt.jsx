import React from 'react'
import {
  Gift,
  Sparkles,
  Coffee,
  ShoppingBag,
  Scissors,
  TreePine,
  Flame,
  Package,
  Heart,
  Clock,
  BookOpen,
  Lamp,
  Ribbon,
  Utensils,
} from 'lucide-react'

const CAT_ART = {
  GIFT_DECOR: {
    bg: 'from-[#F5F3FF] via-[#EDE9FE] to-[#E0E7FF]',
    ring: 'bg-white/70',
    iconBg: 'bg-white text-violet-600 shadow-[0_6px_16px_rgba(109,40,217,0.14)]',
    accent: 'text-violet-700',
    dot: 'bg-violet-400',
    Icon: Gift,
  },
  KITCHEN_HOME: {
    bg: 'from-[#F0F9FF] via-[#E0F2FE] to-[#DBEAFE]',
    ring: 'bg-white/75',
    iconBg: 'bg-white text-sky-600 shadow-[0_6px_16px_rgba(2,132,199,0.14)]',
    accent: 'text-sky-700',
    dot: 'bg-sky-400',
    Icon: Coffee,
  },
  CHRISTMAS: {
    bg: 'from-[#FFF1F2] via-[#FFE4E6] to-[#FEF3C7]',
    ring: 'bg-white/70',
    iconBg: 'bg-white text-rose-600 shadow-[0_6px_16px_rgba(225,29,72,0.14)]',
    accent: 'text-rose-700',
    dot: 'bg-rose-400',
    Icon: TreePine,
  },
  STATIONERY_CRAFT: {
    bg: 'from-[#F0FDFA] via-[#CCFBF1] to-[#E0F2FE]',
    ring: 'bg-white/75',
    iconBg: 'bg-white text-teal-600 shadow-[0_6px_16px_rgba(13,148,136,0.14)]',
    accent: 'text-teal-700',
    dot: 'bg-teal-400',
    Icon: Scissors,
  },
  OTHER: {
    bg: 'from-[#FFFBEB] via-[#FEF3C7] to-[#FFEDD5]',
    ring: 'bg-white/75',
    iconBg: 'bg-white text-amber-600 shadow-[0_6px_16px_rgba(217,119,6,0.14)]',
    accent: 'text-amber-700',
    dot: 'bg-amber-400',
    Icon: ShoppingBag,
  },
  ADD_ON: {
    bg: 'from-[#EFF6FF] via-[#DBEAFE] to-[#E0E7FF]',
    ring: 'bg-white/80',
    iconBg: 'bg-blue-700 text-white shadow-[0_6px_16px_rgba(29,78,216,0.28)]',
    accent: 'text-blue-700',
    dot: 'bg-blue-500',
    Icon: Ribbon,
  },
}

function pickProductIcon(product, fallbackIcon) {
  const txt = `${product?.nameVi || ''} ${product?.description || ''}`.toLowerCase()
  if (txt.includes('trái tim') || txt.includes('heart')) return Heart
  if (txt.includes('đèn nến') || txt.includes('t-light') || txt.includes('light')) return Flame
  if (txt.includes('bánh') || txt.includes('cake') || txt.includes('tô ') || txt.includes('bowl')) return Utensils
  if (txt.includes('trà') || txt.includes('tea') || txt.includes('ly sứ') || txt.includes('mug')) return Coffee
  if (txt.includes('đồng hồ') || txt.includes('clock')) return Clock
  if (txt.includes('sổ') || txt.includes('thiệp') || txt.includes('notebook') || txt.includes('card')) return BookOpen
  if (txt.includes('hộp') || txt.includes('box') || txt.includes('bưu chính') || txt.includes('postage')) return Package
  if (txt.includes('giấy gói') || txt.includes('wrap') || txt.includes('ruy băng') || txt.includes('ribbon')) return Gift
  if (txt.includes('đèn')) return Lamp
  if (txt.includes('noel') || txt.includes('christmas') || txt.includes('tuần lộc')) return TreePine
  return fallbackIcon
}

/**
 * Crisp studio-style product artwork card with soft radial highlights,
 * delicate geometric ring, vector icon badge, and optional SKU/tag pills.
 */
export default function ProductArt({
  product,
  size = 'md', // 'xs' | 'sm' | 'md' | 'lg'
  showCode = false,
  badgeText = null,
  className = '',
}) {
  const style = CAT_ART[product?.category] || CAT_ART.OTHER
  const Icon = pickProductIcon(product, style.Icon)

  const dims = {
    xs: { box: 'h-11 w-11 rounded-xl', ring: 'h-8 w-8', iconWrap: 'h-7 w-7 rounded-lg', icon: 'h-3.5 w-3.5' },
    sm: { box: 'h-14 w-14 rounded-2xl', ring: 'h-11 w-11', iconWrap: 'h-8 w-8 rounded-xl', icon: 'h-4 w-4' },
    md: { box: 'h-24 w-full rounded-2xl', ring: 'h-16 w-16', iconWrap: 'h-11 w-11 rounded-2xl', icon: 'h-5 w-5' },
    lg: { box: 'h-52 w-full rounded-3xl', ring: 'h-36 w-36', iconWrap: 'h-20 w-20 rounded-3xl', icon: 'h-9 w-9' },
  }[size]

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br ${style.bg} ${dims.box} ${className}`}
    >
      {/* Subtle studio soft highlight ring */}
      <div className={`pointer-events-none absolute rounded-full ${style.ring} ${dims.ring} blur-[1px]`} />
      {/* Tiny decorative accent dot */}
      {(size === 'md' || size === 'lg') && (
        <span className={`pointer-events-none absolute bottom-3 right-3 h-1.5 w-1.5 rounded-full opacity-50 ${style.dot}`} />
      )}
      {/* Floating crisp vector icon badge */}
      <div
        className={`relative z-10 flex items-center justify-center transition-transform duration-200 group-hover:scale-105 ${style.iconBg} ${dims.iconWrap}`}
      >
        <Icon className={dims.icon} strokeWidth={2.1} />
      </div>

      {/* Subtle SKU tag */}
      {showCode && product?.stockCode && (
        <span className="absolute left-2 top-2 rounded-full bg-white/90 px-1.5 py-0.5 font-mono text-[8.5px] font-semibold text-slate-600 shadow-xs backdrop-blur">
          {product.stockCode}
        </span>
      )}

      {/* Optional corner badge (e.g. Add-on / -35%) */}
      {badgeText && (
        <span className="absolute right-2 top-2 inline-flex items-center gap-0.5 rounded-full bg-blue-700 px-1.5 py-0.5 text-[8px] font-bold tracking-wide text-white shadow-xs">
          {product?.isAddon && <Sparkles className="h-2 w-2" />}
          {badgeText}
        </span>
      )}
    </div>
  )
}
