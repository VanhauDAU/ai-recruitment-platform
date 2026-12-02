import { useMemo } from 'react'
import { m } from '@/shared/config/i18n'
import { sanitizeHtml } from '@/shared/lib/sanitize-html'
import { normalizeRichTextHtml } from '../../model/job-form-values'

// Khối nhỏ dùng chung của bản xem trước tin (thẻ trong danh sách và trang chi tiết).
export function CompanyMark({ companyName, large = false }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-gradient-to-br from-[var(--brand-primary-soft)] to-[var(--brand-primary-soft)] font-black text-[var(--brand-primary)] ${large ? 'h-16 w-16 text-xl' : 'h-11 w-11 text-sm'}`}>
      {(companyName || 'C').charAt(0).toUpperCase()}
    </span>
  )
}

export function Chip({ children, primary = false }) {
  return (
    <span className={`inline-flex max-w-full items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold ${primary ? 'bg-[var(--brand-primary-soft)] text-[var(--brand-primary-hover)]' : 'bg-slate-100 text-slate-600'}`}>
      {children}
    </span>
  )
}

export function Metric({ icon, label, value, compact = false }) {
  return (
    <div className={`flex min-w-0 items-center rounded-lg bg-slate-50 ${compact ? 'gap-2 p-2' : 'gap-3 p-3'}`}>
      <span className={`flex shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] ${compact ? 'h-7 w-7 text-xs' : 'h-9 w-9'}`}>{icon}</span>
      <div className="min-w-0">
        <p className="text-[9px] text-slate-400">{label}</p>
        <p className={`${compact ? 'text-[10px]' : 'text-xs'} truncate font-bold text-slate-700`} title={value}>{value || m.employer_job_preview_empty()}</p>
      </div>
    </div>
  )
}

export function RichPreviewText({ html, compact = false, placeholder }) {
  const safeHtml = useMemo(() => sanitizeHtml(normalizeRichTextHtml(html)), [html])
  const hasText = safeHtml.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim().length > 0
  if (!hasText) return <p className="text-[10px] italic text-slate-400">{placeholder}</p>
  return (
    <div
      className={`job-preview-rich text-slate-600 [&_a]:text-[var(--brand-primary)] [&_h2]:font-bold [&_h2]:text-slate-800 [&_h3]:font-bold [&_h3]:text-slate-800 [&_li]:ml-4 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-1.5 [&_table]:w-full [&_td]:border [&_td]:p-1 [&_th]:border [&_th]:p-1 [&_ul]:list-disc [&_ul]:pl-5 ${compact ? 'max-h-24 overflow-hidden text-[10px] leading-4' : 'text-sm leading-6'}`}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  )
}

export function SectionTitle({ children, compact = false }) {
  return <h3 className={`border-l-[3px] border-[var(--brand-primary)] pl-2 font-extrabold text-slate-800 ${compact ? 'text-[11px]' : 'text-sm'}`}>{children}</h3>
}
