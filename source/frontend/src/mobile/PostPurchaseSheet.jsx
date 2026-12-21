import React, { useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  ArrowDown,
  Clock,
  Truck,
  Sparkles,
  Check,
  Receipt,
  Home,
  Plus,
} from 'lucide-react'
import { formatVND } from './productsVi'
import { applyPostPurchaseUpsell } from '../lib/apiClient'
import ProductArt from './ProductArt'
import { AnimatedCheckSuccess, ConfettiBurst } from './MotionPrimitives'

function formatTimer(totalSecs) {
  const m = String(Math.floor(totalSecs / 60)).padStart(2, '0')
  const s = String(totalSecs % 60).padStart(2, '0')
  return `${m}:${s}`
}

/**
 * Scene #1: Post-purchase Cross-sell ("Đặt hàng thành công & Gợi ý hoàn thiện đơn")
 * - Hero confirmation with order ID (#NC-2048) & live 14:59 countdown timer
 * - AI Cross-sell card (border #DBEAFE) showing Purchased Product A -> 3 complementary B items
 * - 1-click "+ Thêm vào đơn này (1-click)" appends directly to the confirmed order (no extra shipping)
 * - Fixed footer: "Xem đơn hàng" (toggles receipt view) + Royal Blue "Hoàn tất & Về trang chủ"
 */
