// Lightweight client-side scoring helper inspired by the trained Two-Part model's
// directional effects (results/driver_ranking.csv) and exact thresholds from
// results/test_decision_matrix.csv (p_threshold ≈ 0.136, amt_threshold ≈ 52 GBP).
// Clearly labeled as interactive frontend simulation until connected to Python API.

export const P_THRESHOLD = 0.136
export const AMT_THRESHOLD = 52.0

export const CATEGORY_META = {
  ALL: { label: 'Tất cả ngành hàng', short: 'Tất cả', color: '#334155', bg: 'bg-slate-100 text-slate-700' },
  CHRISTMAS: { label: 'Giáng sinh & Lễ hội', short: 'Giáng sinh', color: '#be123c', bg: 'bg-rose-50 text-rose-700 border-rose-200' },
  GIFT_DECOR: { label: 'Quà tặng & Trang trí', short: 'Quà & Decor', color: '#7c3aed', bg: 'bg-violet-50 text-violet-700 border-violet-200' },
  KITCHEN_HOME: { label: 'Gia dụng & Nhà bếp', short: 'Gia dụng', color: '#0369a1', bg: 'bg-sky-50 text-sky-700 border-sky-200' },
  STATIONERY_CRAFT: { label: 'Văn phòng phẩm & Thủ công', short: 'VPP & Craft', color: '#0f766e', bg: 'bg-teal-50 text-teal-700 border-teal-200' },
  OTHER: { label: 'Túi xách & Khác', short: 'Khác', color: '#b45309', bg: 'bg-amber-50 text-amber-700 border-amber-200' },
}

export const CELL_META = {
  O1_KHACH_HANG_VANG: {
    short: 'Ô 1 · Vàng',
    title: 'Ô 1: Khách hàng Vàng',
    condition: 'P_buy ≥ 13.6% & E_amt ≥ 52 GBP',
    strategy: 'Upsell gói cao cấp',
    action: 'Gợi ý combo hộp quà sang trọng + giấy gói chủ đề + vận chuyển ưu tiên để tối đa hóa giá trị đơn.',
    color: '#059669',
    badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    cardClass: 'border-emerald-200 bg-emerald-50/50',
  },
  O2_TIEM_NANG_CHI_LON: {
    short: 'Ô 2 · Chi lớn',
    title: 'Ô 2: Tiềm năng chi lớn',
    condition: 'P_buy < 13.6% & E_amt ≥ 52 GBP',
    strategy: 'Phá rào Y = 0',
    action: 'Hiển thị ưu đãi có điều kiện (VD: giảm 50% phí gói quà hoặc miễn phí túi quà cơ bản khi đạt ngưỡng đơn chính).',
    color: '#d97706',
    badgeClass: 'bg-amber-50 text-amber-700 border border-amber-200',
    cardClass: 'border-amber-200 bg-amber-50/50',
  },
  O3_DE_CHOT_DON_NHO: {
    short: 'Ô 3 · Chốt nhỏ',
    title: 'Ô 3: Dễ chốt đơn nhỏ',
    condition: 'P_buy ≥ 13.6% & E_amt < 52 GBP',
    strategy: 'Nâng hạng giỏ quà (Bundle)',
    action: 'Gợi ý nâng cấp từ túi/giấy gói lẻ sang combo nhiều món kèm ưu đãi theo bậc.',
    color: '#2563eb',
    badgeClass: 'bg-blue-50 text-blue-700 border border-blue-200',
    cardClass: 'border-blue-200 bg-blue-50/50',
  },
  O4_IT_TIEM_NANG: {
    short: 'Ô 4 · Tối giản',
    title: 'Ô 4: Ít tiềm năng',
    condition: 'P_buy < 13.6% & E_amt < 52 GBP',
    strategy: 'Gợi ý tối giản',
    action: 'Chỉ hiển thị tùy chọn 1-click add-on giá rẻ (hoặc chế độ thanh toán sạch Express Clean), tránh pop-up.',
    color: '#64748b',
    badgeClass: 'bg-slate-100 text-slate-700 border border-slate-200',
    cardClass: 'border-slate-200 bg-slate-50/70',
  },
}

