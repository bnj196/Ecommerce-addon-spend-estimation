import React, { useState } from 'react'
import { ArrowRight, Lock, User, Mail, Globe, Sparkles, Eye, EyeOff, AlertCircle } from 'lucide-react'
import { loginUser, registerUser } from '../lib/apiClient'
import { CONTEXT_COUNTRIES } from './crossSellEngine'

/**
 * Màn hình Đăng nhập / Đăng ký thật (kết nối SQL Server + PBKDF2-SHA256 Token Session).
 * Đồng bộ hoàn toàn design system sáng + Royal Blue #1D4ED8 của NoelCraft Mobile.
 */
export default function AuthScreen({ onAuthSuccess, onSkipGuest }) {
  const [mode, setMode] = useState('login') // 'login' | 'register'
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [country, setCountry] = useState('United Kingdom')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res =
        mode === 'login'
          ? await loginUser({ username: username.trim(), password })
          : await registerUser({
              username: username.trim(),
              password,
              fullName: fullName.trim(),
              email: email.trim() || null,
              country,
            })
      onAuthSuccess(res.token, res.user)
    } catch (err) {
      if (err.status === 401) setError('Sai tên đăng nhập hoặc mật khẩu.')
      else if (err.status === 409) setError('Tên đăng nhập hoặc email đã tồn tại.')
      else if (err.status === 422) setError('Vui lòng kiểm tra lại thông tin đăng ký.')
      else setError('Không thể kết nối Backend API. Vui lòng kiểm tra server đang chạy.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="animate-fade-in absolute inset-0 z-50 flex flex-col justify-between overflow-y-auto bg-[#F6F8FC] px-5 pb-6 pt-10 no-scrollbar">
      <div>
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center">
          <div className="shadow-cta flex h-14 w-14 items-center justify-center rounded-[20px] bg-gradient-to-br from-blue-600 to-indigo-700 text-white">
            <Sparkles className="h-7 w-7" />
          </div>
          <h1 className="mt-3.5 text-[22px] font-extrabold tracking-tight text-slate-900">
            NoelCraft AI
          </h1>
          <p className="mt-1 text-[12px] font-medium text-slate-500">
            {mode === 'login'
              ? 'Đăng nhập sẽ thay giỏ khách bằng giỏ của tài khoản'
              : 'Tạo tài khoản mới trên hệ thống SQL Server'}
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="mt-6 grid grid-cols-2 rounded-full bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login')
              setError(null)
            }}
            className={`rounded-full py-2 text-[12px] font-bold transition ${
              mode === 'login' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register')
              setError(null)
            }}
            className={`rounded-full py-2 text-[12px] font-bold transition ${
              mode === 'register' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            Đăng ký
          </button>
        </div>

        {/* Form Card */}
        <form
          key={mode}
          onSubmit={handleSubmit}
          className="animate-tab-enter shadow-card mt-4 space-y-3 rounded-[26px] border border-slate-200/75 bg-white p-4"
        >
          {error && (
            <div className="animate-shake flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="text-[11px] font-bold text-slate-700">Họ và tên</label>
              <div className="relative mt-1">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nguyễn Văn A"
                  className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] py-2.5 pl-10 pr-3.5 text-[12.5px] font-medium focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="text-[11px] font-bold text-slate-700">Tên đăng nhập</label>
            <div className="relative mt-1">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="minhanh / lukas / claire"
                className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] py-2.5 pl-10 pr-3.5 text-[12.5px] font-medium focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {mode === 'register' && (
            <>
              <div>
                <label className="text-[11px] font-bold text-slate-700">Email (tùy chọn)</label>
                <div className="relative mt-1">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="email@example.com"
                    className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] py-2.5 pl-10 pr-3.5 text-[12.5px] font-medium focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-700">Quốc gia giao hàng</label>
                <div className="relative mt-1">
                  <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] py-2.5 pl-10 pr-3.5 text-[12.5px] font-semibold text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
                  >
                    {CONTEXT_COUNTRIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}

          <div>
            <label className="text-[11px] font-bold text-slate-700">Mật khẩu</label>
            <div className="relative mt-1">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type={showPw ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] py-2.5 pl-10 pr-10 text-[12.5px] font-medium focus:border-blue-600 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-shimmer press-spring shadow-cta mt-1 flex w-full items-center justify-center gap-1.5 rounded-full bg-blue-700 py-3 text-[12.5px] font-bold text-white transition hover:bg-blue-800 disabled:opacity-60"
          >
            <span>
              {loading
                ? 'Đang xử lý...'
                : mode === 'login'
                ? 'ĐĂNG NHẬP'
                : 'TẠO TÀI KHOẢN'}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        {/* Quick demo hint for SQL Server accounts */}
        {mode === 'login' && (
          <div className="mt-3 rounded-2xl border border-blue-100 bg-blue-50/70 px-3.5 py-2.5 text-[10.5px] text-blue-900">
            <p className="font-bold">Tài khoản SQL Server có sẵn (MK: <code className="font-mono">123456</code>):</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {['minhanh', 'lukas', 'claire'].map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => {
                    setUsername(u)
                    setPassword('123456')
                  }}
                  className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[10px] font-bold text-blue-700 ring-1 ring-blue-200"
                >
                  {u}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {onSkipGuest && (
        <button
          type="button"
          onClick={onSkipGuest}
          className="mt-5 text-center text-[11.5px] font-semibold text-slate-500 hover:text-blue-700"
        >
          Đóng &amp; tiếp tục xem →
        </button>
      )}
    </div>
  )
}