export default function PostPurchaseSheet({
  onOrderUpdated,
  paidTotal,
  orderId = '#NC-2048',
  purchasedItems = [],
  allProducts = [],
  mlRecommendations = [],
  aiCellShort = 'AI Cross-Sell',
  isBackendSynced = false,
  onFinish,
  onShowToast,
}) {
  const [secsLeft, setSecsLeft] = useState(14 * 60 + 59)
  const [addedCodes, setAddedCodes] = useState([])
  const [showReceipt, setShowReceipt] = useState(false)

  useEffect(() => {
    const id = setInterval(() => {
      setSecsLeft((s) => (s > 0 ? s - 1 : 0))
    }, 1000)
    return () => clearInterval(id)
  }, [])

  // Primary purchased item A (fallback to Regency Cake Stand 22423 if empty)
  const itemA = useMemo(() => {
    return (
      purchasedItems.find((x) => !x.isAddon) ||
      purchasedItems[0] ||
      allProducts.find((x) => x.stockCode === '22423') ||
      allProducts[0]
    )
  }, [purchasedItems, allProducts])

  // 3 complementary B suggestions driven by real ML recommendations (no hardcoded SKU rule-base)
  const recsB = useMemo(() => {
    const used = new Set(purchasedItems.map((x) => x.stockCode))
    if (itemA?.stockCode) used.add(itemA.stockCode)

    const picked = []
    for (const r of mlRecommendations) {
      if (!used.has(r.stockCode)) {
        picked.push(r)
        used.add(r.stockCode)
      }
      if (picked.length >= 3) break
    }
    if (picked.length < 3) {
      for (const p of allProducts) {
        if (!used.has(p.stockCode) && p.isAddon) {
          picked.push(p)
          used.add(p.stockCode)
        }
        if (picked.length >= 3) break
      }
    }
    return picked.slice(0, 3)
  }, [allProducts, purchasedItems, itemA, mlRecommendations])

  const addedItems = useMemo(
    () => recsB.filter((r) => addedCodes.includes(r.stockCode)),
    [recsB, addedCodes]
  )

  const originalTotalGbp = useMemo(
    () => purchasedItems.reduce((s, it) => s + it.price * (it.qty || 1), 0),
    [purchasedItems]
  )
  const upsellTotalGbp = useMemo(
    () => addedItems.reduce((s, it) => s + it.price * 0.8, 0),
    [addedItems]
  )
  const finalTotalGbp = (paidTotal ?? originalTotalGbp) + upsellTotalGbp

  const handleAddOneClick = async (prod) => {
    if (addedCodes.includes(prod.stockCode)) return
    setAddedCodes((prev) => [...prev, prod.stockCode])
    if (isBackendSynced && orderId) {
      try {
        await applyPostPurchaseUpsell(orderId, {
          addonStockCode: prod.stockCode,
          discountPct: 20.0,
        })
        onOrderUpdated?.()
      } catch {
        setAddedCodes(prev => prev.filter(code => code !== prod.stockCode))
        onShowToast?.('Không thể thêm sản phẩm vào đơn.')
        return
      }
    }
    onShowToast?.(`Đã gộp ${prod.nameVi} vào đơn ${orderId}`)
  }

  return (
    <div className="animate-fade-in absolute inset-0 z-50 flex flex-col bg-[#F6F8FC]">
      {/* Scrollable Body */}
      <div className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-4 pb-28 pt-5">
        {/* 1. HERO XÁC NHẬN ĐƠN */}
        <div className="animate-sheet-spring shadow-card relative overflow-hidden rounded-[28px] border border-emerald-100 bg-white px-5 pb-5 pt-6 text-center">
          <ConfettiBurst />
          <AnimatedCheckSuccess size={68} />
          <h2 className="mt-4 text-[19px] font-extrabold tracking-tight text-slate-900">
            Đặt hàng thành công! <span className="font-mono text-emerald-700">{orderId}</span>
          </h2>
          <p className="mt-1.5 text-[12px] font-medium leading-relaxed text-slate-500">
            Đơn hàng của bạn sẽ giữ ưu đãi mua kèm trong
          </p>
          <div className="animate-urgency-pulse mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-rose-600">
            <Clock className="h-3.5 w-3.5" strokeWidth={2.3} />
            <span className="font-mono text-[13px] font-extrabold tracking-wider">
              {formatTimer(secsLeft)}
            </span>
          </div>
        </div>

        {/* Toggleable Order Receipt Summary */}
        {showReceipt && (
          <div className="animate-sheet-up shadow-card rounded-[24px] border border-slate-200/80 bg-white p-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <p className="flex items-center gap-1.5 text-[12.5px] font-extrabold text-slate-900">
                <Receipt className="h-4 w-4 text-blue-700" />
                Tóm tắt đơn hàng {orderId}
              </p>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                Freeship gộp đơn
              </span>
            </div>
            <div className="mt-2.5 space-y-2 text-[11.5px]">
              {purchasedItems.map((it) => (
                <div key={it.stockCode} className="flex justify-between gap-2 text-slate-700">
                  <span className="truncate">
                    {it.nameVi} <span className="text-slate-400">×{it.qty || 1}</span>
                  </span>
                  <span className="shrink-0 font-semibold">{formatVND(it.price * (it.qty || 1))}</span>
                </div>
              ))}
              {addedItems.map((it) => (
                <div key={it.stockCode} className="flex justify-between gap-2 text-blue-700">
                  <span className="truncate">
                    + {it.nameVi} <span className="rounded bg-rose-50 px-1 text-[9px] font-bold text-rose-600">-20%</span>
                  </span>
                  <span className="shrink-0 font-bold">{formatVND(it.price * 0.8)}</span>
                </div>
              ))}
              <div className="flex justify-between border-t border-slate-100 pt-2 text-[13px] font-extrabold text-slate-900">
                <span>Tổng đơn hàng</span>
                <span className="text-blue-700">{formatVND(finalTotalGbp)}</span>
              </div>
            </div>
          </div>
        )}

        {/* 2. CARD AI CROSS-SELL (Viền xanh nhạt #DBEAFE) */}
        <div className="shadow-card rounded-[28px] border-2 border-[#DBEAFE] bg-gradient-to-b from-[#EFF6FF]/90 via-white to-white p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-700 px-2.5 py-1 text-[10px] font-bold text-white shadow-xs">
              <Truck className="h-3 w-3" />
              Mua thêm không mất thêm phí ship
            </span>
            <span className="inline-flex items-center gap-0.5 text-[9.5px] font-bold text-blue-700">
              <Sparkles className="h-3 w-3" />
              {aiCellShort}
            </span>
          </div>

          {/* Product A just purchased */}
          {itemA && (
            <div className="mt-3.5 flex items-center gap-3 rounded-2xl border border-slate-200/70 bg-white p-2.5 shadow-xs">
              <ProductArt product={itemA} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-[9.5px] font-bold uppercase tracking-wider text-emerald-600">
                  Bạn vừa mua (A)
                </p>
                <p className="truncate text-[12.5px] font-extrabold text-slate-900">
                  {itemA.nameVi}
                </p>
                <p className="text-[11px] font-semibold text-slate-500">
                  {formatVND(itemA.price)}
                </p>
              </div>
              <span className="rounded-full bg-emerald-50 p-1.5 text-emerald-600">
                <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
              </span>
            </div>
          )}

          {/* Connecting Flow Arrow */}
          <div className="my-2 flex items-center justify-center gap-2">
            <div className="h-px flex-1 bg-blue-100" />
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-100 text-blue-700 shadow-xs">
              <ArrowDown className="h-3.5 w-3.5" strokeWidth={2.6} />
            </div>
            <div className="h-px flex-1 bg-blue-100" />
          </div>

          <p className="mb-2.5 text-center text-[11px] font-bold text-blue-900">
            3 sản phẩm bổ trợ hoàn hảo (B) — gộp chung gói hàng miễn phí ship
          </p>

          {/* 3. CÁC THẺ GỢI Ý B (-20% + 1-click add) */}
          <div className="space-y-2.5">
            {recsB.map((prod) => {
              const isAdded = addedCodes.includes(prod.stockCode)
              const discounted = prod.price * 0.8
              return (
                <div
                  key={prod.stockCode}
                  className={`rounded-2xl border p-2.5 transition ${
                    isAdded
                      ? 'border-emerald-200 bg-emerald-50/40'
                      : 'border-slate-200/75 bg-white shadow-xs'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <ProductArt product={prod} size="sm" badgeText="-20%" />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-[12.5px] font-bold text-slate-900">
                        {prod.nameVi}
                      </p>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[9.5px] font-extrabold text-rose-600">
                          -20%
                        </span>
                        <span className="text-[13px] font-extrabold text-blue-700">
                          {formatVND(discounted)}
                        </span>
                        <span className="text-[10px] text-slate-400 line-through">
                          {formatVND(prod.price)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => handleAddOneClick(prod)}
                    disabled={isAdded}
                    className={`mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-full py-2 text-[11.5px] font-bold transition active:scale-[0.98] ${
                      isAdded
                        ? 'bg-emerald-600 text-white'
                        : 'border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-700 hover:text-white'
                    }`}
                  >
                    {isAdded ? (
                      <>
                        <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
                        <span>Đã thêm vào đơn {orderId}</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" strokeWidth={2.6} />
                        <span>Thêm vào đơn này (1-click)</span>
                      </>
                    )}
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* 4. FOOTER CỐ ĐỊNH */}
      <div className="absolute bottom-0 left-0 right-0 flex items-center gap-2.5 border-t border-slate-200/80 bg-white/95 px-4 py-3.5 backdrop-blur-xl">
        <button
          onClick={() => setShowReceipt((v) => !v)}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white py-3 text-[12px] font-bold text-slate-800 shadow-xs transition hover:bg-slate-50 active:scale-[0.98]"
        >
          <Receipt className="h-4 w-4 text-slate-600" />
          <span>{showReceipt ? 'Ẩn đơn hàng' : 'Xem đơn hàng'}</span>
        </button>
        <button
          onClick={onFinish}
          className="shadow-cta inline-flex flex-[1.4] items-center justify-center gap-1.5 rounded-full bg-blue-700 py-3 text-[12px] font-bold text-white transition hover:bg-blue-800 active:scale-[0.98]"
        >
          <Home className="h-4 w-4" />
          <span>Hoàn tất &amp; Về trang chủ</span>
        </button>
      </div>
    </div>
  )
}
