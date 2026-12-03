import { CircleAlertIcon, CircleCheckIcon, RefreshCwIcon } from 'lucide-react'
import { getIntlLocale } from '@/shared/config/i18n'
import { Alert, Button } from '@/shared/ui/core'

// Màu preset của Tag antd cũ (gold, processing, success, error): nền, viền, chữ.
const TONES = {
  gold: 'border-[#ffe58f] bg-[#fffbe6] text-[#d48806]',
  processing: 'border-[#91caff] bg-[#e6f4ff] text-[#1677ff]',
  success: 'border-[#b7eb8f] bg-[#f6ffed] text-[#389e0d]',
  error: 'border-[#ffccc7] bg-[#fff2f0] text-[#cf1322]',
}

function StateTag({ state, title, className = '', children }) {
  return (
    <span title={title} className={`inline-flex items-center gap-1 rounded border px-[7px] text-xs leading-5 ${TONES[state.color]} ${className}`}>
      {state.icon}
      {children}
    </span>
  )
}

const STATE = {
  unsaved: { color: 'gold', icon: <CircleAlertIcon fill="currentColor" stroke="#fff" />, label: 'Chưa lưu' },
  saving: { color: 'processing', icon: <RefreshCwIcon />, label: 'Đang lưu' },
  saved: { color: 'success', icon: <CircleCheckIcon fill="currentColor" stroke="#fff" />, label: 'Đã lưu' },
  failed: { color: 'error', icon: <CircleAlertIcon fill="currentColor" stroke="#fff" />, label: 'Lưu thất bại' },
  conflict: { color: 'error', icon: <CircleAlertIcon fill="currentColor" stroke="#fff" />, label: 'Có thay đổi ở tab khác' },
}

export default function EditorSaveState({ phase, error, onRetry, onReload, savedAt, compact = false }) {
  const state = STATE[phase] || STATE.saving
  const savedLabel = phase === 'saved' && savedAt
    ? `Đã lưu lúc ${savedAt.toLocaleTimeString(getIntlLocale(), { hour: '2-digit', minute: '2-digit' })}`
    : state.label
  if (compact) return <StateTag title={savedLabel} state={state} className="max-w-40 truncate">{savedLabel}</StateTag>
  return (
    <div className="space-y-3">
      <StateTag state={state}>{savedLabel}</StateTag>
      {phase === 'failed' && <Alert tone="error" title="Không thể lưu bản nháp" description={<div className="space-y-2"><p>{error?.response?.data?.detail || 'Dữ liệu chưa được lưu trên máy chủ.'}</p><div className="flex gap-2"><Button size="xs" onClick={onRetry}>Thử lưu lại</Button><Button size="xs" onClick={onReload}>Khôi phục bản nháp đã lưu</Button></div></div>} />}
      {phase === 'conflict' && <Alert tone="warning" title="Bản nháp vừa được sửa ở tab khác" description={<div className="space-y-2"><p>Đã dừng lưu để tránh ghi đè. Hãy tải bản nháp mới rồi tiếp tục chỉnh sửa.</p><Button size="xs" onClick={onReload}>Tải lại bản nháp</Button>{error?.current_lock_version !== undefined && <p className="text-xs">Phiên bản bản nháp hiện tại: {error.current_lock_version}</p>}</div>} />}
    </div>
  )
}
