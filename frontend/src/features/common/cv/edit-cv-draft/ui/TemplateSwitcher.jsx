import { useQuery } from '@tanstack/react-query'
import { ArrowLeftRightIcon } from 'lucide-react'
import { useState } from 'react'
import { cvTemplateKeys, getCvTemplate, getCvTemplates } from '@/entities/cv/cv-template'
import ConfirmActionModal from '@/shared/ui/confirm-action/ConfirmActionModal'
import { Button, LoadingState, Select, SkeletonBlock } from '@/shared/ui/core'

export default function TemplateSwitcher({ currentTemplatePublicId, locale, disabled, onSwitch, currentSections }) {
  const templatesQuery = useQuery({ queryKey: cvTemplateKeys.forLocale(locale), queryFn: () => getCvTemplates({ locale }) })
  const templates = templatesQuery.data?.results || []
  const [selected, setSelected] = useState(currentTemplatePublicId)
  const [busy, setBusy] = useState(false)
  const loading = busy || templatesQuery.isLoading
  const [confirmation, setConfirmation] = useState(null)
  // Mẫu hiện tại đổi (vừa áp dụng xong) → lựa chọn về đúng mẫu đó ngay trong lần render này.
  const [syncedTemplateId, setSyncedTemplateId] = useState(currentTemplatePublicId)
  if (syncedTemplateId !== currentTemplatePublicId) {
    setSyncedTemplateId(currentTemplatePublicId)
    setSelected(currentTemplatePublicId)
  }

  const options = templates.map((template) => ({ value: template.public_id, label: template.display_name }))
  const applyTemplate = async () => {
    if (!selected || selected === currentTemplatePublicId) return
    if (currentSections) {
      const template = templates.find((item) => item.public_id === selected)
      if (!template?.slug) return
      setBusy(true)
      try {
        const detail = await getCvTemplate(template.slug, locale)
        const supported = new Set(detail.sections.map((section) => section.section_key))
        setConfirmation({
          template,
          hidden: currentSections.filter((section) => !supported.has(section.section_key)),
        })
      } finally {
        setBusy(false)
      }
      return
    }
    setBusy(true)
    await onSwitch(selected)
    setBusy(false)
  }

  const confirmTemplateSwitch = async () => {
    if (!confirmation) return
    setBusy(true)
    try {
      const result = await onSwitch(confirmation.template.public_id)
      if (result) setConfirmation(null)
      return result
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="template-switch-title" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 id="template-switch-title" className="text-lg font-bold text-slate-900">Đổi mẫu</h2>
      <p className="mt-1 text-sm text-slate-500">Giữ nguyên nội dung CV; chỉ áp dụng layout, style và renderer của published template.</p>
      {currentSections && <div className="mt-4 grid grid-cols-2 gap-3">{loading && templates.length === 0 ? <LoadingState delay={600} fallback={<SkeletonBlock />} /> : templates.map((template) => <button key={template.public_id} type="button" aria-pressed={selected === template.public_id} onClick={() => setSelected(template.public_id)} className={`overflow-hidden rounded-xl border-2 bg-white text-left ${selected === template.public_id ? 'border-emerald-500' : 'border-slate-200'}`}><div className="aspect-[3/4] bg-slate-100">{template.thumbnail_url && <img src={template.thumbnail_url} alt="" className="h-full w-full object-cover" />}</div><p className="p-2 text-sm font-bold">{template.display_name}</p></button>)}</div>}
      <div className="mt-4 flex flex-wrap gap-2"><Select aria-label="Mẫu CV" value={selected} options={options} loading={loading} onChange={setSelected} className="min-w-56 flex-1" /><Button aria-label="Áp dụng mẫu CV" icon={<ArrowLeftRightIcon />} loading={loading} disabled={disabled || !selected || selected === currentTemplatePublicId} onClick={applyTemplate}>Áp dụng mẫu</Button></div>
      <ConfirmActionModal open={Boolean(confirmation)} title="Đổi mẫu CV" confirmText="Đổi mẫu" cancelText="Quay lại" confirmLoading={loading} onCancel={() => setConfirmation(null)} onConfirm={confirmTemplateSwitch}><p>Bạn có chắc muốn đổi sang <strong>{confirmation?.template.display_name || 'mẫu CV này'}</strong> không?</p><p className="mt-1">Nội dung CV được giữ nguyên; bố cục cuối cùng sẽ được cập nhật theo mẫu mới.</p>{confirmation?.hidden.length > 0 ? <div className="mx-auto mt-3 max-w-sm text-left"><p className="font-semibold text-amber-700">Các mục sau được bảo toàn nhưng tạm ẩn:</p><ul className="mt-1 list-disc pl-5">{confirmation.hidden.map((section) => <li key={section.instance_id}>{section.title}</li>)}</ul></div> : <p className="mt-3 text-emerald-700">Mẫu mới hỗ trợ tất cả mục đang dùng.</p>}</ConfirmActionModal>
    </section>
  )
}
