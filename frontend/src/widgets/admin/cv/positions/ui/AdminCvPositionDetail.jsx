import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { EyeIcon, SettingsIcon } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { adminCvKeys, adminCvPositions, getAdminCvPosition } from '@/entities/cv/cv-template'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { cx } from '@/shared/lib/cx'
import { toast } from '@/shared/lib/toast'
import { Field, QueryState, Segmented, SkeletonText, Switch, Tabs } from '@/shared/ui/core'
import { PageHeader, Panel } from '@/shared/ui/layout'
import CandidatePreviewPanel from './CandidatePreviewPanel'
import PositionFieldsEditor from './PositionFieldsEditor'
import SampleContentGrid from './SampleContentGrid'
import SectionPresetEditor from './SectionPresetEditor'

// Ba phần của CV dựng sẵn cho một vị trí; mỗi phần một dòng giải thích.
const PARTS = {
  sections: { label: m.admin_cv_part_sections, hint: m.admin_cv_part_sections_hint },
  fields: { label: m.admin_cv_part_fields, hint: m.admin_cv_part_fields_hint },
  samples: { label: m.admin_cv_part_samples, hint: m.admin_cv_part_samples_hint },
}

function PositionSetup({ profile }) {
  const publicId = profile.public_id
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const [pane, setPane] = useState('settings')
  // Mọi thay đổi đã lưu làm mới bản xem thử.
  const refreshPreview = () => queryClient.invalidateQueries({ queryKey: adminCvKeys.positionPreviews })
  const save = useMutation({
    mutationFn: (payload) => adminCvPositions.update(publicId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(adminCvKeys.position(publicId), updated)
      queryClient.invalidateQueries({ queryKey: adminCvKeys.positions })
      refreshPreview()
      toast.success(m.admin_cv_saved())
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.admin_cv_save_failed())),
  })
  const tab = params.get('tab') in PARTS ? params.get('tab') : 'sections'
  const content = {
    sections: <SectionPresetEditor key={profile.updated_at} profile={profile} saving={save.isPending} onSave={save.mutate} />,
    fields: <PositionFieldsEditor positionPublicId={profile.position_public_id} onChanged={refreshPreview} />,
    samples: <SampleContentGrid profile={profile} onChanged={refreshPreview} />,
  }

  return (
    <>
      <PageHeader
        back={adminPath('/cv/vi-tri')}
        backLabel={m.admin_cv_tab_positions()}
        title={profile.position_name}
        description={profile.industry_name}
        actions={(
          <Field label={m.admin_cv_col_active()} inline>
            <Switch size="sm" checked={profile.is_active} loading={save.isPending} onChange={(isActive) => save.mutate({ is_active: isActive })} />
          </Field>
        )}
      />
      <Segmented
        block
        className="xl:hidden"
        value={pane}
        onChange={setPane}
        options={[
          { value: 'settings', label: m.admin_cv_pane_settings(), icon: <SettingsIcon aria-hidden /> },
          { value: 'preview', label: m.admin_cv_received(), icon: <EyeIcon aria-hidden /> },
        ]}
      />
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] 2xl:grid-cols-[minmax(0,1fr)_minmax(0,32rem)]">
        <Panel className={cx(pane === 'preview' && 'hidden xl:block')}>
          <Tabs
            ariaLabel={m.admin_cv_parts()}
            value={tab}
            onChange={(next) => setParams({ tab: next }, { replace: true })}
            items={Object.entries(PARTS).map(([key, part]) => ({
              value: key,
              label: part.label(),
              content: (
                <div className="grid gap-3">
                  <p className="text-sm text-fg-muted">{part.hint()}</p>
                  {content[key]}
                </div>
              ),
            }))}
            panelClassName="pt-4"
          />
        </Panel>
        <div className={cx('min-w-0 xl:sticky xl:top-4', pane === 'settings' && 'hidden xl:block')}>
          <CandidatePreviewPanel positionPublicId={profile.position_public_id} positionName={profile.position_name} />
        </div>
      </div>
    </>
  )
}

/** Thiết lập CV dựng sẵn của một vị trí: các mục, câu hỏi riêng, nội dung gợi ý, kèm bản ứng viên nhận. */
export default function AdminCvPositionDetail({ publicId }) {
  const query = useQuery({ queryKey: adminCvKeys.position(publicId), queryFn: () => getAdminCvPosition(publicId) })
  return (
    <QueryState query={query} skeleton={<SkeletonText lines={8} />} errorTitle={m.admin_cv_position_error()}>
      {(profile) => <PositionSetup profile={profile} />}
    </QueryState>
  )
}
