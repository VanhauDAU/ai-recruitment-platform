import { LightbulbIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { Button, Dialog, Input } from '@/shared/ui/core'

// Hỏi tên CV ở lần lưu đầu: điền sẵn tên gợi ý và bôi đen để gõ đè ngay.
export default function CvTitleDialog({ request, onClose }) {
  const inputRef = useRef(null)
  const [title, setTitle] = useState(request.defaultTitle)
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
  return <Dialog
    open
    onClose={onClose}
    dismissible={!saving}
    size="sm"
    centered
    initialFocus={inputRef}
    title={m.common_cv_title_dialog_title()}
    footer={<>
      <Button disabled={saving} onClick={onClose}>{m.ui_back()}</Button>
      <Button variant="primary" loading={saving} onClick={submit}>{m.common_cv_title_dialog_continue()}</Button>
    </>}
  >
    <form onSubmit={submit} className="space-y-4">
      <p className="flex items-start gap-2.5 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-slate-700">
        <LightbulbIcon aria-hidden className="mt-0.5 shrink-0 text-emerald-600" />
        {m.common_cv_title_dialog_hint()}
      </p>
      <Input ref={inputRef} aria-label={m.common_cv_title_dialog_label()} placeholder={m.common_cv_title_dialog_placeholder()} maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} onFocus={(event) => event.target.select()} />
      {request.incompleteSections.length > 0 && <p className="text-sm text-amber-700">{m.common_cv_title_dialog_incomplete({ sections: request.incompleteSections.join(', ') })}</p>}
    </form>
  </Dialog>
}
