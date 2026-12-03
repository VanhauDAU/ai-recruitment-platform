import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BotIcon, CheckIcon, PencilIcon, RotateCwIcon, XIcon } from 'lucide-react'
import { useState } from 'react'
import { FittedCvPreview } from '@/entities/cv/cv'
import { adminCvKeys, adminCvSamples, archiveAdminCvSample, generateAdminCvSamples, publishAdminCvSample } from '@/entities/cv/cv-template'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { toast } from '@/shared/lib/toast'
import { Badge, Button, EmptyState, QueryState } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { bandLabel, localeLabel, sampleDocument } from '../model/catalog'
import SampleEditorDrawer from './SampleEditorDrawer'

const NOTICES = {
  approve: m.admin_cv_review_approved,
  reject: m.admin_cv_review_rejected,
  save: m.admin_cv_review_saved,
  regenerate: m.admin_cv_review_regenerating,
}

function SampleList({ samples, selectedId, onSelect }) {
  return (
    <ul className="divide-y divide-line">
      {samples.map((sample) => (
        <li key={sample.public_id}>
          <button
            type="button"
            aria-pressed={sample.public_id === selectedId}
            onClick={() => onSelect(sample.public_id)}
            className={cx('grid w-full gap-1 px-4 py-3 text-left text-sm hover:bg-subtle', sample.public_id === selectedId && 'bg-brand-soft')}
          >
            <span className="font-medium">{sample.position_name}</span>
            <span className="flex flex-wrap gap-1">
              <Badge>{localeLabel(sample.locale)}</Badge>
              <Badge>{m.admin_cv_review_band({ band: bandLabel(sample.experience_band).toLowerCase() })}</Badge>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

// Bản AI chờ duyệt: đọc bản xem trước rồi Duyệt (đến tay ứng viên) / Sửa / Viết lại / Bỏ.
export default function ReviewQueue() {
  const queryClient = useQueryClient()
  const [selectedId, setSelectedId] = useState(null)
  const [editing, setEditing] = useState(null)
  const query = useQuery({ queryKey: adminCvKeys.samplesInReview(), queryFn: () => adminCvSamples.list({ status: 'in_review' }) })
  const act = useMutation({
    mutationFn: async ({ action, sample }) => {
      if (action === 'approve') return publishAdminCvSample(sample.public_id)
      if (action === 'reject') return archiveAdminCvSample(sample.public_id)
      if (action === 'save') return adminCvSamples.update(sample.public_id, { title: sample.title, content_json: sample.content_json })
      await generateAdminCvSamples({ position_public_ids: [sample.position_public_id], locales: [sample.locale], experience_bands: [sample.experience_band] })
      return archiveAdminCvSample(sample.public_id)
    },
    onSuccess: (_, { action }) => {
      queryClient.invalidateQueries({ queryKey: adminCvKeys.samples })
      queryClient.invalidateQueries({ queryKey: adminCvKeys.coverage })
      setEditing(null)
      toast.success(NOTICES[action]())
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.admin_cv_action_failed())),
  })
  const busy = (action) => act.isPending && act.variables?.action === action

  return (
    <QueryState query={query} empty={<EmptyState icon={<BotIcon />} title={m.admin_cv_review_empty()} />}>
      {(samples) => {
        const selected = samples.find((sample) => sample.public_id === selectedId) || samples[0]
        return (
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
            <Panel flush title={m.admin_cv_review_list({ count: samples.length })} description={m.admin_cv_review_hint()}>
              <SampleList samples={samples} selectedId={selected.public_id} onSelect={setSelectedId} />
            </Panel>
            <Panel
              flush
              title={selected.title}
              actions={(
                <>
                  <Button size="sm" variant="primary" icon={<CheckIcon aria-hidden />} loading={busy('approve')} disabled={act.isPending} onClick={() => act.mutate({ action: 'approve', sample: selected })}>
                    {m.admin_cv_review_approve()}
                  </Button>
                  <Button size="sm" icon={<PencilIcon aria-hidden />} onClick={() => setEditing(selected)}>{m.admin_cv_edit()}</Button>
                  <Button size="sm" icon={<RotateCwIcon aria-hidden />} loading={busy('regenerate')} disabled={act.isPending} onClick={() => act.mutate({ action: 'regenerate', sample: selected })}>
                    {m.admin_cv_review_regenerate()}
                  </Button>
                  <Button size="sm" danger icon={<XIcon aria-hidden />} loading={busy('reject')} disabled={act.isPending} onClick={() => act.mutate({ action: 'reject', sample: selected })}>
                    {m.admin_cv_review_reject()}
                  </Button>
                </>
              )}
            >
              <div className="max-h-[75vh] overflow-y-auto bg-subtle p-3 [scrollbar-gutter:stable]">
                <FittedCvPreview document={sampleDocument(selected.content_json)} rendererKey="single_column_v1" />
              </div>
            </Panel>
            {editing && (
              <SampleEditorDrawer key={editing.public_id} sample={editing} saving={act.isPending} onClose={() => setEditing(null)} onSave={(sample) => act.mutate({ action: 'save', sample })} />
            )}
          </div>
        )
      }}
    </QueryState>
  )
}
