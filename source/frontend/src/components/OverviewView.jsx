import React, { useMemo } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { CheckCircle2, AlertTriangle, TrendingUp, Package, Layers, ShieldCheck } from 'lucide-react'
import benchmarkData from '../data/benchmark.json'
import decisionMatrix from '../data/decision_matrix.json'
import catalogData from '../data/catalog.json'
import { CELL_META, CATEGORY_META, formatGBP, formatPct } from '../lib/scoring'

export default function OverviewView() {
  const cellSummary = useMemo(() => {
    const map = {}
    for (const row of decisionMatrix) {
      const k = row.cell_key
      if (!map[k]) {
        map[k] = {
          cellKey: k,
          n: 0,
          actualPos: 0,
          sumActual: 0,
          sumActualPos: 0,
          sumP: 0,
          sumEamt: 0,
          sumExp: 0,
        }
      }
      const act = Number(row.actual_addon_gbp) || 0
      map[k].n += 1
      map[k].sumActual += act
      if (act > 0) {
        map[k].actualPos += 1
        map[k].sumActualPos += act
      }
      map[k].sumP += Number(row.P_buy) || 0
      map[k].sumEamt += Number(row.E_amt_gbp) || 0
      map[k].sumExp += Number(row.Expected_addon_gbp) || 0
    }
    return Object.keys(CELL_META).map((k) => {
      const g = map[k] || { n: 0, actualPos: 0, sumActual: 0, sumActualPos: 0, sumP: 0, sumEamt: 0, sumExp: 0 }
      const predBuyRate = g.n ? (g.sumP / g.n) * 100 : 0
      const actualBuyRate = g.n ? (g.actualPos / g.n) * 100 : 0
      return {
        key: k,
        name: CELL_META[k].short,
        title: CELL_META[k].title,
        strategy: CELL_META[k].strategy,
        color: CELL_META[k].color,
        badgeClass: CELL_META[k].badgeClass,
        n: g.n,
        predBuyRate: Number(predBuyRate.toFixed(1)),
        actualBuyRate: Number(actualBuyRate.toFixed(1)),
        avgPredAmt: g.n ? Number((g.sumEamt / g.n).toFixed(2)) : 0,
        avgActualPos: g.actualPos ? Number((g.sumActualPos / g.actualPos).toFixed(2)) : 0,
        avgExp: g.n ? Number((g.sumExp / g.n).toFixed(2)) : 0,
        avgActual: g.n ? Number((g.sumActual / g.n).toFixed(2)) : 0,
      }
    })
  }, [])

  const categoryChartData = useMemo(() => {
    const counts = catalogData.categoryRowCounts || {}
    return Object.entries(counts)
      .map(([key, rows]) => ({
        key,
        name: CATEGORY_META[key]?.short || key,
        rows,
        fill: CATEGORY_META[key]?.color || '#64748b',
      }))
      .sort((a, b) => b.rows - a.rows)
  }, [])

  const negChartData = benchmarkData.map((row) => ({
    name: row['Mô hình'],
    mae: Number(row['MAE (GBP)']),
    negPct: Number(String(row['Tỷ lệ dự báo Âm']).replace('%', '')),
    revDiff: Number(String(row['Chênh lệch doanh thu']).replace('%', '').replace('+', '')),
  }))

  const twoPart = benchmarkData.find((r) => r['Mô hình'].includes('Two-Part')) || {}
  const ols = benchmarkData.find((r) => r['Mô hình'].includes('OLS')) || {}

  return (
    <div className="space-y-6">
      {/* KPI Header */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wide">Danh mục Online Retail II</span>
            <Package className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {(catalogData.totalUniqueMain + catalogData.totalUniqueAddon).toLocaleString()} SKU
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {catalogData.totalUniqueMain.toLocaleString()} mã hàng chính · {catalogData.totalUniqueAddon} mã add-on
          </p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wide">MAE tốt nhất (Two-Part)</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{twoPart['MAE (GBP)']} GBP</p>
          <p className="mt-1 text-xs text-emerald-700 font-medium">
            Chênh lệch tổng doanh thu chỉ {twoPart['Chênh lệch doanh thu']}
          </p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wide">Dự báo âm bị triệt tiêu</span>
            <ShieldCheck className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">0.00%</p>
          <p className="mt-1 text-xs text-slate-500">
            So với OLS: <span className="font-semibold text-rose-600">{ols['Số dự báo Âm (<0)']} đơn âm ({ols['Tỷ lệ dự báo Âm']})</span>
          </p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wide">Kiểm chứng phân nhóm</span>
            <Layers className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">14.8×</p>
          <p className="mt-1 text-xs text-slate-500">
            Chi tiêu thực tế Ô 1 (£44.87) cao gấp 14.8 lần Ô 4 (£3.04)
          </p>
        </div>
      </div>

      {/* Benchmark + Category distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">So sánh 3 mô hình trên tập kiểm thử</h2>
              <p className="text-xs text-slate-500">Nguồn: <code>results/expanded_benchmark.csv</code></p>
            </div>
            <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" /> Two-Part &amp; Tobit: 0 dự báo âm
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-3">Mô hình</th>
                  <th className="py-2.5 px-3 text-right">MAE (GBP)</th>
                  <th className="py-2.5 px-3 text-right">RMSE (GBP)</th>
                  <th className="py-2.5 px-3 text-right">Dự báo âm</th>
                  <th className="py-2.5 px-3 text-right">Min (GBP)</th>
                  <th className="py-2.5 pl-3 text-right">Lệch doanh thu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {benchmarkData.map((row) => {
                  const hasNeg = Number(row['Số dự báo Âm (<0)']) > 0
                  const isTwoPart = row['Mô hình'].includes('Two-Part')
                  return (
                    <tr
                      key={row['Mô hình']}
                      className={isTwoPart ? 'bg-indigo-50/40 font-medium' : ''}
                    >
                      <td className="py-3 pr-3 text-slate-900">
                        <div className="flex items-center gap-2">
                          {hasNeg ? (
                            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-500" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                          )}
                          <span>{row['Mô hình']}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums">{row['MAE (GBP)']}</td>
                      <td className="py-3 px-3 text-right tabular-nums">{row['RMSE (GBP)']}</td>
                      <td className="py-3 px-3 text-right tabular-nums">
                        <span
                          className={
                            hasNeg
                              ? 'rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700'
                              : 'rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700'
                          }
                        >
                          {row['Số dự báo Âm (<0)']} ({row['Tỷ lệ dự báo Âm']})
                        </span>
                      </td>
                      <td className={`py-3 px-3 text-right tabular-nums ${hasNeg ? 'text-rose-600 font-semibold' : 'text-slate-700'}`}>
                        {row['Giá trị nhỏ nhất (GBP)']}
                      </td>
                      <td className="py-3 pl-3 text-right tabular-nums">{row['Chênh lệch doanh thu']}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-5 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={negChartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="mae" name="MAE (GBP)" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                <Bar dataKey="negPct" name="Tỷ lệ dự báo âm (%)" fill="#e11d48" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="text-base font-semibold text-slate-900">Phân bố 5 ngành hàng chính</h2>
          <p className="mb-4 text-xs text-slate-500">Từ 789,925 dòng giao dịch hợp lệ</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData} layout="vertical" margin={{ left: 10, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <YAxis type="category" dataKey="name" width={88} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v) => [`${Number(v).toLocaleString()} dòng`, 'Giao dịch']} />
                <Bar dataKey="rows" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
            Ứng dụng hỗ trợ <strong>toàn bộ 5 ngành hàng</strong> của bộ dữ liệu <em>Online Retail II</em> — không bị bó hẹp vào một chủ đề đơn lẻ. Kiến trúc Two-Part / Tobit cũng tái sử dụng được cho mọi bài toán dữ liệu dồn cục tại 0.
          </p>
        </div>
      </div>

      {/* 4-cell Calibration validation */}
      <div className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Kiểm chứng độ hiệu chuẩn phân nhóm (1,000 hóa đơn Test)</h2>
            <p className="text-xs text-slate-500">
              Đối chiếu dự báo của mô hình với kết quả thực tế xảy ra (<code>results/test_decision_matrix.csv</code>)
            </p>
          </div>
          <span className="badge bg-slate-100 text-slate-700 border border-slate-200">
            Ngưỡng Train: P ≥ 13.6% · E_amt ≥ £52
          </span>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cellSummary} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis unit="%" tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v) => [`${v}%`]} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="predBuyRate" name="P_buy dự báo TB (%)" fill="#6366f1" radius={[6, 6, 0, 0]} />
                <Bar dataKey="actualBuyRate" name="Tỷ lệ mua thực tế (%)" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-2">Nhóm</th>
                  <th className="py-2 px-2 text-right">n</th>
                  <th className="py-2 px-2 text-right">P_buy / Thực tế</th>
                  <th className="py-2 px-2 text-right">E_amt / Thực tế*</th>
                  <th className="py-2 pl-2 text-right">Chi TB thực tế</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cellSummary.map((c) => (
                  <tr key={c.key}>
                    <td className="py-2.5 pr-2">
                      <span className={`badge ${c.badgeClass}`}>{c.name}</span>
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums text-slate-600">{c.n}</td>
                    <td className="py-2.5 px-2 text-right tabular-nums">
                      {c.predBuyRate}% / <strong className="text-slate-900">{c.actualBuyRate}%</strong>
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums">
                      {formatGBP(c.avgPredAmt)} / <strong className="text-slate-900">{formatGBP(c.avgActualPos)}</strong>
                    </td>
                    <td className="py-2.5 pl-2 text-right font-semibold tabular-nums text-slate-900">
                      {formatGBP(c.avgActual)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-[11px] text-slate-500">
              *Mức chi trung bình thực tế tính trên nhóm có phát sinh mua kèm (Y &gt; 0). Lưu ý nhóm Ô 2 có cỡ mẫu nhỏ (n = 36).
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
