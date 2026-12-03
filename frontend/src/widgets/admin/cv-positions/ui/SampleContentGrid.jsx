import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BotIcon, CircleCheckIcon, PencilIcon, Undo2Icon } from 'lucide-react'
import { useState } from 'react'
import { adminCvSamples, archiveAdminCvSample, generateAdminCvSamples, getCvPositionPreview, publishAdminCvSample } from '@/entities/cv/cv-template'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { message } from '@/shared/lib/toast'
import { Badge, Button, IconButton, SkeletonText } from '@/shared/ui/core'
import ConfirmAction from '@/shared/ui/confirm-action/ConfirmAction'
import { BANDS, LOCALES } from '../model/catalog'
import SampleEditorDrawer from './SampleEditorDrawer'

const WAITING = {
  in_review: { tone: 'progress', label: m.admin_cv_sample_in_review },
  draft: { tone: 'warning', label: m.admin_cv_sample_draft },
}
const NOTICES = {
  publish: m.admin_cv_sample_published,
  archive: m.admin_cv_sample_archived,
  save: m.admin_cv_saved,
  generate: m.admin_cv_sample_generating,
}
const AI_POLL_MS = 60_000

// Bản nháp mới khởi đầu từ nội dung ứng viên đang nhận cho ô này (riêng hoặc chung),
// không mang danh tính.
async function starterContent(positionPublicId, locale, band) {
  const preview = await getCvPositionPreview(positionPublicId, locale, undefined, { experienceBand: band })
  const content = structuredClone(preview.content_json)
  content.personal_info = { full_name: '', headline: content.personal_info?.headline || '', email: '', phone: '', address: '', avatar_asset_id: null, links: [] }
  return content
}

// Một ô = nội dung ứng viên nhận với (mức kinh nghiệm, ngôn ngữ) đó: bản riêng
// đang dùng, hoặc bản chung; kèm bản nháp/bản AI đang chờ.
function Cell({ locale, samples, busy, onAction }) {
  const live = samples.find((sample) => sample.status === 'published')
  const waiting = samples.filter((sample) => sample.status !== 'published')
  return (
    <div className={cx('flex min-w-0 flex-col gap-2 rounded-lg border p-2.5', live ? 'border-success/40 bg-success-soft/40' : 'border-line bg-surface')}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-fg-muted">{locale.label}</span>
        {live
          ? <Badge tone="success" icon={<CircleCheckIcon aria-hidden />}>{m.admin_cv_sample_own()}</Badge>
          : <Badge>{m.admin_cv_sample_generic()}</Badge>}
      </div>
      {waiting.map((sample) => (
        <div key={sample.public_id} className="flex flex-wrap items-center gap-x-1 rounded-md bg-surface px-2 py-1 ring-1 ring-line">
          <Badge tone={WAITING[sample.status]?.tone} className="mr-auto">{WAITING[sample.status]?.label() ?? sample.status}</Badge>
          <Button size="sm" variant="link" onClick={() => onAction('open', sample)}>{m.admin_cv_sample_view()}</Button>
          <Button size="sm" variant="link" onClick={() => onAction('publish', sample)}>{m.admin_cv_sample_use()}</Button>
          <Button size="sm" variant="link" danger onClick={() => onAction('archive', sample)}>{m.admin_cv_sample_drop()}</Button>
        </div>
      ))}
      <div className="mt-auto flex flex-wrap items-center gap-1">
        {live && <Button size="sm" icon={<PencilIcon aria-hidden />} onClick={() => onAction('open', live)}>{m.admin_cv_sample_view_edit()}</Button>}
        {live && (
          <ConfirmAction
            title={m.admin_cv_sample_revert_title()}
            description={m.admin_cv_sample_revert_hint()}
            confirmText={m.admin_cv_sample_revert()}
            cancelText={m.common_action_cancel()}
            onConfirm={() => onAction('archive', live)}
          >
            <IconButton size="sm" label={m.admin_cv_sample_revert()}><Undo2Icon aria-hidden /></IconButton>
          </ConfirmAction>
        )}
        {!live && !waiting.length && (
          <>
            <Button size="sm" icon={<PencilIcon aria-hidden />} loading={busy} onClick={() => onAction('create')}>{m.admin_cv_sample_write()}</Button>
            <Button size="sm" icon={<BotIcon aria-hidden />} loading={busy} onClick={() => onAction('generate')}>{m.admin_cv_sample_ask_ai()}</Button>
          </>
        )}
      </div>
    </div>
  )
}

