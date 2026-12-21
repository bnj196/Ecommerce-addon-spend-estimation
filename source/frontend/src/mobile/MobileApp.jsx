import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Bell,
  ShoppingCart,
  Search,
  Home,
  LayoutGrid,
  Flame,
  User,
  ArrowRight,
  ArrowLeft,
  Check,
  Zap,
  RotateCcw,
  Plus,
  Minus,
  Trash2,
  X,
  Sparkles,
  ChevronRight,
  ShieldCheck,
  Gift,
  TrendingUp,
  SlidersHorizontal,
  Heart,
  Star,
  CheckCircle2,
  Truck,
  TreePine,
  Coffee,
  Scissors,
  ShoppingBag,
  Tag,
} from 'lucide-react'
import { formatGBP, formatPct } from '../lib/scoring'
import { CATEGORY_VI, formatVND, getViProduct } from './productsVi'
import {
  CONTEXT_COUNTRIES,
  EMPTY_AI_STATE,
  fetchContextualMLPrediction,
} from './crossSellEngine'
import {
  API_BASE,
  checkAppVersion,
  checkHealth,
  createOrder,
  fetchCart,
  fetchMe,
  fetchProducts,
  logBehaviorEvent,
  logoutUser,
  sendRecFeedback,
  upsertCartItem,
  updateCartQty as apiUpdateCartQty,
} from '../lib/apiClient'
import ProductArt from './ProductArt'
import PostPurchaseSheet from './PostPurchaseSheet'
import SmartSearchOverlay from './SmartSearchOverlay'
import ProductDetailSheet from './ProductDetailSheet'
import AuthScreen from './AuthScreen'
import ForceUpdateModal from './ForceUpdateModal'
import { FlyingCartPop } from './MotionPrimitives'
import LiquidBottomNav from './LiquidBottomNav'

const HERO_SLIDES = [
  {
    id: 'welcome',
    eyebrow: 'ƯU ĐÃI BẠN MỚI',
    title: 'ƯU ĐÃI BẠN MỚI -100K',
    subtitle: 'Giảm 50% hộp quà & giấy gói cho đơn đầu tiên',
    cta: 'NHẬN NGAY',
    centerBg: 'from-[#EFF4FF] via-white to-white',
    leftBg: 'from-[#F3E8FF] to-[#E9D5FF]',
    leftText: 'text-purple-800',
    leftLabel: 'SIÊU SALE',
    rightBg: 'from-[#FFEDD5] to-[#FED7AA]',
    rightText: 'text-amber-900',
    rightLabel: 'QUÀ TẶNG',
    icons: [Gift, Coffee, Flame],
    iconColors: ['text-violet-600', 'text-blue-700', 'text-rose-500'],
    aura: {
      topWash: 'rgba(244, 247, 252, 0.92)',
      orb1: '#FCE8D8', // Peach Cream (top left quanh avatar NC)
      orb2: '#E4E2FC', // Soft Lavender (top right quanh chuông & giỏ hàng)
      orb3: '#EAE6FF', // Lavender mist nhẹ giữa
    },
    targetTab: 'deals',
  },
  {
    id: 'christmas',
    eyebrow: 'BỘ SƯU TẬP NOEL',
    title: 'GIÁNG SINH CỔ ĐIỂN -35%',
    subtitle: 'Đèn tuần lộc, dây xích giấy & lịch gỗ Bắc Âu',
    cta: 'KHÁM PHÁ',
    centerBg: 'from-[#FFF1F2] via-white to-white',
    leftBg: 'from-[#DCFCE7] to-[#BBF7D0]',
    leftText: 'text-emerald-900',
    leftLabel: 'DECOR',
    rightBg: 'from-[#FFE4E6] to-[#FECDD3]',
    rightText: 'text-rose-900',
    rightLabel: 'NOEL',
    icons: [TreePine, Sparkles, Gift],
    iconColors: ['text-emerald-600', 'text-rose-600', 'text-amber-600'],
    aura: {
      topWash: 'rgba(255, 249, 250, 0.92)',
      orb1: '#FDE2E8', // Hồng đào Noel ấm
      orb2: '#DCFCE7', // Xanh bạc hà dịu
      orb3: '#FEF3C7', // Vàng kem nhạt
    },
    targetCategory: 'CHRISTMAS',
    targetTab: 'catalog',
  },
  {
    id: 'ai',
    eyebrow: 'CROSS-SELL AI',
    title: 'GỢI Ý QUÀ KÈM THÔNG MINH',
    subtitle: 'Two-Part & Tobit cá nhân hóa theo từng giỏ hàng',
    cta: 'XEM GỢI Ý',
    centerBg: 'from-[#EEF2FF] via-white to-white',
    leftBg: 'from-[#DBEAFE] to-[#BFDBFE]',
    leftText: 'text-blue-900',
    leftLabel: 'TOBIT',
    rightBg: 'from-[#E0E7FF] to-[#C7D2FE]',
    rightText: 'text-indigo-900',
    rightLabel: 'AI 4 Ô',
    icons: [Sparkles, Gift, ShoppingBag],
    iconColors: ['text-indigo-600', 'text-blue-700', 'text-slate-700'],
    aura: {
      topWash: 'rgba(244, 247, 255, 0.92)',
      orb1: '#E0E7FF', // Tím xanh oải hương
      orb2: '#E0F2FE', // Xanh trời băng nhạt
      orb3: '#EAE6FF', // Soft Lavender
    },
    targetTab: 'deals',
  },
]

const FLASH_DISCOUNTS = [35, 30, 25, 28, 22, 32]

const CAT_ICONS = {
  ALL: Sparkles,
  GIFT_DECOR: Gift,
  KITCHEN_HOME: Coffee,
  CHRISTMAS: TreePine,
  STATIONERY_CRAFT: Scissors,
  OTHER: ShoppingBag,
  ADD_ON: Tag,
}

function useCountdown(initialSeconds) {
  const [secs, setSecs] = useState(initialSeconds)
  useEffect(() => {
    const id = setInterval(() => {
      setSecs((s) => (s > 0 ? s - 1 : initialSeconds))
    }, 1000)
    return () => clearInterval(id)
  }, [initialSeconds])
  const h = String(Math.floor(secs / 3600)).padStart(2, '0')
  const m = String(Math.floor((secs % 3600) / 60)).padStart(2, '0')
  const s = String(secs % 60).padStart(2, '0')
  return `${h}:${m}:${s}`
}

const savedToken = () => localStorage.getItem('nc_auth_token') || ''

export default function MobileApp(props) {
  const [token, setToken] = useState(savedToken)
  useEffect(() => {
    const sync = () => setToken(savedToken())
    window.addEventListener('storage', sync)
    window.addEventListener('nc-session-change', sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('nc-session-change', sync)
    }
  }, [])
  function changeSession(next) {
    if (next) localStorage.setItem('nc_auth_token', next)
    else localStorage.removeItem('nc_auth_token')
    setToken(next)
  }
  return <ShopSession key={token} {...props} authToken={token} changeSession={changeSession} />
}

