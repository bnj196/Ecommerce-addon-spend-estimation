// Centralized API client for NoelCraft AI Backend (MVC + Service Layer + SQL Server + 4 real ML models)
const localWeb = !globalThis.Capacitor?.isNativePlatform?.() &&
  ['localhost', '127.0.0.1'].includes(globalThis.location?.hostname)
export const API_BASE = import.meta.env?.VITE_API_BASE ||
  (localWeb ? 'http://127.0.0.1:8000/api' : 'http://192.168.1.4:8000/api')

async function request(path, options = {}) {
  const token = localStorage.getItem('nc_auth_token')
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }
  if (token && !path.startsWith('/auth/')) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  })
  if (!res.ok) {
    if (res.status === 401 && token && headers.Authorization === `Bearer ${token}` &&
        token === localStorage.getItem('nc_auth_token')) {
      localStorage.removeItem('nc_auth_token')
      window.dispatchEvent(new Event('nc-session-change'))
    }
    const errText = await res.text().catch(() => '')
    throw Object.assign(new Error(`API ${res.status}: ${errText || res.statusText}`), { status: res.status })
  }
  return res.json()
}

// 1. System & Models
export const checkHealth = () => request('/health')
export const fetchModels = () => request('/models')

// 2. Catalog & Smart Search (ML-powered, zero rule-base)
export const fetchProducts = ({ category, isAddon, search, limit = 200, offset = 0 } = {}) => {
  const params = new URLSearchParams()
  if (category && category !== 'ALL') params.set('category', category)
  if (typeof isAddon === 'boolean') params.set('is_addon', String(isAddon))
  if (search) params.set('search', search)
  params.set('limit', String(limit))
  params.set('offset', String(offset))
  return request(`/products?${params.toString()}`)
}

export const fetchProductDetail = (stockCode, { country = 'United Kingdom', isPeakSeason = true } = {}) => {
  const params = new URLSearchParams({
    country,
    is_peak_season: String(Boolean(isPeakSeason)),
  })
  return request(`/products/${encodeURIComponent(stockCode)}?${params.toString()}`)
}

export const fetchSmartSearch = (q, { country = 'United Kingdom', isPeakSeason = true } = {}) => {
  const params = new URLSearchParams({
    q: q || '',
    country,
    is_peak_season: String(Boolean(isPeakSeason)),
  })
  return request(`/search?${params.toString()}`)
}

// 3. Customers & Behavior Events
export const fetchCustomers = () => request('/customers')

export const logBehaviorEvent = ({ customerId, sessionId, eventType, stockCode = null, searchKeyword = null }) =>
  request('/events', {
    method: 'POST',
    body: JSON.stringify({
      customer_id: customerId,
      session_id: sessionId,
      event_type: eventType,
      stock_code: stockCode,
      search_keyword: searchKeyword,
    }),
  }).catch(() => null)

// 4. Cart CRUD
export const fetchCart = (customerId) => request(`/cart/${customerId}`)

export const upsertCartItem = (customerId, { stockCode, quantity = 1, variantLabel = 'Tiêu chuẩn', unitPriceGbp = null }) =>
  request(`/cart/${customerId}/items`, {
    method: 'POST',
    body: JSON.stringify({
      stock_code: stockCode,
      quantity,
      variant_label: variantLabel,
      unit_price_gbp: unitPriceGbp,
    }),
  })

export const updateCartQty = (customerId, stockCode, quantity) =>
  request(`/cart/${customerId}/items/${encodeURIComponent(stockCode)}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  })

export const clearCartApi = (customerId) =>
  request(`/cart/${customerId}`, { method: 'DELETE' })

// 5. AI / ML Contextual Cross-sell & Feedback
export const predictContextualCrossSell = (payload) =>
  request('/contextual-cross-sell', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

export const sendRecFeedback = ({ predictionId, stockCode, isClicked = false, isAccepted = false }) => {
  if (!predictionId) return Promise.resolve(null)
  return request('/recommendations/feedback', {
    method: 'POST',
    body: JSON.stringify({
      prediction_id: predictionId,
      stock_code: stockCode,
      is_clicked: isClicked,
      is_accepted: isAccepted,
    }),
  }).catch(() => null)
}

// 6. Orders & Post-Purchase Upsell (Stored Procedure)
export const createOrder = ({ customerId, country = 'United Kingdom', items = [], discountGbp = 0 }) =>
  request('/orders', {
    method: 'POST',
    body: JSON.stringify({
      customer_id: customerId,
      country,
      items: items.map((it) => ({
        stockCode: it.stockCode,
        category: it.category || 'OTHER',
        price: Number(it.price) || 0,
        qty: Number(it.qty) || 1,
      })),
      discount_gbp: discountGbp,
    }),
  })

export const fetchOrder = (orderCode) =>
  request(`/orders/${encodeURIComponent(orderCode)}`)

export const applyPostPurchaseUpsell = (orderCode, { addonStockCode, discountPct = 20.0 }) =>
  request(`/orders/${encodeURIComponent(orderCode)}/post-purchase-upsell`, {
    method: 'POST',
    body: JSON.stringify({
      addon_stock_code: addonStockCode,
      discount_pct: discountPct,
    }),
  })

// 7. Analytics
export const fetchMatrixPerformance = () => request('/analytics/matrix-performance')

// 8. Auth (Login / Register / Me / Logout)
export const loginUser = ({ username, password, deviceInfo = 'NoelCraft Mobile' }) =>
  request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password, device_info: deviceInfo }),
  })

export const registerUser = ({ username, password, fullName, email = null, phone = null, country = 'United Kingdom' }) =>
  request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      username,
      password,
      full_name: fullName,
      email: email || null,
      phone: phone || null,
      country,
    }),
  })

export const fetchMe = (token) =>
  request('/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  })

export const logoutUser = (token) =>
  request('/auth/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => null)

// 9. App Version / Force Update
export const checkAppVersion = ({ platform = 'android', buildCode = 1 } = {}) =>
  request(`/app/version-check?platform=${encodeURIComponent(platform)}&build_code=${buildCode}`)
