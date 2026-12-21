import React, { useState } from 'react'
import {
  LayoutDashboard,
  ShoppingCart,
  Grid2x2,
  SlidersHorizontal,
  BarChart3,
  Smartphone,
} from 'lucide-react'
import OverviewView from './components/OverviewView'
import StorefrontView from './components/StorefrontView'
import MatrixView from './components/MatrixView'
import DriversView from './components/DriversView'
import MobileApp from './mobile/MobileApp'

const TABS = [
  { id: 'overview', label: 'Tổng quan & Benchmark', icon: LayoutDashboard },
  { id: 'storefront', label: 'Cửa hàng & Checkout AI', icon: ShoppingCart },
  { id: 'matrix', label: 'Ma trận 4 ô & Chân dung', icon: Grid2x2 },
  { id: 'drivers', label: 'Yếu tố & What-If', icon: SlidersHorizontal },
]

export default function App() {
  const [appMode, setAppMode] = useState('mobile') // 'mobile' | 'studio'
  const [activeTab, setActiveTab] = useState('storefront')

  if (appMode === 'mobile') {
    return <MobileApp onSwitchToStudio={() => setAppMode('studio')} />
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-slate-900 sm:text-base">
                Retail Decision Studio
              </h1>
              <p className="text-[11px] text-slate-500">
                Online Retail II (4,631 SKU) · Tobit &amp; Two-Part Hurdle Decision System
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setAppMode('mobile')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-800 sm:text-sm"
            >
              <Smartphone className="h-4 w-4" />
              <span>Mobile App</span>
            </button>
            {TABS.map((tab) => {
              const Icon = tab.icon
              const active = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {activeTab === 'overview' && <OverviewView />}
        {activeTab === 'storefront' && <StorefrontView />}
        {activeTab === 'matrix' && <MatrixView />}
        {activeTab === 'drivers' && <DriversView />}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-4">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:px-6">
          <span>Dữ liệu thực tế từ <code>online_retail_II.csv</code> &amp; <code>results/*.csv</code></span>
          <span>Tab Cửa hàng dùng mô phỏng client-side · Sẵn sàng kết nối FastAPI backend sau</span>
        </div>
      </footer>
    </div>
  )
}