// Lưới mức kinh nghiệm × ngôn ngữ của một vị trí.
export default function SampleContentGrid({ profile, onChanged }) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(null)
  const [pollUntil, setPollUntil] = useState(0)
  const queryKey = ['admin-cv-samples', 'position', profile.position_public_id]
  // Sau khi nhờ AI viết, tự tải lại một lúc để bản chờ duyệt hiện ra.
  const { data = [], isPending } = useQuery({
    queryKey,
    queryFn: () => adminCvSamples.list({ position: profile.position_public_id }),
    refetchInterval: () => (Date.now() < pollUntil ? 4000 : false),
  })
  const act = useMutation({
    mutationFn: async ({ action, sample, locale, band }) => {
      if (action === 'publish') return publishAdminCvSample(sample.public_id)
      if (action === 'archive') return archiveAdminCvSample(sample.public_id)
      if (action === 'save') return adminCvSamples.update(sample.public_id, { title: sample.title, content_json: sample.content_json })
      if (action === 'generate') return generateAdminCvSamples({ position_public_ids: [profile.position_public_id], locales: [locale], experience_bands: [band] })
      return adminCvSamples.create({
        position_public_id: profile.position_public_id,
        locale,
        experience_band: band,
        title: `${profile.position_name} · ${BANDS.find((item) => item.value === band).label}`,
        content_json: await starterContent(profile.position_public_id, locale, band),
        schema_version: 1,
      })
    },
    onSuccess: (result, { action }) => {
      queryClient.invalidateQueries({ queryKey: ['admin-cv-samples'] })
      queryClient.invalidateQueries({ queryKey: ['admin-cv-coverage'] })
      onChanged?.()
      setEditing(action === 'create' ? result : null)
      if (action === 'generate') setPollUntil(Date.now() + AI_POLL_MS)
      if (NOTICES[action]) message.success(NOTICES[action]())
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.admin_cv_action_failed())),
  })
  if (isPending) return <SkeletonText lines={6} />
  const visible = data.filter((sample) => sample.status !== 'archived')

  return (
    <div className="grid gap-3">
      <p className="text-xs text-fg-muted">{m.admin_cv_samples_hint()}</p>
      {BANDS.map((band) => (
        <div key={band.value} className="grid grid-cols-1 gap-2 sm:grid-cols-[8.5rem_minmax(0,1fr)_minmax(0,1fr)]">
          <div className="sm:pt-2">
            <p className="text-sm font-semibold">{band.label}</p>
            <p className="text-xs text-fg-muted">{band.who}</p>
          </div>
          {LOCALES.map((locale) => (
            <Cell
              key={locale.value}
              locale={locale}
              samples={visible.filter((sample) => sample.locale === locale.value && sample.experience_band === band.value)}
              busy={act.isPending && act.variables?.locale === locale.value && act.variables?.band === band.value}
              onAction={(action, sample) => (action === 'open' ? setEditing(sample) : act.mutate({ action, sample, locale: locale.value, band: band.value }))}
            />
          ))}
        </div>
      ))}
      {editing && (
        <SampleEditorDrawer key={editing.public_id} sample={editing} saving={act.isPending} onClose={() => setEditing(null)} onSave={(sample) => act.mutate({ action: 'save', sample })} />
      )}
    </div>
  )
}
