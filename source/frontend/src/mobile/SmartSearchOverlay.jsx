import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Search, X, Sparkles, Plus, TrendingUp, Check } from 'lucide-react'
import { formatGBP } from '../lib/scoring'
import { fetchSmartSearch } from '../lib/apiClient'
import ProductArt from './ProductArt'

const POPULAR_KEYWORDS = [
  'Đèn nến trái tim',
  'Kệ bánh 3 tầng',
  'Giấy gói Noel',
  'Túi đựng cơm',
]

/**
 * Scene #5: Search-based Cross-sell ("Tìm kiếm thông minh")
 * Calls real Backend ML API: GET /api/search?q=... (zero rule-base SKU map!).
 */
export default function SmartSearchOverlay({
  query,
  onChangeQuery,
  onClose,
  allProducts = [],
  fallbackRecs = [],
  context = {},
  cart = [],
  onSelectProduct,
  onAddToCart,
}) {
  const inputRef = useRef(null)
  const [liveComplements, setLiveComplements] = useState(null)
  const [isLive, setIsLive] = useState(false)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const trimmed = query.trim()

  useEffect(() => {
    if (!trimmed) {
      setLiveComplements(null)
      setIsLive(false)
      return
    }
    let cancelled = false
    const t = setTimeout(() => {
      fetchSmartSearch(trimmed, {
        country: context.country,
        isPeakSeason: context.isPeakSeason,
      })
        .then((res) => {
          if (cancelled) return
          const byCode = new Map(allProducts.map((p) => [p.stockCode, p]))
          const mapped = (res.cross_sell_complements || [])
            .map((r) => {
              const meta = byCode.get(r.stockCode)
              return meta ? { ...meta, mlProb: r.prob } : null
            })
            .filter(Boolean)
          if (mapped.length > 0) {
            setLiveComplements(mapped)
            setIsLive(true)
          }
        })
        .catch(() => {
          if (!cancelled) {
            setLiveComplements(null)
            setIsLive(false)
          }
        })
    }, 180)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [trimmed, context.country, context.isPeakSeason, allProducts])

  const results = useMemo(() => {
    if (!trimmed) return []
    const q = trimmed.toLowerCase()
    return allProducts.filter(
      (p) =>
        p.nameVi.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.stockCode.toLowerCase().includes(q) ||
        p.catLabel.toLowerCase().includes(q)
    )
  }, [trimmed, allProducts])

  const complements = useMemo(
    () => (liveComplements && liveComplements.length > 0 ? liveComplements : fallbackRecs.slice(0, 3)),
    [liveComplements, fallbackRecs]
  )

  const bestsellers = useMemo(
    () => allProducts.filter((p) => !p.isAddon).slice(0, 4),
    [allProducts]
  )

  const renderCard = (p) => {
    const inCart = cart.find((x) => x.stockCode === p.stockCode)
    return (
      <div
        key={p.stockCode}
        onClick={() => onSelectProduct(p)}
        className="group flex cursor-pointer flex-col rounded-[20px] border border-slate-200/70 bg-white p-2.5 shadow-card transition hover:border-blue-200"
      >
        <ProductArt product={p} size="md" showCode badgeText={p.isAddon ? 'Add-on' : null} />
        <p className="mt-2 line-clamp-2 text-[11.5px] font-bold leading-snug text-slate-900">
          {p.nameVi}
        </p>
        <div className="mt-auto flex items-end justify-between pt-2">
          <div>
            <p className="text-[12.5px] font-extrabold text-blue-700">{p.priceVnd}</p>
            <p className="font-mono text-[9px] text-slate-400">{formatGBP(p.price)}</p>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation()
              onAddToCart(p)
            }}
            className={`flex h-7 w-7 items-center justify-center rounded-full text-white transition active:scale-90 ${
              inCart ? 'bg-emerald-600' : 'bg-blue-700'
            }`}
          >
            {inCart ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="animate-search-enter absolute inset-0 z-50 flex flex-col bg-[#F6F8FC]">
      {/* 1. TOP FOCUSED SEARCH BAR + CANCEL */}
      <div className="flex items-center gap-2 border-b border-slate-200/75 bg-white px-4 py-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-700" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => onChangeQuery(e.target.value)}
            placeholder="Tìm đèn nến, kệ bánh, noel..."
            className="w-full rounded-full border border-blue-200 bg-blue-50/40 py-2.5 pl-10 pr-8 text-[12.5px] font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10"
          />
          {query && (
            <button
              onClick={() => onChangeQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full bg-slate-200/80 p-1 text-slate-600 hover:bg-slate-300"
              aria-label="Xóa từ khóa"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
        <button
          onClick={onClose}
          className="shrink-0 px-1 py-1 text-[12.5px] font-bold text-blue-700 hover:text-blue-900"
        >
          Hủy
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-4 pb-8 pt-3.5">
        {/* 2. POPULAR KEYWORD CHIPS */}
        <div>
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
            <TrendingUp className="h-3.5 w-3.5 text-blue-700" />
            Từ khóa phổ biến
          </p>
          <div className="flex flex-wrap gap-1.5">
            {POPULAR_KEYWORDS.map((kw) => {
              const active = trimmed.toLowerCase() === kw.toLowerCase()
              return (
                <button
                  key={kw}
                  onClick={() => onChangeQuery(kw)}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? 'bg-blue-700 text-white shadow-xs'
                      : 'border border-slate-200/80 bg-white text-slate-700 hover:border-blue-200'
                  }`}
                >
                  {kw}
                </button>
              )
            })}
          </div>
        </div>

        {/* 3. RESULTS & INTERLEAVED CROSS-SELL */}
        {!trimmed ? (
          <div className="space-y-3">
            <div className="rounded-3xl border border-blue-100 bg-gradient-to-br from-[#EFF6FF] to-white p-3.5 shadow-card">
              <p className="flex items-center gap-1.5 text-[12px] font-extrabold text-blue-950">
                <Sparkles className="h-3.5 w-3.5 text-blue-700" />
                Gợi ý mua kèm được tìm nhiều
              </p>
              <div className="no-scrollbar mt-2.5 flex gap-2 overflow-x-auto pb-0.5">
                {fallbackRecs.slice(0, 3).map((rec) => (
                  <button
                    key={rec.stockCode}
                    onClick={() => onAddToCart(rec)}
                    className="flex min-w-[152px] shrink-0 items-center gap-2 rounded-2xl bg-white p-2 text-left shadow-xs ring-1 ring-blue-100 active:scale-95"
                  >
                    <ProductArt product={rec} size="xs" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[10.5px] font-bold text-slate-900">{rec.nameVi}</p>
                      <p className="text-[10px] font-extrabold text-blue-700">+ {rec.priceVnd}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <p className="text-[12.5px] font-extrabold text-slate-900">Sản phẩm bán chạy</p>
            <div className="grid grid-cols-2 gap-2.5">{bestsellers.map(renderCard)}</div>
          </div>
        ) : results.length > 0 ? (
          <div className="space-y-4">
            <p className="text-[11.5px] font-semibold text-slate-500">
              Tìm thấy <span className="font-bold text-slate-900">{results.length}</span> kết quả cho &ldquo;{trimmed}&rdquo;
            </p>

            {/* First batch of results */}
            <div className="grid grid-cols-2 gap-2.5">
              {results.slice(0, 2).map(renderCard)}
            </div>

            {/* 4. INTERLEAVED BLUE GRADIENT CROSS-SELL BLOCK */}
            <div className="rounded-[24px] border border-blue-100 bg-gradient-to-br from-[#DBEAFE]/70 via-[#EFF6FF] to-white p-3.5 shadow-card">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[12px] font-extrabold text-blue-950">
                  <Sparkles className="h-3.5 w-3.5 text-blue-700" />
                  Thường được tìm &amp; mua cùng &ldquo;{trimmed}&rdquo;
                </p>
                <span className="shrink-0 rounded-full bg-blue-700 px-2 py-0.5 text-[9px] font-bold text-white">
                  {isLive ? 'LIVE ML' : 'AI'}
                </span>
              </div>

              <div className="mt-2.5 space-y-2">
                {complements.map((b) => (
                  <div
                    key={b.stockCode}
                    onClick={() => onSelectProduct(b)}
                    className="flex cursor-pointer items-center gap-2.5 rounded-2xl bg-white p-2 shadow-xs ring-1 ring-blue-100/80 transition hover:ring-blue-300"
                  >
                    <ProductArt product={b} size="xs" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11.5px] font-bold text-slate-900">{b.nameVi}</p>
                      <p className="text-[10.5px] font-extrabold text-blue-700">{b.priceVnd}</p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        onAddToCart(b)
                      }}
                      className="rounded-full bg-blue-700 px-2.5 py-1 text-[10px] font-bold text-white active:scale-95"
                    >
                      + Thêm
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Remaining results */}
            {results.length > 2 && (
              <div className="grid grid-cols-2 gap-2.5">
                {results.slice(2, 20).map(renderCard)}
              </div>
            )}
          </div>
        ) : (
          /* 5. EMPTY STATE WITH BESTSELLERS & GIFT COMBO ALTERNATIVES */
          <div className="space-y-4">
            <div className="shadow-card rounded-[24px] border border-slate-200/70 bg-white px-4 py-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <Search className="h-5 w-5" />
              </div>
              <p className="mt-2.5 text-[13.5px] font-extrabold text-slate-900">
                Không tìm thấy &ldquo;{trimmed}&rdquo;
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Thử chọn một từ khóa gợi ý phía trên hoặc xem các sản phẩm thay thế bên dưới nhé!
              </p>
            </div>

            <div className="rounded-[24px] border border-blue-100 bg-gradient-to-br from-[#EFF6FF] to-white p-3.5 shadow-card">
              <p className="mb-2.5 flex items-center gap-1.5 text-[12px] font-extrabold text-blue-950">
                <Sparkles className="h-3.5 w-3.5 text-blue-700" />
                Sản phẩm bán chạy &amp; combo quà tặng thay thế
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {bestsellers.map(renderCard)}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
