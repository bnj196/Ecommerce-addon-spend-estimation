import React, { useMemo } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { CheckCircle2, ArrowUpRight, ArrowDownRight } from 'lucide-react'
import drivers from '../data/drivers.json'
import whatif from '../data/whatif.json'
import { formatGBP } from '../lib/scoring'

export default function DriversView() {
  const driverChartData = useMemo(
    () =>
      drivers
        .slice(0, 14)
        .map((d) => ({
          feature: d.feature,
          label: d.business_meaning,
          ame: Number(Number(d.marginal_effect_gbp).toFixed(2)),
          pVal: Number(d.p_value),
          sig: d.significant_p05 === 'True' || d.significant_p05 === true,
          oddsRatio: Number(Number(d.odds_ratio).toFixed(2)),
          pctIfBuy: Number(Number(d.pct_effect_if_buy).toFixed(1)),
        }))
        .sort((a, b) => Math.abs(b.ame) - Math.abs(a.ame)),
    []
  )

  const whatifChartData = useMemo(
    () =>
      whatif.map((row) => ({
        name: row['Kịch bản'].replace(/^Kịch bản\s+[A-Z]:\s*/i, ''),
        fullName: row['Kịch bản'],
        revenue: Number(row['Tổng doanh thu Add-on kỳ vọng (GBP)']),
        revGrowth: Number(String(row['Tăng trưởng doanh thu (%)']).replace('%', '').replace('+', '')),
        highOrders: Number(row['Số đơn Ô 1 + Ô 2 (Chi lớn)']),
        highGrowth: Number(String(row['Tăng trưởng nhóm chi lớn (%)']).replace('%', '').replace('+', '')),
      })),
    []
  )

  return (
    <div className="space-y-6">
      {/* Driver Tornado Chart */}
      <div className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Top yếu tố quyết định mức chi tiêu mua kèm (Tobit Marginal Effects)
            </h2>
            <p className="text-xs text-slate-500">
              Nguồn: <code>results/driver_ranking.csv</code> · Màu xanh = tác động dương, đỏ = tác động âm
            </p>
          </div>
          <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="h-3.5 w-3.5" /> Kiểm định p &lt; 0.05
          </span>
        </div>

        <div className="h-96">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={driverChartData}
              layout="vertical"
              margin={{ top: 8, right: 24, left: 20, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
              <XAxis type="number" unit="£" tick={{ fontSize: 12 }} />
              <YAxis type="category" dataKey="feature" width={145} tick={{ fontSize: 11 }} />
              <ReferenceLine x={0} stroke="#0f172a" />
              <Tooltip
                content={({ payload }) => {
                  if (!payload || !payload.length) return null
                  const d = payload[0].payload
                  return (
                    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg">
                      <p className="font-semibold text-slate-900">{d.label}</p>
                      <p className="font-mono text-[11px] text-slate-400">{d.feature}</p>
                      <p className="mt-1.5 text-slate-700">
                        Hiệu ứng biên Tobit: <strong>{d.ame > 0 ? `+£${d.ame}` : `£${d.ame}`}</strong>
                      </p>
                      <p className="text-slate-700">Odds Ratio (Tầng 1): <strong>{d.oddsRatio}×</strong></p>
                      <p className="text-slate-700">Tác động nếu mua (Tầng 2): <strong>{d.pctIfBuy > 0 ? `+${d.pctIfBuy}%` : `${d.pctIfBuy}%`}</strong></p>
                      <p className={`mt-1 font-medium ${d.sig ? 'text-emerald-700' : 'text-slate-500'}`}>
                        {d.sig ? `Có ý nghĩa thống kê (p = ${d.pVal.toExponential(2)})` : `Chưa đủ ý nghĩa (p = ${d.pVal.toFixed(3)})`}
                      </p>
                    </div>
                  )
                }}
              />
              <Bar dataKey="ame" radius={[4, 4, 4, 4]}>
                {driverChartData.map((entry) => (
                  <Cell
                    key={entry.feature}
                    fill={entry.ame >= 0 ? (entry.sig ? '#059669' : '#6ee7b7') : entry.sig ? '#e11d48' : '#fda4af'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Detail table */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-3">Yếu tố</th>
                <th className="py-2 px-2 text-right">Hiệu ứng biên (£)</th>
                <th className="py-2 px-2 text-right">Odds Ratio</th>
                <th className="py-2 px-2 text-right">% nếu có mua</th>
                <th className="py-2 pl-2 text-right">Ý nghĩa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {driverChartData.slice(0, 10).map((d) => (
                <tr key={d.feature}>
                  <td className="py-2 pr-3">
                    <p className="font-medium text-slate-800">{d.label}</p>
                    <p className="font-mono text-[11px] text-slate-400">{d.feature}</p>
                  </td>
                  <td className={`py-2 px-2 text-right font-semibold tabular-nums ${d.ame >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {d.ame >= 0 ? `+${d.ame.toFixed(2)}` : d.ame.toFixed(2)}
                  </td>
                  <td className="py-2 px-2 text-right tabular-nums text-slate-700">{d.oddsRatio.toFixed(2)}×</td>
                  <td className={`py-2 px-2 text-right tabular-nums ${d.pctIfBuy >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {d.pctIfBuy >= 0 ? `+${d.pctIfBuy}%` : `${d.pctIfBuy}%`}
                  </td>
                  <td className="py-2 pl-2 text-right">
                    <span
                      className={`badge ${
                        d.sig
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {d.sig ? 'p < 0.05' : 'Không'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* What-If Simulation */}
      <div className="card p-5">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">Mô phỏng kịch bản kinh doanh (What-If Simulation)</h2>
          <p className="text-xs text-slate-500">
            Thử nghiệm tác động chiến dịch trước khi triển khai thật (<code>results/what_if_simulation.csv</code>)
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {whatifChartData.map((w, idx) => {
            const pos = w.revGrowth > 0
            const neg = w.revGrowth < 0
            return (
              <div
                key={w.fullName}
                className={`rounded-2xl border p-4 ${
                  idx === 1
                    ? 'border-emerald-300 bg-emerald-50/40'
                    : neg
                    ? 'border-rose-200 bg-rose-50/40'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <p className="text-xs font-semibold text-slate-800">{w.fullName}</p>
                <p className="mt-2 text-xl font-bold tabular-nums text-slate-900">{formatGBP(w.revenue)}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`inline-flex items-center gap-0.5 font-semibold ${
                      pos ? 'text-emerald-700' : neg ? 'text-rose-600' : 'text-slate-500'
                    }`}
                  >
                    {pos ? <ArrowUpRight className="h-3.5 w-3.5" /> : neg ? <ArrowDownRight className="h-3.5 w-3.5" /> : null}
                    {w.revGrowth > 0 ? `+${w.revGrowth}%` : `${w.revGrowth}%`} doanh thu
                  </span>
                </div>
                <p className="mt-2 text-[11px] text-slate-600">
                  Nhóm chi lớn (Ô 1 + Ô 2): <strong>{w.highOrders} đơn</strong>{' '}
                  <span className={w.highGrowth > 0 ? 'text-emerald-700 font-semibold' : ''}>
                    ({w.highGrowth > 0 ? `+${w.highGrowth}%` : `${w.highGrowth}%`})
                  </span>
                </p>
              </div>
            )
          })}
        </div>

        <div className="mt-5 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={whatifChartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis unit="%" tick={{ fontSize: 12 }} />
              <ReferenceLine y={0} stroke="#0f172a" />
              <Tooltip formatter={(v) => [`${v}%`]} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="revGrowth" name="Tăng trưởng doanh thu add-on (%)" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              <Bar dataKey="highGrowth" name="Tăng trưởng đơn Ô 1 + Ô 2 (%)" fill="#10b981" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}
