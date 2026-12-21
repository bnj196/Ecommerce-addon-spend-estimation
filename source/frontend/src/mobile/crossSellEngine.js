// 100% LIVE ML Cross-Sell Engine — ZERO mock / rule-base / client-side simulation.
// Every score and ranked Add-on SKU comes directly from FastAPI MVC + Service Backend
// (twopart_model.joblib, tobit_model.joblib, ols_model.joblib, contextual_recommender.joblib).

import { CELL_META, P_THRESHOLD, AMT_THRESHOLD } from '../lib/scoring'
import { API_BASE, predictContextualCrossSell } from '../lib/apiClient'

export { P_THRESHOLD, AMT_THRESHOLD }
export const ML_API_URL = `${API_BASE}/contextual-cross-sell`

export const EMPTY_AI_STATE = {
  isLiveML: false,
  isLoading: false,
  predictionId: null,
  modelNames: null,
  metrics: null,
  pBuy: 0,
  eAmt: 0,
  expectedAddon: 0,
  tobitEstimate: 0,
  olsEstimate: 0,
  olsWarning: false,
  cellKey: 'O4_IT_TIEM_NANG',
  cellMeta: CELL_META.O4_IT_TIEM_NANG,
  recommendations: [],
  discountRate: 0,
  promoBanner: 'Đang chờ phản hồi từ mô hình ML backend...',
  mainSpend: 0,
}

export async function fetchContextualMLPrediction(cartMainItems, context, addonCatalog, options = {}) {
  const data = await predictContextualCrossSell({
    customer_id: options.customerId ?? null,
    flow_type: options.flowType ?? 'CONTEXTUAL',
    items: cartMainItems.map((it) => ({
      stockCode: it.stockCode,
      category: it.category || 'OTHER',
      price: Number(it.price) || 0,
      qty: Number(it.qty) || 1,
    })),
    country: context.country || 'United Kingdom',
    hour_of_day: Number(context.hourOfDay ?? 14),
    day_of_week: Number(context.dayOfWeek ?? 2),
    month: Number(context.month ?? (context.isPeakSeason ? 11 : 4)),
    is_peak_season: Boolean(context.isPeakSeason),
    is_returning: Boolean(context.isReturning),
    prior_orders: context.isReturning ? Number(context.priorOrders ?? 4) : 0,
    prior_avg_spend: context.isReturning ? Number(context.priorAvgSpend ?? 250) : 0,
    recency_days: context.isReturning ? Number(context.recencyDays ?? 21) : 0,
    top_k: 6,
    log_to_db: Boolean(options.logToDb),
  })

  const byCode = new Map(addonCatalog.map((a) => [a.stockCode, a]))
  const recs = (data.recommendations || []).map((r) => {
    const meta = byCode.get(r.stockCode)
    return meta
      ? { ...meta, mlProb: r.prob }
      : {
          stockCode: r.stockCode,
          description: r.description,
          nameVi: r.description,
          price: r.price,
          orders: r.orders,
          category: 'ADD_ON',
          isAddon: true,
          catLabel: 'Gói kèm',
          priceVnd: `${(Math.round((r.price * 32000) / 1000) * 1000).toLocaleString('vi-VN')}đ`,
          mlProb: r.prob,
        }
  })

  const cellKey = data.cell_key || 'O4_IT_TIEM_NANG'
  const cellMeta = CELL_META[cellKey] || CELL_META.O4_IT_TIEM_NANG
  const discountRate =
    cellKey === 'O2_TIEM_NANG_CHI_LON' ? 0.5 : cellKey === 'O3_DE_CHOT_DON_NHO' ? 0.2 : 0

  return {
    isLiveML: true,
    isLoading: false,
    predictionId: data.prediction_id ?? null,
    modelNames: data.model_names,
    metrics: data.recommender_metrics,
    pBuy: data.p_buy,
    eAmt: data.e_amt,
    expectedAddon: data.expected_addon,
    tobitEstimate: data.tobit_pred,
    olsEstimate: data.ols_pred,
    olsWarning: data.ols_pred < 0,
    cellKey,
    cellMeta,
    recommendations: recs,
    discountRate,
    promoBanner: cellMeta.action,
    mainSpend: cartMainItems.reduce((s, it) => s + it.price * it.qty, 0),
  }
}

export const CONTEXT_COUNTRIES = [
  { id: 'United Kingdom', label: '🇬🇧 Vương quốc Anh' },
  { id: 'Germany', label: '🇩🇪 Đức (Mua kèm cao)' },
  { id: 'France', label: '🇫🇷 Pháp (Mua kèm cao)' },
  { id: 'EIRE', label: '🇮🇪 Ireland' },
  { id: 'Other', label: '🌍 Quốc gia khác' },
]
