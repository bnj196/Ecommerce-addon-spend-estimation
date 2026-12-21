import React, { useMemo, useState } from 'react'
import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts'
import decisionMatrix from '../data/decision_matrix.json'
import personas from '../data/personas.json'
import { CELL_META, P_THRESHOLD, AMT_THRESHOLD, formatGBP } from '../lib/scoring'

export default function MatrixView() {
  const [filterCell, setFilterCell] = useState('ALL')

  const pointsByCell = useMemo(() => {
    const groups = {}
    for (const k of Object.keys(CELL_META)) groups[k] = []
    for (const row of decisionMatrix) {
      const k = row.cell_key
      if (!groups[k]) continue
      groups[k].push({
        pBuy: Number(row.P_buy) * 100,
        eAmt: Math.min(Number(row.E_amt_gbp), 220),
        rawEAmt: Number(row.E_amt_gbp),
        expected: Number(row.Expected_addon_gbp),
        actual: Number(row.actual_addon_gbp),
        cellKey: k,
      })
    }
    return groups
  }, [])

  const tableRows = useMemo(() => {
    const list = filterCell === 'ALL'
      ? decisionMatrix
      : decisionMatrix.filter((r) => r.cell_key === filterCell)
    return list.slice(0, 60)
  }, [filterCell])

  const keyPersonas = useMemo(() => {
    const keep = new Set([
      'main_spend',
      'main_quantity',
      'n_unique_items',
      'avg_item_price',
      'prior_avg_spend',
      'prior_orders',
      'recency_days',
      'is_uk',
      'country_Germany',
      'country_France',
      'country_Other',
      'cat_KITCHEN_HOME',
      'cat_GIFT_DECOR',
      'addon_spend',
    ])
    return personas.filter((p) => keep.has(p.feature))
  }, [])

  return (
    <div className="space-y-6">
      {/* Scatter chart */}
      <div className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Bản đồ Ma trận Quyết định 4 ô (1,000 hóa đơn tập Test)
            </h2>
            <p className="text-xs text-slate-500">
              Trục ngang: Xác suất mua kèm <code>P_buy (%)</code> · Trục dọc: Mức chi dự kiến nếu mua <code>E_amt (GBP)</code>
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(CELL_META).map(([k, meta]) => (
              <span key={k} className={`badge ${meta.badgeClass}`}>
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: meta.color }} />
                {meta.short} ({pointsByCell[k]?.length || 0})
              </span>
            ))}
          </div>
        </div>

        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 12, right: 20, bottom: 16, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                type="number"
                dataKey="pBuy"
                name="P_buy"
                unit="%"
                domain={[0, 100]}
                tick={{ fontSize: 12 }}
              />
              <YAxis
                type="number"
                dataKey="eAmt"
                name="E_amt"
                unit="£"
                domain={[0, 220]}
                tick={{ fontSize: 12 }}
              />
              <ZAxis range={[22, 48]} />
              <ReferenceLine
                x={P_THRESHOLD * 100}
                stroke="#0f172a"
                strokeDasharray="4 4"
                label={{ value: `P = ${(P_THRESHOLD * 100).toFixed(1)}%`, position: 'insideTopRight', fontSize: 11, fill: '#0f172a' }}
              />
              <ReferenceLine
                y={AMT_THRESHOLD}
                stroke="#0f172a"
                strokeDasharray="4 4"
                label={{ value: `E_amt = £${AMT_THRESHOLD}`, position: 'insideTopRight', fontSize: 11, fill: '#0f172a' }}
              />
              <Tooltip
                cursor={{ strokeDasharray: '3 3' }}
                content={({ payload }) => {
                  if (!payload || !payload.length) return null
                  const d = payload[0].payload
                  const meta = CELL_META[d.cellKey]
                  return (
                    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg">
                      <p className="font-semibold text-slate-900">{meta?.title}</p>
                      <p className="mt-1 text-slate-600">P_buy: <strong>{d.pBuy.toFixed(1)}%</strong></p>
                      <p className="text-slate-600">E_amt: <strong>{formatGBP(d.rawEAmt)}</strong></p>
                      <p className="text-slate-600">Kỳ vọng: <strong>{formatGBP(d.expected)}</strong></p>
                      <p className="text-indigo-700">Thực tế add-on: <strong>{formatGBP(d.actual)}</strong></p>
                    </div>
                  )
                }}
              />
              {Object.entries(CELL_META).map(([k, meta]) => (
                <Scatter
                  key={k}
                  name={meta.short}
                  data={pointsByCell[k]}
                  fill={meta.color}
                  fillOpacity={0.68}
                />
              ))}
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Filterable table */}
      <div className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Chi tiết hóa đơn &amp; chiến lược hành động</h2>
            <p className="text-xs text-slate-500">Hiển thị tối đa 60 dòng đầu tiên theo bộ lọc</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setFilterCell('ALL')}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                filterCell === 'ALL' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              Tất cả (1,000)
            </button>
            {Object.entries(CELL_META).map(([k, meta]) => (
              <button
                key={k}
                onClick={() => setFilterCell(k)}
                className={`rounded-full border px-3 py-1 text-xs font-medium ${
                  filterCell === k ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {meta.short}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-80 overflow-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-3">Phân loại</th>
                <th className="py-2 px-2 text-right">P_buy</th>
                <th className="py-2 px-2 text-right">E_amt</th>
                <th className="py-2 px-2 text-right">Kỳ vọng</th>
                <th className="py-2 px-2 text-right">Thực tế</th>
                <th className="py-2 pl-3">Chiến lược gợi ý</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tableRows.map((row, idx) => {
                const meta = CELL_META[row.cell_key] || CELL_META.O4_IT_TIEM_NANG
                const actual = Number(row.actual_addon_gbp)
                return (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    <td className="py-2 pr-3 whitespace-nowrap">
                      <span className={`badge ${meta.badgeClass}`}>{meta.short}</span>
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums">{(Number(row.P_buy) * 100).toFixed(1)}%</td>
                    <td className="py-2 px-2 text-right tabular-nums">{formatGBP(row.E_amt_gbp)}</td>
                    <td className="py-2 px-2 text-right tabular-nums text-indigo-700 font-medium">
                      {formatGBP(row.Expected_addon_gbp)}
                    </td>
                    <td className={`py-2 px-2 text-right tabular-nums font-semibold ${actual > 0 ? 'text-emerald-700' : 'text-slate-400'}`}>
                      {formatGBP(actual)}
                    </td>
                    <td className="py-2 pl-3 text-xs text-slate-600">{row.strategy}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Persona comparison */}
      <div className="card p-5">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">Chân dung khách hàng: Nhóm không mua (Y = 0) vs Nhóm mua nhiều (Top 25%)</h2>
          <p className="text-xs text-slate-500">Nguồn: <code>results/persona_comparison.csv</code></p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-3">Đặc trưng</th>
                <th className="py-2 px-2 text-right">Không mua (Y = 0)</th>
                <th className="py-2 px-2 text-right">Mua nhiều (Top 25%)</th>
                <th className="py-2 pl-2 text-right">Tỷ lệ (Top / Y=0)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {keyPersonas.map((p) => {
                const ratio = p.ratio_high_to_zero ? `${Number(p.ratio_high_to_zero).toFixed(2)}×` : '—'
                const isBig = Number(p.ratio_high_to_zero) >= 1.5
                return (
                  <tr key={p.feature}>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-slate-800">{p.business_meaning}</p>
                      <p className="font-mono text-[11px] text-slate-400">{p.feature}</p>
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums text-slate-600">
                      {Number(p.mean_non_buyer_Y0).toLocaleString('en-GB', { maximumFractionDigits: 3 })}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums font-semibold text-slate-900">
                      {Number(p.mean_high_buyer_top25).toLocaleString('en-GB', { maximumFractionDigits: 3 })}
                    </td>
                    <td className="py-2.5 pl-2 text-right tabular-nums">
                      <span
                        className={
                          isBig
                            ? 'rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700'
                            : 'text-slate-600'
                        }
                      >
                        {ratio}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
