import React, { useMemo, useState } from 'react'
import {
  Search,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  Sparkles,
  Globe2,
  Calendar,
  UserCheck,
  Gift,
  CheckCircle2,
  Info,
} from 'lucide-react'
import catalogData from '../data/catalog.json'
import {
  CATEGORY_META,
  P_THRESHOLD,
  AMT_THRESHOLD,
  simulateTwoPartScore,
  buildAddonBox,
  formatGBP,
  formatPct,
} from '../lib/scoring'

const DEFAULT_CART = [
  {
    ...catalogData.mainProducts.find((p) => p.category === 'KITCHEN_HOME') || catalogData.mainProducts[0],
    qty: 12,
  },
  {
    ...catalogData.mainProducts.find((p) => p.category === 'CHRISTMAS') || catalogData.mainProducts[1],
    qty: 18,
  },
]

export default function StorefrontView() {
  const [selectedCategory, setSelectedCategory] = useState('ALL')
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState(DEFAULT_CART)
  const [addedAddonBox, setAddedAddonBox] = useState(false)
  const [dismissed, setDismissed] = useState(false)

  // Customer context simulating real Checkout input features
  const [country, setCountry] = useState('Germany')
  const [isReturning, setIsReturning] = useState(true)
  const [priorAvgSpend, setPriorAvgSpend] = useState(420)
  const [isPeakSeason, setIsPeakSeason] = useState(true)

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase()
    return catalogData.mainProducts.filter((p) => {
      const catOk = selectedCategory === 'ALL' || p.category === selectedCategory
      const qOk =
        !q ||
        p.description.toLowerCase().includes(q) ||
        p.stockCode.toLowerCase().includes(q)
      return catOk && qOk
    })
  }, [selectedCategory, search])

  const score = useMemo(
    () => simulateTwoPartScore(cart, { country, isReturning, priorAvgSpend, isPeakSeason }),
    [cart, country, isReturning, priorAvgSpend, isPeakSeason]
  )

  const cartCodes = useMemo(() => new Set(cart.map((c) => c.stockCode)), [cart])
  const addonBox = useMemo(
    () => buildAddonBox(catalogData.addonProducts, score.eAmt, cartCodes, score.cellKey),
    [score.eAmt, cartCodes, score.cellKey]
  )

  function addToCart(product) {
    setAddedAddonBox(false)
    setDismissed(false)
    setCart((prev) => {
      const found = prev.find((i) => i.stockCode === product.stockCode)
      if (found) {
        return prev.map((i) =>
          i.stockCode === product.stockCode ? { ...i, qty: i.qty + 6 } : i
        )
      }
      return [...prev, { ...product, qty: 6 }]
    })
  }

  function updateQty(code, delta) {
    setAddedAddonBox(false)
    setDismissed(false)
    setCart((prev) =>
      prev
        .map((i) => (i.stockCode === code ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    )
  }

  function removeItem(code) {
    setAddedAddonBox(false)
    setDismissed(false)
    setCart((prev) => prev.filter((i) => i.stockCode !== code))
  }

  const grandTotal = score.mainSpend + (addedAddonBox && addonBox ? addonBox.total : 0)

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* LEFT: Full Online Retail II Catalog */}
      <div className="space-y-4 xl:col-span-7">
        <div className="card p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Danh mục sản phẩm toàn dataset ({catalogData.mainProducts.length} mẫu đại diện / {catalogData.totalUniqueMain.toLocaleString()} SKU)
              </h2>
              <p className="text-xs text-slate-500">
                Dữ liệu thật trích từ <code>online_retail_II.csv</code> (giá trung vị thực tế theo từng mã StockCode)
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên hoặc StockCode..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          {/* Category filter pills */}
          <div className="mb-4 flex flex-wrap gap-2">
            {Object.entries(CATEGORY_META).map(([key, meta]) => {
              const active = selectedCategory === key
              return (
                <button
                  key={key}
                  onClick={() => setSelectedCategory(key)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {meta.short}
                </button>
              )
            })}
          </div>

          {/* Product Grid */}
          <div className="grid max-h-[640px] grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((p) => {
              const cat = CATEGORY_META[p.category] || CATEGORY_META.OTHER
              const inCart = cart.find((c) => c.stockCode === p.stockCode)
              return (
                <div
                  key={p.stockCode}
                  className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-3.5 transition hover:border-indigo-300 hover:shadow-sm"
                >
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className={`badge border ${cat.bg}`}>{cat.short}</span>
                      <span className="font-mono text-[11px] text-slate-400">#{p.stockCode}</span>
                    </div>
                    <h3 className="line-clamp-2 text-xs font-semibold leading-snug text-slate-800">
                      {p.description}
                    </h3>
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      {p.orders.toLocaleString()} dòng đơn · SL {p.totalQty.toLocaleString()}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                    <span className="text-sm font-bold tabular-nums text-slate-900">
                      {formatGBP(p.price)}
                    </span>
                    <button
                      onClick={() => addToCart(p)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                        inCart
                          ? 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                          : 'bg-slate-900 text-white hover:bg-indigo-600'
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {inCart ? `+6 (${inCart.qty})` : 'Thêm +6'}
                    </button>
                  </div>
                </div>
              )
            })}
            {filteredProducts.length === 0 && (
              <div className="col-span-full py-12 text-center text-sm text-slate-400">
                Không tìm thấy sản phẩm phù hợp.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* RIGHT: Cart + Context + Live Adaptive Checkout */}
      <div className="space-y-4 xl:col-span-5">
        {/* Customer Context Controls */}
        <div className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Ngữ cảnh khách hàng (Input Vector X)</h3>
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
              <Info className="h-3 w-3" /> Mô phỏng Frontend
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="mb-1 flex items-center gap-1 font-medium text-slate-600">
                <Globe2 className="h-3.5 w-3.5" /> Thị trường
              </span>
              <select
                value={country}
                onChange={(e) => {
                  setCountry(e.target.value)
                  setAddedAddonBox(false)
                  setDismissed(false)
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-indigo-500"
              >
                <option value="United Kingdom">United Kingdom (Nội địa)</option>
                <option value="Germany">Germany (Đức — tỷ lệ mua cao)</option>
                <option value="France">France (Pháp)</option>
                <option value="EIRE">EIRE (Ireland)</option>
                <option value="Other">Thị trường quốc tế khác</option>
              </select>
            </label>

            <label className="block text-xs">
              <span className="mb-1 flex items-center gap-1 font-medium text-slate-600">
                <UserCheck className="h-3.5 w-3.5" /> Chi tiêu TB đơn cũ (£)
              </span>
              <input
                type="number"
                min={0}
                max={3000}
                step={50}
                value={priorAvgSpend}
                onChange={(e) => setPriorAvgSpend(Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-indigo-500"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs">
              <span className="font-medium text-slate-700">Khách quay lại</span>
              <input
                type="checkbox"
                checked={isReturning}
                onChange={(e) => setIsReturning(e.target.checked)}
                className="h-4 w-4 rounded accent-indigo-600"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs">
              <span className="flex items-center gap-1 font-medium text-slate-700">
                <Calendar className="h-3.5 w-3.5" /> Mùa lễ hội (T11–12)
              </span>
              <input
                type="checkbox"
                checked={isPeakSeason}
                onChange={(e) => setIsPeakSeason(e.target.checked)}
                className="h-4 w-4 rounded accent-indigo-600"
              />
            </label>
          </div>
        </div>

        {/* Live AI Scoring & 4-Cell Classification */}
        <div className={`card border p-4 ${score.cell.cardClass}`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-semibold text-slate-900">Kết quả chấm điểm Two-Part</h3>
            </div>
            <span className={`badge ${score.cell.badgeClass}`}>{score.cell.title}</span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-white p-3 shadow-xs">
              <p className="text-[11px] font-medium text-slate-500">Xác suất mua kèm</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-slate-900">{formatPct(score.pBuy)}</p>
              <p className="text-[10px] text-slate-400">Ngưỡng: {(P_THRESHOLD * 100).toFixed(1)}%</p>
            </div>
            <div className="rounded-xl bg-white p-3 shadow-xs">
              <p className="text-[11px] font-medium text-slate-500">Chi nếu mua (E_amt)</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-slate-900">{formatGBP(score.eAmt)}</p>
              <p className="text-[10px] text-slate-400">Ngưỡng Q75: £{AMT_THRESHOLD}</p>
            </div>
            <div className="rounded-xl bg-white p-3 shadow-xs">
              <p className="text-[11px] font-medium text-slate-500">Kỳ vọng (P × E_amt)</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-indigo-700">{formatGBP(score.expectedAddon)}</p>
              <p className="text-[10px] text-slate-400">Không bao giờ &lt; 0</p>
            </div>
          </div>

          <div className="mt-3 rounded-xl bg-white/90 p-3 text-xs leading-relaxed text-slate-700">
            <p className="font-semibold text-slate-900">Chiến lược: {score.cell.strategy}</p>
            <p className="mt-1">{score.cell.action}</p>
          </div>
        </div>

        {/* Cart items */}
        <div className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <ShoppingBag className="h-4 w-4 text-slate-600" /> Giỏ hàng chính ({cart.length} SKU · {score.mainQty} món)
            </h3>
            <span className="text-sm font-bold tabular-nums text-slate-900">{formatGBP(score.mainSpend)}</span>
          </div>

          <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
            {cart.map((item) => (
              <div
                key={item.stockCode}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-slate-800">{item.description}</p>
                  <p className="text-[11px] text-slate-500">
                    #{item.stockCode} · {formatGBP(item.price)} / món
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => updateQty(item.stockCode, -3)}
                    className="rounded-md border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="w-7 text-center text-xs font-semibold tabular-nums">{item.qty}</span>
                  <button
                    onClick={() => updateQty(item.stockCode, 3)}
                    className="rounded-md border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                  <button
                    onClick={() => removeItem(item.stockCode)}
                    className="ml-1 rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {cart.length === 0 && (
              <p className="py-4 text-center text-xs text-slate-400">Giỏ hàng đang trống — hãy thêm sản phẩm bên trái.</p>
            )}
          </div>

          {/* Adaptive Add-on Box */}
          {cart.length > 0 && addonBox && !dismissed && (
            <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-900">
                  <Gift className="h-4 w-4 text-indigo-600" />
                  {score.cellKey === 'O4_IT_TIEM_NANG'
                    ? 'Tùy chọn 1-click tối giản (Express Clean)'
                    : `Hộp add-on theo ngân sách ~${formatGBP(addonBox.targetBudget)} (${addonBox.ratioPct}%)`}
                </div>
                <span className="text-xs font-bold tabular-nums text-indigo-700">{formatGBP(addonBox.total)}</span>
              </div>
              <ul className="mt-2 space-y-1.5">
                {addonBox.items.map((a) => (
                  <li key={a.stockCode} className="flex items-center justify-between text-xs text-slate-700">
                    <span className="truncate pr-2">
                      • {a.description} <span className="text-slate-400">×{a.qty}</span>
                    </span>
                    <span className="shrink-0 tabular-nums font-medium">{formatGBP(a.subtotal)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex gap-2">
                {addedAddonBox ? (
                  <div className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 py-2 text-xs font-semibold text-white">
                    <CheckCircle2 className="h-4 w-4" /> Đã thêm vào đơn hàng
                  </div>
                ) : (
                  <>
                    <button
                      onClick={() => setAddedAddonBox(true)}
                      className="flex-1 rounded-lg bg-indigo-600 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
                    >
                      Thêm trọn gói ({formatGBP(addonBox.total)})
                    </button>
                    <button
                      onClick={() => setDismissed(true)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                    >
                      Bỏ qua
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3">
            <span className="text-xs font-medium text-slate-500">Tổng thanh toán dự kiến</span>
            <span className="text-lg font-bold tabular-nums text-slate-900">{formatGBP(grandTotal)}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