function ShopSession({ onSwitchToStudio, authToken, changeSession }) {
  const [rawProducts, setRawProducts] = useState([])
  const [isLoadingData, setIsLoadingData] = useState(true)
  const [backendError, setBackendError] = useState(null)

  const mainProducts = useMemo(
    () => rawProducts.filter((p) => !p.isAddon),
    [rawProducts]
  )
  const addonProducts = useMemo(
    () => rawProducts.filter((p) => p.isAddon),
    [rawProducts]
  )
  const allProducts = rawProducts

  const [tab, setTab] = useState('home')
  const [heroIdx, setHeroIdx] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeCat, setActiveCat] = useState('ALL')
  const [cartOpen, setCartOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [postPurchaseOpen, setPostPurchaseOpen] = useState(false)
  const [lastOrderItems, setLastOrderItems] = useState([])
  const [orderId, setOrderId] = useState(null)
  const [backendStatus, setBackendStatus] = useState({ online: false, dbConnected: false })
  const [authUser, setAuthUser] = useState(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [versionAlert, setVersionAlert] = useState(null)
  const activeCustomerId = authUser?.CustomerId ?? null
  const [pending, setPending] = useState(0)
  const [checkingOut, setCheckingOut] = useState(false)
  const [cartError, setCartError] = useState(false)
  const queue = useRef(Promise.resolve())
  const currentCart = useRef([])
  const [paidTotal, setPaidTotal] = useState(0)
  const [sessionId] = useState(() => `sess-${Math.random().toString(36).slice(2, 10)}`)
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [lastViewed, setLastViewed] = useState(null)
  const [bundleChecked, setBundleChecked] = useState({})
  const [toast, setToast] = useState(null)
  const [cartPulseKey, setCartPulseKey] = useState(0)

  const [context, setContext] = useState({
    country: 'United Kingdom',
    isReturning: false,
    priorAvgSpend: 0,
    isPeakSeason: true,
  })

  const [cart, setCart] = useState([])

  const timer = useCountdown(1 * 3600 + 24 * 60 + 15)

  // Gentle auto-advance Hero Carousel when on Home tab
  useEffect(() => {
    if (tab !== 'home' || cartOpen || searchOpen || selectedProduct || postPurchaseOpen || authOpen) return
    const id = setInterval(() => {
      setHeroIdx((idx) => (idx + 1) % HERO_SLIDES.length)
    }, 6500)
    return () => clearInterval(id)
  }, [tab, cartOpen, searchOpen, selectedProduct, postPurchaseOpen, authOpen])

  const showToast = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(null), 1800)
  }

  const loadLiveBootstrap = async () => {
    setIsLoadingData(true)
    setBackendError(null)
    try {
      const h = await checkHealth()
      const dbOk = Boolean(h.db_connected)
      setBackendStatus({ online: h.status === 'ok', dbConnected: dbOk })

      const [prodRes, verRes] = await Promise.all([
        fetchProducts({ limit: 200, offset: 0 }),
        checkAppVersion({ platform: 'android', buildCode: 1 }).catch(() => null),
      ])

      if (verRes && verRes.update_status && verRes.update_status !== 'UP_TO_DATE') {
        setVersionAlert(verRes)
      }

      if (authToken) {
        if (savedToken() !== authToken) return
        const { user } = await fetchMe(authToken)
        setAuthUser(user)
        setContext({
          country: user.Country, isReturning: user.PriorOrders > 0,
          priorOrders: user.PriorOrders, priorAvgSpend: user.PriorAvgSpend || 0,
          isPeakSeason: true,
        })
      }

      const mapped = (prodRes.items || []).map((row) =>
        getViProduct(
          {
            stockCode: row.StockCode,
            description: row.DescriptionEn || row.NameVi,
            category: row.CategoryCode,
            price: Number(row.UnitPriceGBP) || 0,
            orders: Number(row.TotalOrdersHist) || 0,
          },
          Boolean(row.IsAddon)
        )
      )
      setRawProducts(mapped)
      const firstMain = mapped.find((p) => !p.isAddon) || null
      setLastViewed((prev) => prev || firstMain)

    } catch (err) {
      setBackendStatus({ online: false, dbConnected: false })
      setBackendError(`Không thể kết nối Backend (${API_BASE}). Vui lòng bật server Python.`)
    } finally {
      setIsLoadingData(false)
    }
  }

  useEffect(() => {
    loadLiveBootstrap()
  }, [])

  function refreshProfile() {
    fetchMe(authToken).then(({ user }) => {
      setAuthUser(user)
      setContext(prev => ({ ...prev, priorOrders: user.PriorOrders,
        priorAvgSpend: user.PriorAvgSpend, isReturning: user.PriorOrders > 0 }))
    }).catch(() => showToast('Chưa cập nhật được hồ sơ.'))
  }

  function syncCart(operation) {
    setPending(n => n + 1)
    queue.current = queue.current.then(async () => {
      if (savedToken() !== authToken) return
      let response
      try {
        response = await operation(currentCart.current)
      } catch {
        showToast('Không xác nhận được thay đổi. Đang tải lại giỏ.')
        response = await fetchCart(activeCustomerId)
      }
      if (response.customer_id !== activeCustomerId || !Array.isArray(response.items)) throw new Error('Invalid cart')
      const items = response.items.map(row => ({
        ...getViProduct({
          stockCode: row.StockCode, description: row.NameVi, category: row.CategoryCode,
          price: Number(row.UnitPriceGBP),
        }, Boolean(row.IsAddon)),
        qty: Number(row.Quantity),
      }))
      currentCart.current = items
      setCart(items)
      setCartError(false)
    }).catch(() => setCartError(true)).finally(() => setPending(n => n - 1))
  }

  useEffect(() => {
    if (!activeCustomerId) return
    const refresh = () => syncCart(() => fetchCart(activeCustomerId))
    refresh()
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [activeCustomerId, cartOpen])

  const addToCart = (prod, qtyToAdd = 1, silent = false, fromPrediction = false) => {
    if (checkingOut || (authToken && !activeCustomerId)) return
    if (activeCustomerId) {
      syncCart(async () => {
        const result = await upsertCartItem(activeCustomerId, {
          stockCode: prod.stockCode, quantity: qtyToAdd, unitPriceGbp: prod.price,
        })
        if (!silent) showToast(`Đã thêm ${prod.nameVi}`)
        return result
      })
      logBehaviorEvent({
        customerId: activeCustomerId,
        sessionId,
        eventType: fromPrediction ? 'CLICK_REC' : 'ADD_CART',
        stockCode: prod.stockCode,
      })
      if (fromPrediction && mlResult?.predictionId) {
        sendRecFeedback({
          predictionId: mlResult.predictionId,
          stockCode: prod.stockCode,
          isClicked: true,
          isAccepted: true,
        })
      }
      return
    }
    setCart(prev => prev.some(x => x.stockCode === prod.stockCode)
      ? prev.map(x => x.stockCode === prod.stockCode ? { ...prod, qty: x.qty + qtyToAdd } : x)
      : [...prev, { ...prod, qty: qtyToAdd }])
    if (!silent) showToast(`Đã thêm ${prod.nameVi}`)
    setCartPulseKey((k) => k + 1)
  }

  const updateQty = (stockCode, delta) => {
    if (checkingOut) return
    const quantity = item => delta === null ? 0 : Math.max(0, item.qty + delta)
    if (activeCustomerId) {
      syncCart(items => {
        const item = items.find(x => x.stockCode === stockCode)
        return item ? apiUpdateCartQty(activeCustomerId, stockCode, quantity(item)) : fetchCart(activeCustomerId)
      })
    } else {
      setCart(prev => prev.map(x => x.stockCode === stockCode ? { ...x, qty: quantity(x) } : x)
        .filter(x => x.qty > 0))
    }
  }
  const removeFromCart = code => updateQty(code, null)

  const cartMain = useMemo(() => cart.filter((x) => !x.isAddon), [cart])
  const cartAddons = useMemo(() => cart.filter((x) => x.isAddon), [cart])
  const totalCount = useMemo(() => cart.reduce((s, x) => s + x.qty, 0), [cart])
  const mainSubtotal = useMemo(() => cartMain.reduce((s, x) => s + x.price * x.qty, 0), [cartMain])
  const addonSubtotal = useMemo(() => cartAddons.reduce((s, x) => s + x.price * x.qty, 0), [cartAddons])

  const [mlResult, setMlResult] = useState(EMPTY_AI_STATE)

  useEffect(() => {
    if (!backendStatus.online) return
    let cancelled = false
    fetchContextualMLPrediction(cartMain, context, addonProducts, {
      customerId: backendStatus.dbConnected ? activeCustomerId : null,
      flowType: 'CONTEXTUAL',
      logToDb: backendStatus.dbConnected,
    })
      .then((res) => {
        if (!cancelled) setMlResult(res)
      })
      .catch(() => {
        if (!cancelled) setMlResult(EMPTY_AI_STATE)
      })
    return () => {
      cancelled = true
    }
  }, [cartMain, context, addonProducts, backendStatus.online, backendStatus.dbConnected, activeCustomerId])

  const ai = mlResult

  const effectiveAddonSubtotal = useMemo(
    () => addonSubtotal * (1 - ai.discountRate),
    [addonSubtotal, ai.discountRate]
  )
  const grandTotal = mainSubtotal + effectiveAddonSubtotal

  const flashDeals = useMemo(() => {
    return mainProducts.slice(0, FLASH_DISCOUNTS.length).map((p, idx) => {
      const discount = FLASH_DISCOUNTS[idx]
      return { ...p, discount, salePrice: p.price * (1 - discount / 100) }
    })
  }, [mainProducts])

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return allProducts.filter((p) => {
      if (activeCat !== 'ALL' && p.category !== activeCat) return false
      if (!q) return true
      return (
        p.nameVi.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.stockCode.toLowerCase().includes(q)
      )
    })
  }, [allProducts, activeCat, searchQuery])

  // Open Product Detail (PDP) with pre-selected Frequently Bought Together bundle
  const openProduct = (prod) => {
    setLastViewed(prod)
    setSelectedProduct(prod)
    if (backendStatus.dbConnected && activeCustomerId) {
      logBehaviorEvent({
        customerId: activeCustomerId,
        sessionId,
        eventType: 'VIEW_PRODUCT',
        stockCode: prod.stockCode,
      })
    }
    const initial = {}
    ai.recommendations.slice(0, 2).forEach((r) => {
      if (r.stockCode !== prod.stockCode) initial[r.stockCode] = true
    })
    setBundleChecked(initial)
  }

  // Scene #2: Pre-purchase complementary items (B) paired with lastViewed product (A)
  const prePurchaseItemsB = useMemo(() => {
    const preferred = ['21498', '20972', '21506']
    const used = new Set(lastViewed ? [lastViewed.stockCode] : [])
    const picked = []
    for (const code of preferred) {
      const found = allProducts.find((p) => p.stockCode === code && !used.has(p.stockCode))
      if (found) {
        picked.push(found)
        used.add(found.stockCode)
      }
    }
    for (const rec of ai.recommendations) {
      if (picked.length >= 3) break
      if (!used.has(rec.stockCode)) {
        picked.push(rec)
        used.add(rec.stockCode)
      }
    }
    return picked.slice(0, 3)
  }, [lastViewed, allProducts, ai.recommendations])

  const prePurchaseBundleTotal = useMemo(() => {
    if (!lastViewed) return 0
    const raw =
      (lastViewed.salePrice ?? lastViewed.price) +
      prePurchaseItemsB.reduce((s, b) => s + b.price, 0)
    return raw * 0.85
  }, [lastViewed, prePurchaseItemsB])

  const pdpBundleItems = useMemo(() => {
    if (!selectedProduct) return []
    return ai.recommendations
      .filter((r) => r.stockCode !== selectedProduct.stockCode)
      .slice(0, 2)
  }, [selectedProduct, ai.recommendations])

  const activeSlide = HERO_SLIDES[heroIdx]
  const [LeftIcon, CenterIcon, RightIcon] = activeSlide.icons

  const handleHeroCTA = () => {
    if (activeSlide.targetCategory) setActiveCat(activeSlide.targetCategory)
    setTab(activeSlide.targetTab || 'deals')
  }

  // Free gift wrap progress bar goal (£25)
  const freeWrapGoalGbp = 25
  const progressPct = Math.min(100, Math.round((mainSubtotal / freeWrapGoalGbp) * 100))
  const remainingGbp = Math.max(0, freeWrapGoalGbp - mainSubtotal)

  const renderProductCard = (p, idx = 0) => {
    const inCart = cart.find((x) => x.stockCode === p.stockCode)
    return (
      <div
        key={p.stockCode}
        onClick={() => openProduct(p)}
        style={{ animationDelay: `${Math.min(idx, 8) * 38}ms` }}
        className="animate-stagger-card press-spring group flex cursor-pointer flex-col rounded-[20px] border border-slate-200/70 bg-white p-2.5 shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-blue-200"
      >
        <ProductArt
          product={p}
          size="md"
          showCode
          badgeText={p.isAddon ? 'Add-on' : null}
        />
        <div className="mt-2.5 flex flex-1 flex-col px-0.5">
          <p className="line-clamp-2 text-[12px] font-semibold leading-[1.35] text-slate-900">
            {p.nameVi}
          </p>
          <p className="mt-1 text-[10px] font-medium text-slate-400">
            {p.catLabel} · {p.orders?.toLocaleString()} đã bán
          </p>
          <div className="mt-auto flex items-end justify-between pt-2.5">
            <div>
              <p className="text-[13px] font-extrabold tracking-tight text-blue-700">
                {p.priceVnd}
              </p>
              <p className="font-mono text-[9.5px] font-medium text-slate-400">
                {formatGBP(p.price)}
              </p>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation()
                addToCart(p)
              }}
              className={`flex h-8 w-8 items-center justify-center rounded-full text-white transition active:scale-90 ${
                inCart
                  ? 'bg-emerald-600 shadow-sm'
                  : 'bg-blue-700 shadow-[0_4px_12px_rgba(29,78,216,0.3)] hover:bg-blue-800'
              }`}
              aria-label="Thêm vào giỏ"
            >
              {inCart ? (
                <Check key={`chk-${p.stockCode}`} className="animate-check-pop h-3.5 w-3.5" strokeWidth={2.6} />
              ) : (
                <Plus className="h-4 w-4" strokeWidth={2.4} />
              )}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="studio-grid-bg min-h-screen w-full sm:flex sm:flex-col sm:items-center sm:justify-center sm:py-6">
      {/* Desktop Presentation Switcher */}
      {onSwitchToStudio && (
        <div className="hidden sm:mb-4 sm:flex sm:items-center sm:gap-2">
          <div className="flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/90 px-3.5 py-1.5 text-[11.5px] font-semibold text-slate-700 shadow-xs backdrop-blur">
            <span className="relative flex h-2 w-2">
              {backendStatus.online && (
                <span className="animate-live-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              )}
              <span className={`relative inline-flex h-2 w-2 rounded-full ${backendStatus.online ? 'bg-emerald-500' : 'bg-amber-400'}`} />
            </span>
            <span>NoelCraft Mobile</span>
            <span className="text-slate-300">|</span>
            <span className="text-slate-500">
              {backendStatus.dbConnected
                ? 'SQL Server + LIVE ML (4 models)'
                : backendStatus.online
                ? 'LIVE ML (Fallback JSON)'
                : 'Offline Preview'}
            </span>
          </div>
          <button
            onClick={onSwitchToStudio}
            className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-3.5 py-1.5 text-[11.5px] font-semibold text-white shadow-sm transition hover:bg-slate-800"
          >
            <span>Studio Dashboard</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Slim Phone Frame (centered on desktop, full viewport on mobile) */}
      <div className="relative mx-auto flex h-[100dvh] w-full flex-col overflow-hidden bg-[#F6F8FC] sm:h-[844px] sm:w-[396px] sm:rounded-[52px] sm:border-[10px] sm:border-[#0F172A] sm:shadow-[0_32px_90px_-12px_rgba(15,23,42,0.28)]">
        {/* Soft Mesh / Aura Gradient Backdrop (top 1/3 — Slow Drift + Breathing + 700ms Theme Shift) */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[35%] min-h-[295px] overflow-hidden"
          aria-hidden="true"
          style={{
            background: 'linear-gradient(180deg, #FFFFFF 0%, #F4F7FC 70%, #F6F8FC 100%)',
          }}
        >
          {/* Orb 1: Top-left (Peach Cream #FCE8D8 -> theme shift 700ms) */}
          <div
            className="animate-aura-a absolute -left-12 -top-12 h-60 w-64 rounded-full blur-[46px]"
            style={{
              backgroundColor: activeSlide.aura.orb1,
              transition: 'background-color 700ms ease-in-out',
            }}
          />
          {/* Orb 2: Top-right (Soft Lavender #E4E2FC -> theme shift 700ms) */}
          <div
            className="animate-aura-b absolute -right-12 -top-10 h-60 w-64 rounded-full blur-[48px]"
            style={{
              backgroundColor: activeSlide.aura.orb2,
              transition: 'background-color 700ms ease-in-out',
            }}
          />
          {/* Orb 3: Soft center mist behind headline/search bar */}
          <div
            className="animate-aura-c absolute left-1/2 top-24 h-44 w-64 rounded-full blur-[54px]"
            style={{
              backgroundColor: activeSlide.aura.orb3,
              transition: 'background-color 750ms ease-in-out',
            }}
          />
          {/* Seamless soft fade into Cool Off-White main canvas */}
          <div
            className="absolute inset-x-0 bottom-0 h-24"
            style={{
              background: 'linear-gradient(180deg, rgba(244, 247, 252, 0) 0%, #F4F7FC 68%, #F6F8FC 100%)',
            }}
          />
        </div>

        {/* Status Bar & Dynamic Island (transparent over Soft Aura) */}
        <div className="relative z-10 hidden shrink-0 items-center justify-between bg-transparent px-7 pb-1 pt-2.5 sm:flex">
          <span className="text-[12px] font-bold tracking-tight text-slate-900">9:41</span>
          <div className="h-[22px] w-[96px] rounded-full bg-[#0F172A]" />
          <div className="flex items-center gap-1 text-[10.5px] font-bold text-slate-900">
            <span className="tracking-tighter">5G</span>
            <div className="ml-0.5 flex h-2.5 w-5 items-center rounded-[3px] border border-slate-900 p-[1.5px]">
              <div className="h-full w-3/4 rounded-[1px] bg-slate-900" />
            </div>
          </div>
        </div>

        {/* Toast Feedback */}
        {toast && (
          <div className="animate-toast-pop pointer-events-none absolute left-1/2 top-16 z-50 flex items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-900/95 px-3.5 py-2 text-[11.5px] font-semibold text-white shadow-lg">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            <span>{toast}</span>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="no-scrollbar relative z-10 flex-1 overflow-y-auto px-4 pb-28 pt-2.5">
          {cartError && <button className="bg-rose-50 p-3 text-rose-700" onClick={() => syncCart(() => fetchCart(activeCustomerId))}>Không tải được giỏ. Nhấn để thử lại.</button>}
          {backendError && (
            <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[11px] font-semibold text-rose-700">
              <span className="leading-snug">{backendError}</span>
              <button
                onClick={loadLiveBootstrap}
                className="shrink-0 rounded-full bg-rose-600 px-3 py-1 text-[10px] font-bold text-white"
              >
                Thử lại
              </button>
            </div>
          )}
          {isLoadingData && rawProducts.length === 0 && !backendError && (
            <div className="shadow-card mb-3 rounded-2xl border border-blue-100 bg-white px-4 py-5 text-center text-[12px] font-semibold text-blue-700">
              Đang tải dữ liệu thật từ SQL Server &amp; mô hình ML...
            </div>
          )}
          {/* ==================== TAB: HOME ==================== */}
          {tab === 'home' && (
            <div className="animate-tab-enter space-y-4">
              {/* 1. Header & Utility */}
              <div className="flex items-center justify-between">
                <button
                  onClick={() => setTab('profile')}
                  className="flex items-center gap-2.5 text-left"
                >
                  <div className="relative">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 text-[13px] font-extrabold text-white shadow-sm ring-2 ring-white">
                      NC
                    </div>
                    <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-[#F6F8FC]" />
                  </div>
                  <div>
                    <p className="text-[14px] font-bold tracking-tight text-slate-900">
                      Chào bạn mới! 👋
                    </p>
                    <p className="text-[10.5px] font-medium text-slate-500">
                      <span className="font-semibold text-blue-700">{ai.cellMeta.short}</span>
                      {' · '}
                      {context.country === 'United Kingdom' ? 'Anh Quốc' : context.country === 'Germany' ? 'Đức' : context.country === 'France' ? 'Pháp' : context.country}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setTab('notifications')}
                    className="relative flex h-10 w-10 items-center justify-center rounded-full border border-white/80 bg-white/75 text-slate-700 shadow-card backdrop-blur-md transition hover:bg-white"
                    aria-label="Thông báo"
                  >
                    <Bell className="h-[18px] w-[18px]" strokeWidth={2} />
                    <span className="absolute right-2.5 top-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
                  </button>
                  <button
                    key={`cart-btn-${cartPulseKey}`}
                    onClick={() => setCartOpen(true)}
                    className={`press-spring relative flex h-10 w-10 items-center justify-center rounded-full border border-white/80 bg-white/75 text-slate-700 shadow-card backdrop-blur-md transition hover:bg-white ${
                      cartPulseKey > 0 ? 'animate-cart-bump' : ''
                    }`}
                    aria-label="Giỏ hàng"
                  >
                    <FlyingCartPop triggerKey={cartPulseKey} label="+1" />
                    <ShoppingCart className="h-[18px] w-[18px]" strokeWidth={2} />
                    {totalCount > 0 && (
                      <span
                        key={`badge-${totalCount}`}
                        className="animate-badge-pop absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-blue-700 px-1 text-[9.5px] font-extrabold text-white shadow-sm ring-2 ring-[#F6F8FC]"
                      >
                        {totalCount}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* 2. Big Display Headline */}
              <div className="pt-1">
                <h1 className="text-[26px] font-extrabold leading-[1.16] tracking-[-0.025em] text-slate-900">
                  Khám Phá Quà Tặng
                  <br />
                  &amp; Trang Trí Nhà Cửa
                </h1>
              </div>

              {/* 3. PILL SEARCH BAR (Opens SmartSearchOverlay — Scene #5) */}
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="shadow-card flex w-full items-center gap-2.5 rounded-full border border-white/85 bg-white/80 px-4 py-3 text-left text-[12.5px] font-medium text-slate-500 backdrop-blur-md transition hover:border-blue-300 hover:bg-white/95"
              >
                <Search className="h-4 w-4 shrink-0 text-slate-400" />
                <span className="truncate">
                  {searchQuery || 'Tìm đèn nến, kệ bánh, giấy gói quà...'}
                </span>
              </button>

              {/* 4. Fanned Hero Feature Carousel */}
              <div className="relative py-2">
                {/* Left Fanned Card */}
                <button
                  type="button"
                  onClick={() => setHeroIdx((heroIdx + HERO_SLIDES.length - 1) % HERO_SLIDES.length)}
                  className={`absolute left-0 top-6 flex h-[196px] w-[72px] -rotate-6 flex-col justify-end rounded-[24px] bg-gradient-to-b ${activeSlide.leftBg} p-3 text-left shadow-md ring-1 ring-white/80 transition duration-200 hover:-rotate-8`}
                  aria-label="Slide trước"
                >
                  <span className={`text-[10px] font-extrabold tracking-tight ${activeSlide.leftText}`}>
                    {activeSlide.leftLabel}
                  </span>
                </button>

                {/* Right Fanned Card */}
                <button
                  type="button"
                  onClick={() => setHeroIdx((heroIdx + 1) % HERO_SLIDES.length)}
                  className={`absolute right-0 top-6 flex h-[196px] w-[72px] rotate-6 flex-col justify-end rounded-[24px] bg-gradient-to-b ${activeSlide.rightBg} p-3 text-right shadow-md ring-1 ring-white/80 transition duration-200 hover:rotate-8`}
                  aria-label="Slide tiếp"
                >
                  <span className={`text-[10px] font-extrabold tracking-tight ${activeSlide.rightText}`}>
                    {activeSlide.rightLabel}
                  </span>
                </button>

                {/* Center Elevated Hero Card */}
                <div
                  key={activeSlide.id}
                  className={`animate-hero-swap shadow-hero relative z-10 mx-auto w-[84%] rounded-[28px] border border-white bg-gradient-to-b ${activeSlide.centerBg} px-4 pb-4 pt-5 text-center`}
                >
                  {/* Clean Studio Trio Composition (Ambient Float + Breathing Glow) */}
                  <div className="relative mx-auto mb-3.5 flex h-[88px] w-full items-center justify-center">
                    <div className="animate-glow-pulse absolute h-20 w-44 rounded-full bg-blue-200/55 blur-xl" />
                    <div className="relative flex items-end justify-center gap-2">
                      <div className="animate-float-tilt-left flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-[0_8px_20px_rgba(15,23,42,0.08)] ring-1 ring-slate-100">
                        <LeftIcon className={`h-5 w-5 ${activeSlide.iconColors[0]}`} strokeWidth={2.1} />
                      </div>
                      <div className="animate-float-gentle z-10 flex h-16 w-16 -translate-y-1.5 items-center justify-center rounded-[22px] bg-white shadow-[0_14px_30px_rgba(29,78,216,0.18)] ring-1 ring-blue-100">
                        <CenterIcon className={`h-7 w-7 ${activeSlide.iconColors[1]}`} strokeWidth={2.2} />
                      </div>
                      <div className="animate-float-tilt-right flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-[0_8px_20px_rgba(15,23,42,0.08)] ring-1 ring-slate-100">
                        <RightIcon className={`h-5 w-5 ${activeSlide.iconColors[2]}`} strokeWidth={2.1} />
                      </div>
                    </div>
                  </div>

                  <p className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-blue-700">
                    {activeSlide.eyebrow}
                  </p>
                  <h2 className="mt-1 text-[16px] font-extrabold tracking-tight text-slate-900">
                    {activeSlide.title}
                  </h2>
                  <p className="mt-1 text-[11px] font-medium leading-relaxed text-slate-500">
                    {activeSlide.subtitle}
                  </p>

                  <button
                    onClick={handleHeroCTA}
                    className="btn-shimmer press-spring shadow-cta mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-blue-700 py-2.5 text-[12px] font-bold tracking-wide text-white transition hover:bg-blue-800"
                  >
                    <span>{activeSlide.cta}</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} />
                  </button>

                  <div className="mt-3 flex items-center justify-center gap-1.5">
                    {HERO_SLIDES.map((s, idx) => (
                      <button
                        key={s.id}
                        onClick={() => setHeroIdx(idx)}
                        className={`h-1.5 rounded-full transition-all duration-200 ${
                          idx === heroIdx ? 'w-5 bg-blue-700' : 'w-1.5 bg-slate-300/90'
                        }`}
                        aria-label={`Slide ${idx + 1}`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* 5. Trust Badges Strip */}
              <div className="shadow-card flex items-center justify-between rounded-2xl border border-slate-200/70 bg-white px-3 py-2.5 text-[10.5px] font-semibold text-slate-700">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" strokeWidth={2.3} />
                  Hàng kho Anh
                </span>
                <span className="h-3 w-px bg-slate-200" />
                <span className="flex items-center gap-1">
                  <Zap className="h-3.5 w-3.5 text-blue-600" strokeWidth={2.3} />
                  Giao nhanh 2H
                </span>
                <span className="h-3 w-px bg-slate-200" />
                <span className="flex items-center gap-1">
                  <RotateCcw className="h-3.5 w-3.5 text-slate-600" strokeWidth={2.2} />
                  Đổi trả 30 ngày
                </span>
              </div>

              {/* 6. Flash Sale Card */}
              <div className="shadow-card rounded-[24px] border border-slate-200/70 bg-white p-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h3 className="text-[13px] font-extrabold tracking-tight text-slate-900">
                      FLASH SALE HÔM NAY
                    </h3>
                    <span className="animate-urgency-pulse rounded-lg bg-rose-50 px-2 py-0.5 font-mono text-[10.5px] font-bold text-rose-600 ring-1 ring-rose-100">
                      {timer}
                    </span>
                  </div>
                  <button
                    onClick={() => setTab('deals')}
                    className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-500 transition hover:text-blue-700"
                  >
                    Xem tất cả
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {flashDeals[0] && (
                  <div
                    onClick={() => openProduct(flashDeals[0])}
                    className="mt-3 flex cursor-pointer items-center gap-3"
                  >
                    <ProductArt product={flashDeals[0]} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-bold text-slate-900">
                        {flashDeals[0].nameVi}
                      </p>
                      <div className="mt-1 flex items-center gap-1.5">
                        <span className="rounded-md bg-rose-50 px-1.5 py-0.5 text-[10px] font-extrabold text-rose-600">
                          -{flashDeals[0].discount}%
                        </span>
                        <span className="text-[13.5px] font-extrabold tracking-tight text-slate-900">
                          {formatVND(flashDeals[0].salePrice)}
                        </span>
                        <span className="text-[10px] text-slate-400 line-through">
                          {formatVND(flashDeals[0].price)}
                        </span>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          addToCart({ ...flashDeals[0], price: flashDeals[0].salePrice })
                          setCartOpen(true)
                        }}
                        className="shadow-cta mt-2 inline-flex items-center gap-1 rounded-full bg-blue-700 px-3.5 py-1.5 text-[10.5px] font-bold text-white transition hover:bg-blue-800 active:scale-95"
                      >
                        <span>MUA NGAY</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 6b. SCENE #2: PRE-PURCHASE CROSS-SELL (Inline, no popup) */}
              {lastViewed && prePurchaseItemsB.length > 0 && (
                <div className="shadow-card rounded-[24px] border border-blue-100 bg-white p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-blue-700">
                        <Sparkles className="h-2.5 w-2.5" />
                        Gợi ý trước khi mua
                      </span>
                      <h3 className="mt-1.5 text-[12.5px] font-extrabold leading-snug text-slate-900">
                        Bạn vừa xem <span className="text-blue-700">{lastViewed.nameVi}</span> — Phối kèm đẹp hơn
                      </h3>
                    </div>
                  </div>

                  {/* A + [B1, B2, B3] horizontal flow */}
                  <div className="mt-3 flex items-center gap-2">
                    {/* Product A (mini preview with "Đang quan tâm" badge) */}
                    <button
                      onClick={() => openProduct(lastViewed)}
                      className="relative flex w-[92px] shrink-0 flex-col rounded-2xl border border-blue-200 bg-blue-50/40 p-1.5 text-left transition active:scale-95"
                    >
                      <span className="mb-1 inline-block w-fit rounded-full bg-blue-700 px-1.5 py-0.5 text-[7.5px] font-bold text-white">
                        Đang quan tâm
                      </span>
                      <ProductArt product={lastViewed} size="xs" className="!h-12 !w-full" />
                      <p className="mt-1.5 line-clamp-1 text-[9.5px] font-bold text-slate-900">
                        {lastViewed.nameVi}
                      </p>
                      <p className="text-[9px] font-extrabold text-blue-700">
                        {formatVND(lastViewed.salePrice ?? lastViewed.price)}
                      </p>
                    </button>

                    {/* "+" Connector */}
                    <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                      <Plus className="h-3.5 w-3.5" strokeWidth={2.6} />
                    </div>

                    {/* Horizontally scrollable B items */}
                    <div className="no-scrollbar flex flex-1 gap-2 overflow-x-auto pb-0.5">
                      {prePurchaseItemsB.map((b) => (
                        <button
                          key={b.stockCode}
                          onClick={() => openProduct(b)}
                          className="flex w-[92px] shrink-0 flex-col rounded-2xl border border-slate-200/75 bg-[#F8FAFC] p-1.5 text-left transition hover:border-blue-200 active:scale-95"
                        >
                          <span className="mb-1 inline-block w-fit rounded-full bg-slate-200/80 px-1.5 py-0.5 text-[7.5px] font-bold text-slate-600">
                            Phối kèm
                          </span>
                          <ProductArt product={b} size="xs" className="!h-12 !w-full" />
                          <p className="mt-1.5 line-clamp-1 text-[9.5px] font-bold text-slate-800">
                            {b.nameVi}
                          </p>
                          <p className="text-[9px] font-extrabold text-slate-700">
                            {formatVND(b.price)}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Royal Blue Bundle CTA */}
                  <button
                    onClick={() => {
                      const baseA = lastViewed.salePrice ?? lastViewed.price
                      addToCart({ ...lastViewed, price: baseA * 0.85 }, 1, true)
                      prePurchaseItemsB.forEach((b) => {
                        addToCart({ ...b, price: b.price * 0.85 }, 1, true)
                      })
                      if (!authToken) showToast('Đã thêm cả bộ vào giỏ khách')
                      setCartOpen(true)
                    }}
                    className="shadow-cta mt-3 flex w-full items-center justify-center gap-1.5 rounded-full bg-blue-700 py-2.5 text-[11.5px] font-bold text-white transition hover:bg-blue-800 active:scale-[0.98]"
                  >
                    <span>
                      Thêm cả bộ (tiết kiệm 15%) · {formatVND(prePurchaseBundleTotal)}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* 7. Smart AI Cross-Sell Card */}
              <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#1D4ED8] via-[#1E40AF] to-[#1E3A8A] p-4 text-white shadow-[0_14px_30px_-8px_rgba(29,78,216,0.38)]">
                <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
                <div className="relative flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-blue-50 backdrop-blur">
                      <Sparkles className="animate-sparkle-twinkle h-3 w-3 text-amber-300" />
                      {ai.isLiveML ? 'LIVE ML · Two-Part & Tobit' : 'Two-Part & Tobit AI'}
                    </span>
                    <h4 className="mt-2 text-[14px] font-extrabold tracking-tight">
                      {ai.cellMeta.title}
                    </h4>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-blue-100/90">
                      {ai.promoBanner}
                    </p>
                  </div>
                  <div className="shrink-0 rounded-2xl bg-white/15 px-2.5 py-2 text-right backdrop-blur">
                    <p className="text-[9px] font-medium text-blue-100">P(mua kèm)</p>
                    <p className="font-mono text-[15px] font-extrabold leading-tight">
                      {formatPct(ai.pBuy)}
                    </p>
                  </div>
                </div>

                <div className="no-scrollbar relative mt-3.5 flex gap-2 overflow-x-auto pb-0.5">
                  {ai.recommendations.slice(0, 3).map((rec) => {
                    const finalPrice = rec.price * (1 - ai.discountRate)
                    return (
                      <button
                        key={rec.stockCode}
                        onClick={() => addToCart(rec, 1, false, true)}
                        className="flex min-w-[162px] shrink-0 items-center gap-2.5 rounded-2xl bg-white p-2 text-left text-slate-900 shadow-sm transition active:scale-95"
                      >
                        <ProductArt product={rec} size="xs" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[10.5px] font-bold text-slate-900">
                            {rec.nameVi}
                          </p>
                          <p className="text-[10.5px] font-extrabold text-blue-700">
                            + {formatVND(finalPrice)}
                          </p>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* 8. Popular Products Grid */}
              <div className="pt-0.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="text-[14.5px] font-extrabold tracking-tight text-slate-900">
                    Bán chạy từ Dataset
                  </h3>
                  <button
                    onClick={() => {
                      setActiveCat('ALL')
                      setTab('catalog')
                    }}
                    className="inline-flex items-center gap-0.5 text-[11px] font-bold text-blue-700"
                  >
                    Xem 150 SP
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {mainProducts.slice(0, 4).map(renderProductCard)}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB: CATALOG + SEARCH CROSS-SELL ==================== */}
          {tab === 'catalog' && (
            <div className="animate-tab-enter space-y-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-[21px] font-extrabold tracking-tight text-slate-900">
                    Danh mục sản phẩm
                  </h2>
                  <p className="text-[11px] font-medium text-slate-500">
                    150 SKU tiêu biểu · <span className="font-mono text-slate-600">online_retail_II.csv</span>
                  </p>
                </div>
                <button
                  onClick={() => setCartOpen(true)}
                  className="shadow-card relative flex h-10 w-10 items-center justify-center rounded-full border border-slate-200/75 bg-white text-slate-700"
                >
                  <ShoppingCart className="h-[18px] w-[18px]" />
                  {totalCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-blue-700 px-1 text-[9.5px] font-extrabold text-white ring-2 ring-[#F6F8FC]">
                      {totalCount}
                    </span>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="shadow-card flex w-full items-center gap-2.5 rounded-full border border-slate-200/80 bg-white px-4 py-2.5 text-left text-[12.5px] font-medium text-slate-400 transition hover:border-blue-300"
              >
                <Search className="h-4 w-4 shrink-0 text-slate-400" />
                <span className="truncate">
                  {searchQuery || 'Tìm tên tiếng Việt, tiếng Anh hoặc SKU...'}
                </span>
              </button>

              {/* Category Pills */}
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                {Object.entries(CATEGORY_VI).map(([key, meta]) => {
                  const Icon = CAT_ICONS[key] || Sparkles
                  const active = activeCat === key
                  return (
                    <button
                      key={key}
                      onClick={() => setActiveCat(key)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                        active
                          ? 'bg-blue-700 text-white shadow-[0_4px_12px_rgba(29,78,216,0.28)]'
                          : 'border border-slate-200/80 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{meta.label}</span>
                    </button>
                  )
                })}
              </div>

              {/* Search-based Cross-Sell strip (Scene #5) */}
              {searchQuery.trim().length > 0 && (
                <div className="rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50/90 to-indigo-50/70 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold text-blue-900">
                    <Sparkles className="h-3.5 w-3.5 text-blue-700" />
                    Thường mua kèm khi tìm &ldquo;{searchQuery.trim()}&rdquo;
                  </p>
                  <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-0.5">
                    {ai.recommendations.slice(0, 3).map((rec) => (
                      <button
                        key={rec.stockCode}
                        onClick={() => addToCart(rec)}
                        className="flex min-w-[156px] shrink-0 items-center gap-2 rounded-xl bg-white p-2 text-left shadow-xs ring-1 ring-blue-100 active:scale-95"
                      >
                        <ProductArt product={rec} size="xs" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[10.5px] font-bold text-slate-800">{rec.nameVi}</p>
                          <p className="text-[10px] font-extrabold text-blue-700">+ {rec.priceVnd}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <p className="text-[11px] font-semibold text-slate-500">
                Hiển thị <span className="text-slate-900">{filteredProducts.length}</span> sản phẩm
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                {filteredProducts.slice(0, 60).map(renderProductCard)}
              </div>

              {filteredProducts.length === 0 && (
                <div className="shadow-card rounded-3xl bg-white px-4 py-10 text-center">
                  <p className="text-[13px] font-bold text-slate-700">
                    Không tìm thấy &ldquo;{searchQuery}&rdquo;
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Hãy thử từ khóa khác như đèn nến, kệ bánh, giáng sinh, giấy gói.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB: DEALS & AI CROSS-SELL ==================== */}
          {tab === 'deals' && (
            <div className="animate-tab-enter space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-[21px] font-extrabold tracking-tight text-slate-900">
                    Deal Hot &amp; AI
                  </h2>
                  <p className="text-[11px] font-medium text-slate-500">
                    Tối ưu giỏ hàng theo Two-Part &amp; Tobit
                  </p>
                </div>
                <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 font-mono text-[10.5px] font-bold text-rose-600">
                  {timer}
                </span>
              </div>

              {/* AI Score Card */}
              <div className="shadow-card rounded-[26px] border border-blue-100 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${ai.cellMeta.badgeClass}`}>
                      <Sparkles className="h-3 w-3" />
                      {ai.cellMeta.title}
                    </span>
                    {ai.isLiveML && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        LIVE ML · AUC {ai.metrics?.mean_roc_auc}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => setTab('profile')}
                    className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-blue-700"
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    Hồ sơ
                  </button>
                </div>

                <div className="mt-3.5 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-2xl bg-[#F6F8FC] px-2 py-2.5">
                    <p className="text-[9.5px] font-medium text-slate-500">P(mua kèm)</p>
                    <p className="mt-0.5 font-mono text-[15px] font-extrabold text-blue-700">
                      {formatPct(ai.pBuy)}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#F6F8FC] px-2 py-2.5">
                    <p className="text-[9.5px] font-medium text-slate-500">E[Y | Y&gt;0]</p>
                    <p className="mt-0.5 font-mono text-[15px] font-extrabold text-slate-900">
                      {formatGBP(ai.eAmt)}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-emerald-50 px-2 py-2.5">
                    <p className="text-[9.5px] font-medium text-emerald-700">Kỳ vọng E[Y]</p>
                    <p className="mt-0.5 font-mono text-[15px] font-extrabold text-emerald-700">
                      {formatGBP(ai.expectedAddon)}
                    </p>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-[10.5px]">
                  <span className="font-medium text-slate-500">Đối chứng mô hình</span>
                  <div className="flex items-center gap-2.5 font-mono font-bold">
                    <span className={ai.olsWarning ? 'text-rose-600' : 'text-slate-600'}>
                      OLS {formatGBP(ai.olsEstimate)}
                    </span>
                    <span className="text-slate-300">|</span>
                    <span className="text-indigo-700">
                      Tobit {formatGBP(ai.tobitEstimate)}
                    </span>
                  </div>
                </div>

                <p className="mt-2.5 rounded-2xl bg-blue-50/75 px-3 py-2.5 text-[11px] font-medium leading-relaxed text-blue-950">
                  <strong className="font-bold text-blue-800">{ai.cellMeta.strategy}:</strong> {ai.promoBanner}
                </p>
              </div>

              {/* AI Recommended Add-ons */}
              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-[14px] font-extrabold tracking-tight text-slate-900">
                    <Gift className="h-4 w-4 text-blue-700" />
                    Add-on AI đề xuất
                  </h3>
                  {ai.discountRate > 0 && (
                    <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[9.5px] font-bold text-white">
                      -{Math.round(ai.discountRate * 100)}%
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {ai.recommendations.map((rec) => {
                    const finalPrice = rec.price * (1 - ai.discountRate)
                    return (
                      <div
                        key={rec.stockCode}
                        onClick={() => openProduct(rec)}
                        className="group flex cursor-pointer flex-col rounded-[20px] border border-blue-100 bg-white p-2.5 shadow-card"
                      >
                        <ProductArt
                          product={rec}
                          size="md"
                          badgeText={ai.discountRate > 0 ? `-${Math.round(ai.discountRate * 100)}%` : 'AI'}
                        />
                        <p className="mt-2 line-clamp-2 text-[11.5px] font-bold text-slate-900">
                          {rec.nameVi}
                        </p>
                        <div className="mt-auto flex items-center justify-between pt-2">
                          <div>
                            <p className="text-[12.5px] font-extrabold text-blue-700">
                              {formatVND(finalPrice)}
                            </p>
                            {ai.discountRate > 0 && (
                              <p className="text-[9.5px] text-slate-400 line-through">
                                {formatVND(rec.price)}
                              </p>
                            )}
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              addToCart(rec, 1, false, true)
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-700 text-white shadow-sm transition active:scale-90"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Flash Sale Full List */}
              <div>
                <h3 className="mb-2.5 flex items-center gap-1.5 text-[14px] font-extrabold tracking-tight text-slate-900">
                  <Flame className="h-4 w-4 text-rose-500" />
                  Flash Sale Hôm Nay
                </h3>
                <div className="space-y-2.5">
                  {flashDeals.map((d) => (
                    <div
                      key={d.stockCode}
                      onClick={() => openProduct(d)}
                      className="shadow-card flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-200/70 bg-white p-2.5"
                    >
                      <ProductArt product={d} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12px] font-bold text-slate-900">{d.nameVi}</p>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[9.5px] font-extrabold text-rose-600">
                            -{d.discount}%
                          </span>
                          <span className="text-[12.5px] font-extrabold text-blue-700">
                            {formatVND(d.salePrice)}
                          </span>
                          <span className="text-[9.5px] text-slate-400 line-through">
                            {formatVND(d.price)}
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          addToCart({ ...d, price: d.salePrice })
                        }}
                        className="shrink-0 rounded-full bg-blue-700 px-3.5 py-1.5 text-[10.5px] font-bold text-white shadow-xs active:scale-95"
                      >
                        Mua
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB: NOTIFICATIONS ==================== */}
          {tab === 'notifications' && (
            <div className="animate-tab-enter space-y-3">
              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => setTab('home')}
                  className="press-spring shadow-card flex h-9 w-9 items-center justify-center rounded-full border border-white/80 bg-white/80 text-slate-700 backdrop-blur-md hover:bg-white"
                  aria-label="Quay lại Trang chủ"
                >
                  <ArrowLeft className="h-4.5 w-4.5" strokeWidth={2.3} />
                </button>
                <h2 className="text-[21px] font-extrabold tracking-tight text-slate-900">
                  Thông báo
                </h2>
              </div>
              <div className="space-y-2.5">
                {[
                  {
                    id: 1,
                    Icon: Sparkles,
                    tint: 'bg-blue-700 text-white',
                    title: `AI phân loại bạn vào ${ai.cellMeta.short}`,
                    desc: ai.promoBanner,
                    time: 'Vừa xong',
                    unread: true,
                    action: () => setCartOpen(true),
                  },
                  {
                    id: 2,
                    Icon: Gift,
                    tint: 'bg-violet-100 text-violet-700',
                    title: 'Ưu đãi bạn mới -100K',
                    desc: 'Giảm 50% hộp quà & giấy gói cho đơn đầu tiên từ kho Online Retail II.',
                    time: '15 phút',
                    unread: true,
                    action: () => setTab('deals'),
                  },
                  {
                    id: 3,
                    Icon: Flame,
                    tint: 'bg-rose-100 text-rose-600',
                    title: 'Flash Sale đang diễn ra',
                    desc: `Kệ bánh 3 tầng Regency & Đèn nến trái tim giảm tới 35% (còn ${timer}).`,
                    time: '1 giờ',
                    unread: false,
                    action: () => setTab('deals'),
                  },
                  {
                    id: 4,
                    Icon: TreePine,
                    tint: 'bg-emerald-100 text-emerald-700',
                    title: 'Mùa cao điểm Giáng sinh',
                    desc: 'Xác suất mua kèm giấy gói Noel tăng mạnh theo mô hình Two-Part.',
                    time: 'Hôm nay',
                    unread: false,
                    action: () => {
                      setActiveCat('CHRISTMAS')
                      setTab('catalog')
                    },
                  },
                ].map((n) => {
                  const Icon = n.Icon
                  return (
                    <button
                      key={n.id}
                      onClick={n.action}
                      className={`shadow-card flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition active:scale-[0.99] ${
                        n.unread
                          ? 'border-blue-100 bg-blue-50/50'
                          : 'border-slate-200/70 bg-white'
                      }`}
                    >
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${n.tint}`}>
                        <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-[12.5px] font-bold text-slate-900">{n.title}</p>
                          <span className="shrink-0 text-[10px] font-medium text-slate-400">{n.time}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">{n.desc}</p>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* ==================== TAB: PROFILE & AI CONTEXT ==================== */}
          {tab === 'profile' && (
            <div className="animate-tab-enter space-y-4">
              <div className="shadow-card flex items-center gap-3.5 rounded-[26px] border border-slate-200/70 bg-white p-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 text-lg font-extrabold text-white shadow-sm">
                  NC
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[16px] font-extrabold tracking-tight text-slate-900">
                    {authUser?.FullName || 'Chưa đăng nhập'}
                  </h2>
                  <p className="text-[11px] font-medium text-slate-500">
                    {authUser ? `@${authUser.Username} · ${authUser.Role}` : 'NoelCraft Mobile · Online Retail II'}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${ai.cellMeta.badgeClass}`}>
                      {ai.cellMeta.short}
                    </span>
                    {authUser ? (
                      <button
                        onClick={async () => {
                          changeSession('')
                          void logoutUser(authToken)
                        }}
                        className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-600 ring-1 ring-rose-200"
                      >
                        Đăng xuất
                      </button>
                    ) : (
                      <button
                        onClick={() => setAuthOpen(true)}
                        className="rounded-full bg-blue-700 px-2.5 py-0.5 text-[10px] font-bold text-white"
                      >
                        Đăng nhập / Đăng ký
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="shadow-card space-y-4 rounded-[26px] border border-slate-200/70 bg-white p-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <TrendingUp className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-[13.5px] font-extrabold text-slate-900">
                      Ngữ cảnh AI Cross-Sell
                    </h3>
                    <p className="text-[10.5px] text-slate-500">
                      Mô hình tự đổi chiến lược theo thời gian thực
                    </p>
                  </div>
                </div>

                {authUser && <p className="text-xs text-slate-600">{authUser.PriorOrders} đơn · Trung bình {formatGBP(authUser.PriorAvgSpend)}</p>}

                <div>
                  <label className="text-[11px] font-bold text-slate-700">Quốc gia giao hàng</label>
                  <select
                    value={context.country}
                    onChange={(e) => setContext({ ...context, country: e.target.value })}
                    className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-[#F6F8FC] px-3.5 py-2.5 text-[12px] font-semibold text-slate-800 focus:border-blue-600 focus:outline-none"
                  >
                    {CONTEXT_COUNTRIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

              </div>

              {onSwitchToStudio && (
                <button
                  onClick={onSwitchToStudio}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 py-3.5 text-[12px] font-bold text-white shadow-sm transition hover:bg-slate-800"
                >
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  <span>Mở Studio Dashboard (Benchmark &amp; Ma trận)</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* ==================== LIQUID CURVE NOTCHED BOTTOM NAV BAR (4 Tabs — no duplicate Bell) ==================== */}
        <LiquidBottomNav
          items={[
            { id: 'home', label: 'Trang chủ', icon: Home },
            { id: 'catalog', label: 'Danh mục', icon: LayoutGrid },
            { id: 'deals', label: 'Deal Hot', icon: Flame },
            { id: 'profile', label: 'Cá nhân', icon: User },
          ]}
          activeId={tab === 'notifications' ? 'home' : tab}
          onChange={setTab}
        />

        {/* ==================== PRODUCT DETAIL SCREEN (Scene #6: PDP) ==================== */}
        {selectedProduct && (
          <ProductDetailSheet
            product={selectedProduct}
            bundleItems={pdpBundleItems}
            cartCount={totalCount}
            onClose={() => setSelectedProduct(null)}
            onAddToCart={addToCart}
            onOpenCart={() => setCartOpen(true)}
            onShowToast={showToast}
          />
        )}

        {/* ==================== CART & AI CROSS-SELL SHEET ==================== */}
        {cartOpen && (
          <div className="animate-fade-in absolute inset-0 z-40 flex flex-col justify-end bg-slate-900/40 backdrop-blur-[2px]">
            <div className="animate-sheet-spring flex max-h-[90%] flex-col rounded-t-[32px] bg-[#F6F8FC] shadow-2xl">
              <div className="rounded-t-[32px] border-b border-slate-200/75 bg-white px-5 pb-3 pt-2.5">
                <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-slate-300" />
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-[15.5px] font-extrabold tracking-tight text-slate-900">
                      Giỏ hàng ({totalCount} món)
                    </h3>
                    <p className="text-[10.5px] font-semibold text-blue-700">
                      {ai.cellMeta.short} · P(mua kèm) = {formatPct(ai.pBuy)}
                    </p>
                  </div>
                  <button
                    onClick={() => setCartOpen(false)}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="no-scrollbar flex-1 space-y-3 overflow-y-auto px-4 py-3.5">
                {cart.length === 0 ? (
                  <div className="shadow-card rounded-3xl bg-white py-12 text-center text-[12px] font-medium text-slate-400">
                    Giỏ hàng đang trống. Hãy chọn sản phẩm nhé!
                  </div>
                ) : (
                  <>
                    {/* Progress Bar Gamification */}
                    <div className="rounded-2xl border border-blue-100 bg-white px-3.5 py-2.5 shadow-card">
                      <div className="flex items-center justify-between text-[10.5px] font-semibold">
                        <span className="text-slate-700">
                          {remainingGbp > 0
                            ? `Thêm ${formatVND(remainingGbp)} để mở khóa ưu đãi gói quà`
                            : 'Đã mở khóa ưu đãi gói quà tối ưu!'}
                        </span>
                        <span className="font-mono font-bold text-blue-700">{progressPct}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="progress-sheen h-full rounded-full transition-all duration-500 ease-out"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Cart Items */}
                    <div className="space-y-2">
                      {cart.map((item) => (
                        <div
                          key={item.stockCode}
                          className="shadow-card flex items-center gap-2.5 rounded-2xl border border-slate-200/70 bg-white p-2.5"
                        >
                          <ProductArt product={item} size="xs" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[11.5px] font-bold text-slate-900">
                              {item.nameVi}
                            </p>
                            <p className="text-[11px] font-extrabold text-blue-700">
                              {formatVND(item.price)}
                              {item.isAddon && (
                                <span className="ml-1.5 rounded-md bg-blue-50 px-1.5 py-0.5 text-[9px] font-bold text-blue-700">
                                  Add-on
                                </span>
                              )}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => updateQty(item.stockCode, -1)}
                              className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-slate-700"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-5 text-center font-mono text-[11.5px] font-bold">
                              {item.qty}
                            </span>
                            <button
                              onClick={() => updateQty(item.stockCode, 1)}
                              className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-700 text-white"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                            <button
                              onClick={() => removeFromCart(item.stockCode)}
                              className="ml-0.5 text-slate-300 transition hover:text-rose-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Smart AI Cross-Sell Upsell Strip */}
                    <div className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/90 to-indigo-50/60 p-3">
                      <div className="flex items-center justify-between">
                        <p className="flex items-center gap-1 text-[11.5px] font-extrabold text-blue-950">
                          <Sparkles className="h-3.5 w-3.5 text-blue-700" />
                          Gợi ý mua kèm ({ai.cellMeta.short})
                        </p>
                        <span className="font-mono text-[9.5px] font-bold text-indigo-700">
                          Tobit {formatGBP(ai.tobitEstimate)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10px] font-medium text-blue-900/75">
                        {ai.promoBanner}
                      </p>
                      <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-0.5">
                        {ai.recommendations
                          .filter((r) => !cart.find((c) => c.stockCode === r.stockCode))
                          .slice(0, 4)
                          .map((rec) => {
                            const finalPrice = rec.price * (1 - ai.discountRate)
                            return (
                              <button
                                key={rec.stockCode}
                                onClick={() => addToCart(rec, 1, false, true)}
                                className="flex min-w-[148px] shrink-0 items-center gap-2 rounded-xl bg-white p-2 text-left shadow-xs ring-1 ring-blue-100 active:scale-95"
                              >
                                <ProductArt product={rec} size="xs" />
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-[10.5px] font-bold text-slate-900">
                                    {rec.nameVi}
                                  </p>
                                  <p className="text-[10px] font-extrabold text-blue-700">
                                    + {formatVND(finalPrice)}
                                  </p>
                                </div>
                              </button>
                            )
                          })}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {cart.length > 0 && (
                <div className="border-t border-slate-200/80 bg-white px-5 py-3.5">
                  <div className="space-y-1 text-[11.5px]">
                    <div className="flex justify-between text-slate-500">
                      <span>Hàng chính</span>
                      <span className="font-semibold text-slate-700">{formatVND(mainSubtotal)}</span>
                    </div>
                    <div className="flex justify-between text-slate-500">
                      <span>
                        Mua kèm (Add-on)
                        {ai.discountRate > 0 && (
                          <span className="ml-1 rounded bg-rose-50 px-1 py-0.5 text-[9.5px] font-bold text-rose-600">
                            -{Math.round(ai.discountRate * 100)}%
                          </span>
                        )}
                      </span>
                      <span className="font-semibold text-slate-700">
                        {formatVND(effectiveAddonSubtotal)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-slate-100 pt-2 text-[14.5px] font-extrabold text-slate-900">
                      <span>Tổng cộng</span>
                      <span className="text-blue-700">{formatVND(grandTotal)}</span>
                    </div>
                  </div>
                  <button
                    onClick={async () => {
                      if (!authToken) {
                        setCartOpen(false)
                        setAuthOpen(true)
                        return
                      }
                      if (!backendStatus.dbConnected || !activeCustomerId) {
                        showToast('Chưa kết nối được SQL Server để tạo đơn hàng.')
                        return
                      }
                      setCheckingOut(true)
                      const snapshot = [...cart]
                      try {
                        const res = await createOrder({
                          customerId: activeCustomerId,
                          country: context.country,
                          items: snapshot,
                          discountGbp: Math.max(0, addonSubtotal - effectiveAddonSubtotal),
                        })
                        currentCart.current = []
                        setPaidTotal(res.total_gbp)
                        setLastOrderItems(snapshot)
                        refreshProfile()
                        logBehaviorEvent({
                          customerId: activeCustomerId,
                          sessionId,
                          eventType: 'PURCHASE',
                          stockCode: snapshot[0]?.stockCode || null,
                        })
                        setCart([])
                        setCartOpen(false)
                        setPostPurchaseOpen(true)
                      } catch {
                        showToast('Chưa xác nhận được đơn. Vui lòng kiểm tra lại giỏ.')
                        syncCart(() => fetchCart(activeCustomerId))
                      } finally {
                        setCheckingOut(false)
                      }
                    }}
                    disabled={Boolean(pending || checkingOut || cartError)}
                    className="btn-shimmer press-spring shadow-cta mt-3 flex w-full items-center justify-center gap-1.5 rounded-full bg-blue-700 py-3 text-[12.5px] font-bold text-white transition hover:bg-blue-800"
                  >
                    <span>{pending || checkingOut ? 'ĐANG ĐỒNG BỘ…' : authToken ? 'ĐẶT HÀNG NGAY' : 'ĐĂNG NHẬP · GIỎ KHÁCH SẼ ĐƯỢC THAY THẾ'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== SCENE #5: SMART SEARCH OVERLAY ==================== */}
        {searchOpen && (
          <SmartSearchOverlay
            query={searchQuery}
            onChangeQuery={setSearchQuery}
            onClose={() => setSearchOpen(false)}
            allProducts={allProducts}
            fallbackRecs={ai.recommendations}
            context={context}
            cart={cart}
            onSelectProduct={(p) => {
              setSearchOpen(false)
              openProduct(p)
            }}
            onAddToCart={(p) => addToCart(p, 1, false, Boolean(p.isAddon))}
          />
        )}

        {/* ==================== AUTH SCREEN (LOGIN / REGISTER) ==================== */}
        {authOpen && (
          <AuthScreen
            onSkipGuest={() => setAuthOpen(false)}
            onAuthSuccess={token => changeSession(token)}
          />
        )}

        {/* ==================== FORCE UPDATE / MAINTENANCE MODAL ==================== */}
        {versionAlert && (
          <ForceUpdateModal
            versionInfo={versionAlert}
            onDismissOptional={() => setVersionAlert(null)}
          />
        )}

        {/* ==================== SCENE #1: FULL POST-PURCHASE CROSS-SELL SCREEN ==================== */}
        {postPurchaseOpen && (
          <PostPurchaseSheet
            onOrderUpdated={refreshProfile}
            paidTotal={paidTotal}
            orderId={orderId}
            purchasedItems={lastOrderItems}
            allProducts={allProducts}
            mlRecommendations={ai.recommendations}
            aiCellShort={ai.cellMeta.short}
            isBackendSynced={backendStatus.dbConnected}
            onShowToast={showToast}
            onFinish={() => {
              setPostPurchaseOpen(false)
              setTab('home')
            }}
          />
        )}
      </div>
    </div>
  )
}
