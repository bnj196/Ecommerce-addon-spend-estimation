import React, { useMemo, useState } from 'react'
import {
  ArrowLeft,
  Heart,
  Star,
  Plus,
  Minus,
  Check,
  Sparkles,
  ShoppingCart,
  MessageCircle,
} from 'lucide-react'
import { formatGBP } from '../lib/scoring'
import { formatVND } from './productsVi'
import ProductArt from './ProductArt'

const VARIANTS = [
  { id: 'std', label: 'Tiêu chuẩn', extraGbp: 0 },
  { id: 'gift', label: 'Kèm nơ & thiệp', extraGbp: 0.6 },
  { id: 'box', label: 'Hộp quà cao cấp', extraGbp: 1.5 },
]

/**
 * Scene #6: Product-detail Cross-sell (PDP)
 * - Floating Back & Heart buttons, SKU badge, pastel hero artwork
 * - Vietnamese title, original English description, star rating + dataset orders, VND & GBP prices
 * - Variant pills + Quantity stepper
 * - Visual "Thường được mua cùng" ([A] + [B1] + [B2]) with checkboxes, instant 15% combo pricing
 * - Sticky bottom bar with Chat + Cart icons & Royal Blue "Thêm vào giỏ hàng"
 */
export default function ProductDetailSheet({
  product,
  bundleItems = [],
  cartCount = 0,
  onClose,
  onAddToCart,
  onOpenCart,
  onShowToast,
}) {
  const [liked, setLiked] = useState(false)
  const [qty, setQty] = useState(1)
  const [variantId, setVariantId] = useState('std')
  const [checkedMap, setCheckedMap] = useState(() => {
    const init = { [product.stockCode]: true }
    bundleItems.forEach((b) => {
      init[b.stockCode] = true
    })
    return init
  })

  const variant = VARIANTS.find((v) => v.id === variantId) || VARIANTS[0]
  const baseUnitGbp = (product.salePrice ?? product.price) + variant.extraGbp

  const comboProducts = useMemo(() => [product, ...bundleItems], [product, bundleItems])

  const selectedCombo = useMemo(
    () => comboProducts.filter((p) => !!checkedMap[p.stockCode]),
    [comboProducts, checkedMap]
  )

  const comboRawGbp = useMemo(
    () =>
      selectedCombo.reduce((sum, p) => {
        if (p.stockCode === product.stockCode) return sum + baseUnitGbp
        return sum + p.price
      }, 0),
    [selectedCombo, product.stockCode, baseUnitGbp]
  )

  const hasDiscount = selectedCombo.length >= 2
  const comboFinalGbp = hasDiscount ? comboRawGbp * 0.85 : comboRawGbp

  const toggleItem = (code) => {
    setCheckedMap((prev) => ({ ...prev, [code]: !prev[code] }))
  }

  const handleAddCombo = () => {
    if (selectedCombo.length === 0) return
    const factor = hasDiscount ? 0.85 : 1
    selectedCombo.forEach((item) => {
      const price = item.stockCode === product.stockCode ? baseUnitGbp * factor : item.price * factor
      onAddToCart({ ...item, price }, item.stockCode === product.stockCode ? qty : 1, true)
    })
    onShowToast?.(
      hasDiscount
        ? `Đã thêm combo ${selectedCombo.length} món (tiết kiệm 15%)`
        : `Đã thêm ${product.nameVi}`
    )
    onClose()
    onOpenCart()
  }

  return (
    <div className="animate-sheet-spring absolute inset-0 z-50 flex flex-col bg-[#F6F8FC]">
      {/* Scrollable Body */}
      <div className="no-scrollbar flex-1 overflow-y-auto pb-28">
        {/* 1. HERO ARTWORK + FLOATING BACK & HEART */}
        <div className="relative px-4 pt-3">
          <button
            onClick={onClose}
            className="shadow-card absolute left-7 top-6 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-slate-800 backdrop-blur transition active:scale-90"
            aria-label="Quay lại"
          >
            <ArrowLeft className="h-4.5 w-4.5" strokeWidth={2.3} />
          </button>
          <button
            onClick={() => setLiked((v) => !v)}
            className="press-spring shadow-card absolute right-7 top-6 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-slate-700 backdrop-blur"
            aria-label="Yêu thích"
          >
            <Heart
              key={liked ? 'liked' : 'unliked'}
              className={`h-4.5 w-4.5 transition ${liked ? 'animate-heart-burst fill-rose-500 text-rose-500' : 'text-slate-600'}`}
              strokeWidth={2.1}
            />
          </button>

          <ProductArt
            product={product}
            size="lg"
            showCode
            badgeText={product.isAddon ? 'Add-on' : product.catLabel}
          />
        </div>

        <div className="space-y-4 px-4 pt-4">
          {/* 2. PRODUCT INFO */}
          <div>
            <h2 className="text-[19px] font-extrabold leading-snug tracking-tight text-slate-900">
              {product.nameVi}
            </h2>
            <p className="mt-0.5 text-[11px] font-medium text-slate-400">
              {product.description} · SKU: <span className="font-mono">{product.stockCode}</span>
            </p>

            <div className="mt-3 flex items-center justify-between">
              <div className="flex items-baseline gap-2">
                <span className="text-[22px] font-extrabold tracking-tight text-blue-700">
                  {formatVND(baseUnitGbp)}
                </span>
                <span className="font-mono text-[12px] font-semibold text-slate-400">
                  {formatGBP(baseUnitGbp)}
                </span>
              </div>
              <div className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                <span>4.9</span>
                <span className="text-amber-600/75">
                  · {product.orders?.toLocaleString() || 120} đơn
                </span>
              </div>
            </div>
          </div>

          {/* 3. VARIANT & QUANTITY SELECTOR */}
          <div className="shadow-card space-y-3 rounded-[22px] border border-slate-200/70 bg-white p-3.5">
            <div>
              <p className="mb-2 text-[11px] font-bold text-slate-700">Phân loại đóng gói</p>
              <div className="flex flex-wrap gap-1.5">
                {VARIANTS.map((v) => {
                  const active = v.id === variantId
                  return (
                    <button
                      key={v.id}
                      onClick={() => setVariantId(v.id)}
                      className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                        active
                          ? 'bg-blue-700 text-white shadow-xs'
                          : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-200'
                      }`}
                    >
                      {v.label}
                      {v.extraGbp > 0 && ` (+${formatVND(v.extraGbp)})`}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
              <span className="text-[11.5px] font-bold text-slate-700">Số lượng</span>
              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-700 active:scale-90"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-6 text-center font-mono text-[13px] font-extrabold text-slate-900">
                  {qty}
                </span>
                <button
                  onClick={() => setQty((q) => q + 1)}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-700 text-white active:scale-90"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* 4. FREQUENTLY BOUGHT TOGETHER ([A] + [B1] + [B2]) */}
          {bundleItems.length > 0 && (
            <div className="shadow-card rounded-[24px] border border-blue-100 bg-gradient-to-b from-[#EFF6FF]/75 via-white to-white p-4">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-slate-900">
                  <Sparkles className="h-4 w-4 text-blue-700" />
                  Thường được mua cùng
                </p>
                <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[9.5px] font-bold text-white">
                  Tiết kiệm 15%
                </span>
              </div>

              {/* Visual A + B1 + B2 Row */}
              <div className="mt-3 flex items-center justify-center gap-2">
                {comboProducts.map((item, idx) => {
                  const checked = !!checkedMap[item.stockCode]
                  return (
                    <React.Fragment key={item.stockCode}>
                      {idx > 0 && (
                        <Plus className="h-3.5 w-3.5 shrink-0 text-slate-400" strokeWidth={2.5} />
                      )}
                      <button
                        onClick={() => toggleItem(item.stockCode)}
                        className={`relative rounded-2xl p-1 transition ${
                          checked ? 'ring-2 ring-blue-600 bg-white' : 'opacity-45 grayscale'
                        }`}
                      >
                        <ProductArt product={item} size="sm" />
                        {checked && (
                          <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-blue-700 text-white shadow">
                            <Check className="h-2.5 w-2.5" strokeWidth={3} />
                          </span>
                        )}
                      </button>
                    </React.Fragment>
                  )
                })}
              </div>

              {/* Checkboxes list */}
              <div className="mt-3.5 space-y-2">
                {comboProducts.map((item, idx) => {
                  const checked = !!checkedMap[item.stockCode]
                  const priceGbp = item.stockCode === product.stockCode ? baseUnitGbp : item.price
                  return (
                    <button
                      key={item.stockCode}
                      onClick={() => toggleItem(item.stockCode)}
                      className={`flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition ${
                        checked ? 'border-blue-200 bg-blue-50/50' : 'border-slate-100 bg-slate-50/60'
                      }`}
                    >
                      <div
                        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border ${
                          checked ? 'border-blue-700 bg-blue-700 text-white' : 'border-slate-300 bg-white'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                      </div>
                      <p className="min-w-0 flex-1 truncate text-[11px] font-semibold text-slate-800">
                        {idx === 0 && (
                          <span className="mr-1 rounded bg-slate-200 px-1 py-0.5 text-[9px] font-bold text-slate-700">
                            A
                          </span>
                        )}
                        {item.nameVi}
                      </p>
                      <span className="shrink-0 text-[11px] font-extrabold text-blue-700">
                        {formatVND(priceGbp)}
                      </span>
                    </button>
                  )
                })}
              </div>

              {/* Dynamic combo total & CTA */}
              <div className="mt-3 flex items-center justify-between border-t border-blue-100 pt-2.5">
                <div>
                  <p className="text-[10px] font-medium text-slate-500">
                    Tổng combo ({selectedCombo.length} món)
                  </p>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[15px] font-extrabold text-blue-700">
                      {formatVND(comboFinalGbp)}
                    </span>
                    {hasDiscount && (
                      <span className="text-[10px] text-slate-400 line-through">
                        {formatVND(comboRawGbp)}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={handleAddCombo}
                  disabled={selectedCombo.length === 0}
                  className="rounded-full bg-blue-700 px-4 py-2 text-[11.5px] font-bold text-white shadow-sm transition hover:bg-blue-800 active:scale-95 disabled:opacity-40"
                >
                  Thêm cả {selectedCombo.length} vào giỏ
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 5. STICKY BOTTOM BAR */}
      <div className="absolute bottom-0 left-0 right-0 flex items-center gap-2 border-t border-slate-200/80 bg-white/95 px-4 py-3 backdrop-blur-xl">
        <button
          onClick={() => onShowToast?.('Tư vấn viên AI Two-Part luôn sẵn sàng!')}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-xs"
          aria-label="Chat tư vấn"
        >
          <MessageCircle className="h-4.5 w-4.5" />
        </button>
        <button
          onClick={() => {
            onClose()
            onOpenCart()
          }}
          className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-xs"
          aria-label="Giỏ hàng"
        >
          <ShoppingCart className="h-4.5 w-4.5" />
          {cartCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-blue-700 px-1 text-[9px] font-extrabold text-white">
              {cartCount}
            </span>
          )}
        </button>
        <button
          onClick={() => {
            onAddToCart({ ...product, price: baseUnitGbp }, qty)
            onClose()
          }}
          className="btn-shimmer press-spring shadow-cta flex flex-1 items-center justify-center gap-2 rounded-full bg-blue-700 py-3 text-[12.5px] font-bold text-white transition hover:bg-blue-800"
        >
          <ShoppingCart className="h-4 w-4" />
          <span>Thêm vào giỏ hàng</span>
        </button>
      </div>
    </div>
  )
}
