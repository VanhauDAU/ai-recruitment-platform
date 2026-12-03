import { CircleAlertIcon, FilePenLineIcon, SaveIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { Button, Dialog, Input } from '@/shared/ui/core'

const MAX_TITLE_LENGTH = 120

// Hỏi tên CV ở lần lưu đầu: điền sẵn gợi ý đầu tiên (bôi đen để gõ đè ngay), các gợi ý
// khác bấm một lần là chọn; nhắc mục còn trống ngay trong hộp để chỉ phải xác nhận một lần.
export default function CvTitleDialog({ request, onClose }) {
  const inputRef = useRef(null)
  const [title, setTitle] = useState(request.suggestions[0] || '')
  const [saving, setSaving] = useState(false)
  const submit = async (event) => {
    event?.preventDefault()
    const normalized = title.trim()
    if (!normalized) {
      toast.warning(m.common_cv_title_dialog_required())
      inputRef.current?.focus()
      return
    }
    setSaving(true)
    try {
      if (await request.onSubmit(normalized)) onClose()
    } finally {
      setSaving(false)
    }
  }
  const choose = (suggestion) => {
    setTitle(suggestion)
    inputRef.current?.focus()
  }
  return <Dialog
    open
    onClose={onClose}
    dismissible={!saving}
    centered
    initialFocus={inputRef}
    label={m.common_cv_title_dialog_title()}
    footer={<>
      <Button disabled={saving} onClick={onClose}>{m.ui_back()}</Button>
      <Button variant="primary" icon={<SaveIcon />} loading={saving} onClick={submit}>{m.common_cv_title_dialog_save()}</Button>
    </>}
  >
    <form onSubmit={submit}>
      <div className="flex flex-col items-center text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--brand-primary-soft)] text-2xl text-[var(--brand-primary)]"><FilePenLineIcon aria-hidden /></span>
        <h2 className="mt-3 text-xl font-extrabold text-slate-800">{m.common_cv_title_dialog_title()}</h2>
        <p className="mt-1 text-sm leading-6 text-slate-500">{m.common_cv_title_dialog_subtitle()}</p>
      </div>
      <div className="mt-5">
        <div className="mb-1.5 flex items-center justify-between text-sm">
          <label htmlFor="cv-title-input" className="font-semibold text-slate-700">{m.common_cv_title_dialog_label()}</label>
          <span className="text-xs text-slate-400" aria-hidden>{m.common_cv_title_dialog_counter({ count: title.length, max: MAX_TITLE_LENGTH })}</span>
        </div>
        <Input ref={inputRef} id="cv-title-input" size="lg" placeholder={m.common_cv_title_dialog_placeholder()} maxLength={MAX_TITLE_LENGTH} value={title} onChange={(event) => setTitle(event.target.value)} onFocus={(event) => event.target.select()} />
        {request.suggestions.length > 1 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">{m.common_cv_title_dialog_suggestions()}:</span>
            {request.suggestions.map((suggestion) => (
              <button key={suggestion} type="button" aria-pressed={title.trim() === suggestion} onClick={() => choose(suggestion)} className={`max-w-full cursor-pointer truncate rounded-full border px-3 py-1 text-xs font-semibold transition ${title.trim() === suggestion ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]' : 'border-slate-200 text-slate-600 hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)]'}`}>{suggestion}</button>
            ))}
          </div>
        )}
      </div>
      {request.incompleteSections.length > 0 && (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm">
          <p className="flex items-center gap-2 font-bold text-amber-800"><CircleAlertIcon aria-hidden className="shrink-0" />{m.common_cv_title_dialog_incomplete_title({ count: request.incompleteSections.length })}</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {request.incompleteSections.map((section) => <li key={section} className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">{section}</li>)}
          </ul>
          <p className="mt-2 text-xs leading-5 text-amber-700">{m.common_cv_title_dialog_incomplete_note()}</p>
        </div>
      )}
    </form>
  </Dialog>
}
