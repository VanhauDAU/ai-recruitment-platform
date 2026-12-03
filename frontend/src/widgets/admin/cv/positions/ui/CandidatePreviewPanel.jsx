import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { LoaderCircleIcon } from 'lucide-react'
import { useState } from 'react'
import { FittedCvPreview } from '@/entities/cv/cv'
import { adminCvKeys, DEFAULT_CV_EXPERIENCE_BAND, adminCvTemplates, previewAdminTemplate } from '@/entities/cv/cv-template'
import { m } from '@/shared/config/i18n'
import { Alert, Segmented, Select } from '@/shared/ui/core'
import { BANDS, LOCALES } from '../model/catalog'

const BAND_OPTIONS = BANDS.map((item) => ({ value: item.value, label: item.label, description: item.who }))
const LOCALE_OPTIONS = LOCALES.map(({ value }) => ({ value, label: value === 'vi-VN' ? 'VI' : 'EN' }))

// CV ứng viên thực sự nhận khi chọn vị trí này, theo mức kinh nghiệm, ngôn ngữ và
// mẫu. Chỉ hiện nội dung đã lưu và đã xuất bản.
export default function CandidatePreviewPanel({ positionPublicId, positionName }) {
  const [band, setBand] = useState(DEFAULT_CV_EXPERIENCE_BAND)
  const [locale, setLocale] = useState('vi-VN')
  const [templateId, setTemplateId] = useState()
  const templates = useQuery({ queryKey: adminCvKeys.templates, queryFn: () => adminCvTemplates.list() })
  const published = (templates.data || []).filter((template) => template.current_published_version_id)
  const template = published.find((item) => item.public_id === templateId) || published[0]
  const preview = useQuery({
    queryKey: adminCvKeys.positionPreview(positionPublicId, band, locale, template?.public_id),
    queryFn: () => previewAdminTemplate(template.public_id, { position_public_id: positionPublicId, experience_band: band, locale }),
    enabled: Boolean(template),
    placeholderData: keepPreviousData,
  })
  return (
    <aside aria-label={m.admin_cv_received()} className="overflow-hidden rounded-xl border border-line bg-surface">
      <header className="grid gap-2 border-b border-line p-3">
        <p className="flex items-center justify-between gap-2 text-sm font-semibold">
          <span className="min-w-0 truncate">{m.admin_cv_received_named({ name: positionName })}</span>
          {preview.isFetching && (
            <span className="flex shrink-0 items-center gap-1 text-xs font-normal text-fg-muted">
              <LoaderCircleIcon aria-hidden className="size-3.5 animate-spin" />
              {m.admin_cv_preview_updating()}
            </span>
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          <Select size="sm" aria-label={m.admin_cv_received_band()} value={band} onChange={setBand} options={BAND_OPTIONS} className="flex-[1_1_7rem]" />
          <Select
            size="sm"
            aria-label={m.admin_cv_received_template()}
            value={template?.public_id}
            onChange={setTemplateId}
            options={published.map((item) => ({ value: item.public_id, label: m.admin_cv_template_named({ name: item.name }) }))}
            className="flex-[1_1_9rem]"
          />
          <Segmented size="sm" aria-label={m.admin_cv_received_locale()} value={locale} onChange={setLocale} options={LOCALE_OPTIONS} />
        </div>
      </header>
      <div className="grid gap-3 bg-subtle p-3 xl:max-h-[calc(var(--workspace-viewport,100dvh)-9rem)] xl:overflow-y-auto xl:[scrollbar-gutter:stable]">
        {!templates.isLoading && !template && <Alert tone="info" title={m.admin_cv_received_no_template()} />}
        {preview.isError && <Alert tone="warning" title={m.admin_cv_received_failed()} />}
        {preview.data?.document
          ? <FittedCvPreview document={preview.data.document} rendererKey={preview.data.renderer_key} updating={preview.isFetching} />
          : template && !preview.isError && <div className="mx-auto aspect-[210/297] w-full animate-pulse rounded bg-surface" />}
      </div>
    </aside>
  )
}