export function formatGBP(value) {
  const n = Number(value) || 0
  return `£${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function formatPct(value, digits = 1) {
  const n = Number(value) || 0
  return `${(n * 100).toFixed(digits)}%`
}

function sigmoid(z) {
  return 1 / (1 + Math.exp(-Math.max(-15, Math.min(15, z))))
}

/**
 * Interactive Two-Part simulation aligned with directional coefficients in driver_ranking.csv.
 */
export function simulateTwoPartScore(cartItems, context) {
  const mainSpend = cartItems.reduce((s, it) => s + it.price * it.qty, 0)
  const mainQty = cartItems.reduce((s, it) => s + it.qty, 0)
  const nUnique = cartItems.length
  const avgPrice = mainQty > 0 ? mainSpend / mainQty : 0
  const maxPrice = cartItems.reduce((m, it) => Math.max(m, it.price), 0)

  const catCounts = {}
  for (const it of cartItems) {
    catCounts[it.category] = (catCounts[it.category] || 0) + it.qty
  }
  const dominantCat =
    Object.entries(catCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'OTHER'

  const {
    country = 'United Kingdom',
    isReturning = true,
    priorAvgSpend = 350,
    isPeakSeason = false,
  } = context

  // Part 1: Hurdle logit (directional alignment with driver_ranking.csv)
  let logit = -1.75
  if (country === 'Germany') logit += 1.55
  else if (country === 'France') logit += 1.25
  else if (country === 'EIRE') logit += 0.25
  else if (country === 'Other') logit += 0.65
  else logit -= 0.45 // UK

  logit += Math.min(nUnique, 15) * 0.14
  logit += Math.min(mainQty, 400) * 0.0022
  logit -= Math.min(avgPrice, 25) * 0.12
  logit += Math.min(maxPrice, 40) * 0.02
  if (dominantCat === 'CHRISTMAS') logit += 0.35
  else if (dominantCat === 'GIFT_DECOR') logit -= 0.24
  else if (dominantCat === 'KITCHEN_HOME') logit += 0.06
  else if (dominantCat === 'STATIONERY_CRAFT') logit += 0.05
  if (isReturning) logit -= 0.12
  if (isPeakSeason) logit -= 0.08
  if (mainSpend > 400) logit += 0.28

  const pBuy = mainQty > 0 ? sigmoid(logit) : 0

  // Part 2: Conditional spend E[Y | Y > 0, X]
  let logAmt = 3.25
  if (country === 'Germany') logAmt += 0.42
  else if (country === 'France') logAmt += 0.30
  else if (country === 'EIRE') logAmt += 0.35
  else if (country === 'Other') logAmt += 0.45
  else logAmt -= 0.18 // UK

  logAmt += Math.min(mainSpend, 1500) * 0.00055
  logAmt += Math.min(priorAvgSpend, 1200) * 0.00038
  logAmt -= Math.min(avgPrice, 25) * 0.02
  if (dominantCat === 'CHRISTMAS') logAmt += 0.15
  else if (dominantCat === 'KITCHEN_HOME') logAmt += 0.12
  else if (dominantCat === 'GIFT_DECOR') logAmt -= 0.10
  if (isPeakSeason) logAmt += 0.05
  if (isReturning) logAmt -= 0.08

  const eAmt = mainQty > 0 ? Math.max(5, Math.min(280, Math.exp(logAmt))) : 0
  const expectedAddon = pBuy * eAmt

  let cellKey = 'O4_IT_TIEM_NANG'
  if (pBuy >= P_THRESHOLD && eAmt >= AMT_THRESHOLD) cellKey = 'O1_KHACH_HANG_VANG'
  else if (pBuy < P_THRESHOLD && eAmt >= AMT_THRESHOLD) cellKey = 'O2_TIEM_NANG_CHI_LON'
  else if (pBuy >= P_THRESHOLD && eAmt < AMT_THRESHOLD) cellKey = 'O3_DE_CHOT_DON_NHO'

  return {
    mainSpend,
    mainQty,
    nUnique,
    avgPrice,
    maxPrice,
    dominantCat,
    pBuy,
    eAmt,
    expectedAddon,
    cellKey,
    cell: CELL_META[cellKey],
  }
}

/**
 * Budget-matching add-on packaging (0.85B .. 1.10B target range with fallback)
 * using real add-on SKUs from Online Retail II.
 */
export function buildAddonBox(addonCatalog, targetBudget, cartCodes = new Set(), cellKey = 'O3_DE_CHOT_DON_NHO') {
  if (!targetBudget || targetBudget <= 0) return null
  const pool = addonCatalog.filter(
    (a) => !cartCodes.has(a.stockCode) && a.price > 0 && !/POSTAGE|CARRIAGE/i.test(a.description)
  )
  const fallbackPool = addonCatalog.filter((a) => !cartCodes.has(a.stockCode) && a.price > 0)
  const candidates = pool.length >= 3 ? pool : fallbackPool
  if (candidates.length === 0) return null

  const maxItems = cellKey === 'O4_IT_TIEM_NANG' ? 1 : cellKey === 'O1_KHACH_HANG_VANG' ? 4 : 3
  const minPrice = cellKey === 'O1_KHACH_HANG_VANG' ? 0.85 * targetBudget : 0.70 * targetBudget
  const maxPrice = 1.15 * targetBudget

  // Greedy packaging scaled by quantity to stay close to targetBudget
  const chosen = []
  let total = 0
  const sorted = [...candidates].sort((a, b) => b.orders - a.orders)

  for (let i = 0; i < Math.min(sorted.length, 20) && chosen.length < maxItems; i++) {
    const item = sorted[i]
    const remaining = targetBudget - total
    if (remaining <= 0) break
    const idealQty = Math.max(1, Math.min(12, Math.round(remaining / item.price / Math.max(1, maxItems - chosen.length))))
    const cost = item.price * idealQty
    if (total + cost <= maxPrice || chosen.length === 0) {
      chosen.push({ ...item, qty: idealQty, subtotal: Number(cost.toFixed(2)) })
      total += cost
    }
    if (total >= minPrice) break
  }

  return {
    items: chosen,
    total: Number(total.toFixed(2)),
    targetBudget: Number(targetBudget.toFixed(2)),
    ratioPct: Number(((total / targetBudget) * 100).toFixed(0)),
  }
}
