import React from 'react'
import { Download, Wrench, AlertTriangle } from 'lucide-react'

/**
 * Màn hình chặn khi Backend trả về FORCE_UPDATE hoặc MAINTENANCE từ dbo.AppVersions.
 */
export default function ForceUpdateModal({ versionInfo, onDismissOptional }) {
  if (!versionInfo) return null
  const isMaintenance = versionInfo.update_status === 'MAINTENANCE'
  const isForce = Boolean(versionInfo.force_update) || isMaintenance

  return (
    <div className="animate-fade-in absolute inset-0 z-[60] flex items-center justify-center bg-slate-900/55 px-5 backdrop-blur-xs">
      <div className="animate-sheet-up w-full max-w-[340px] rounded-[28px] border border-white bg-white p-6 text-center shadow-2xl">
        <div
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${
            isMaintenance ? 'bg-amber-100 text-amber-600' : 'bg-blue-100 text-blue-700'
          }`}
        >
          {isMaintenance ? (
            <Wrench className="h-7 w-7" />
          ) : (
            <AlertTriangle className="h-7 w-7" />
          )}
        </div>

        <h3 className="mt-4 text-[18px] font-extrabold tracking-tight text-slate-900">
          {isMaintenance ? 'Hệ thống đang bảo trì' : versionInfo.update_title || 'Đã có phiên bản mới'}
        </h3>
        <p className="mt-1.5 text-[12px] leading-relaxed text-slate-500">
          {versionInfo.update_message}
        </p>

        <div className="mt-3 rounded-2xl bg-slate-50 px-3 py-2 font-mono text-[10.5px] font-semibold text-slate-600">
          Phiên bản hiện tại: v{versionInfo.current_version} (Build {versionInfo.current_build_code})
        </div>

        {!isMaintenance && versionInfo.download_url && (
          <a
            href={versionInfo.download_url}
            className="shadow-cta mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-blue-700 py-3 text-[12.5px] font-bold text-white transition hover:bg-blue-800"
          >
            <Download className="h-4 w-4" />
            <span>Tải bản cập nhật ngay</span>
          </a>
        )}

        {!isForce && onDismissOptional && (
          <button
            onClick={onDismissOptional}
            className="mt-2.5 w-full rounded-full py-2 text-[11.5px] font-bold text-slate-500 hover:text-slate-800"
          >
            Để sau
          </button>
        )}
      </div>
    </div>
  )
}
