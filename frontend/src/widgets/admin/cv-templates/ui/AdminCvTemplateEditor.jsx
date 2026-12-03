import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckIcon, HistoryIcon, LoaderCircleIcon, RocketIcon } from 'lucide-react'
import { useState } from 'react'
import { RENDERER_CONTRACTS } from '@/entities/cv/cv'
import {
  adminCvTemplates,
  configureAdminTemplateVersion,
  createAdminTemplateVersion,
  getAdminCvTemplate,
  getAdminTemplateChecklist,
  publishAdminTemplateVersion,
  setAdminTemplateColors,
} from '@/entities/cv/cv-template'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { cx } from '@/shared/lib/cx'
import { formatDateTime } from '@/shared/lib/date-time'
import { message } from '@/shared/lib/toast'
import { Alert, Badge, Button, CountBadge, QueryState, Segmented, Sheet, SkeletonText } from '@/shared/ui/core'
import { PageHeader, Panel } from '@/shared/ui/layout'
import { TEMPLATE_STATUSES, VERSION_STATUSES, draftVersion, failingChecks, publishedVersion, replaceVersion } from '../model/templates'
import InfoCard from './editor/InfoCard'
import PublishModal from './editor/PublishModal'
import SectionsCard from './editor/SectionsCard'
import StyleCard from './editor/StyleCard'
import TemplatePreview from './editor/TemplatePreview'
import LayoutPicker from './LayoutPicker'

function SaveState({ publicId }) {
  const saving = useIsMutating({ mutationKey: ['admin-cv-template-save', publicId] })
  return (
    <span className="hidden items-center gap-1 text-xs text-fg-muted sm:flex" aria-live="polite">
      {saving
        ? <><LoaderCircleIcon aria-hidden className="size-3.5 animate-spin" />{m.admin_cv_saving()}</>
        : <><CheckIcon aria-hidden className="size-3.5 text-success" />{m.admin_cv_autosaved()}</>}
    </span>
  )
}

function VersionHistory({ versions }) {
  return (
    <ul className="divide-y divide-line">
      {versions.map((version) => {
        const status = VERSION_STATUSES[version.version_status]
        return (
          <li key={version.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm">
            <span className="font-semibold">v{version.version_number}</span>
            <Badge tone={status?.tone}>{status?.label() ?? version.version_status}</Badge>
            <span className="text-fg-muted">{RENDERER_CONTRACTS[version.renderer_key]?.label || version.renderer_key}</span>
            <span className="ml-auto text-xs text-fg-muted">
              {version.published_at ? [formatDateTime(version.published_at), version.published_by_name].filter(Boolean).join(' · ') : '—'}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function EditorHeader({ template, draft, pending, onHistory, onPublish }) {
  const status = TEMPLATE_STATUSES[template.lifecycle_status]
  return (
    <PageHeader
      back={adminPath('/cv/mau-cv')}
      backLabel={m.admin_nav_cv_templates()}
      title={template.name}
      badge={(
        <>
          {status && <Badge tone={status.tone}>{status.label()}</Badge>}
          {draft && template.current_published_version_id && <Badge tone="warning">{m.admin_cv_unpublished_changes()}</Badge>}
        </>
      )}
      actions={(
        <>
          <SaveState publicId={template.public_id} />
          <Button icon={<HistoryIcon aria-hidden />} onClick={onHistory} aria-label={m.admin_cv_history()}>
            <span className="hidden md:inline">{m.admin_cv_history_short()}</span>
          </Button>
          {draft && (
            <Button variant="primary" icon={<RocketIcon aria-hidden />} onClick={onPublish}>
              {m.admin_cv_publish()}
              <CountBadge count={pending} aria-label={m.admin_cv_pending_checks({ count: pending })} />
            </Button>
          )}
        </>
      )}
    />
  )
}

function Editor({ template }) {
  const publicId = template.public_id
  const queryClient = useQueryClient()
  const [pane, setPane] = useState('settings')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [publishOpen, setPublishOpen] = useState(false)
  const queryKey = ['admin-cv-template', publicId]
  const draft = draftVersion(template)
  const working = draft || publishedVersion(template)
  const checklist = useQuery({
    queryKey: ['admin-cv-checklist', publicId, draft?.id],
    queryFn: () => getAdminTemplateChecklist(publicId, draft.id),
    enabled: Boolean(draft),
  })

  const save = useMutation({
    mutationKey: ['admin-cv-template-save', publicId],
    scope: { id: `admin-cv-template-${publicId}` },
    mutationFn: async ({ kind, payload }) => {
      if (kind === 'info') return { template: await adminCvTemplates.update(publicId, payload) }
      if (kind === 'colors') return { template: await setAdminTemplateColors(publicId, payload.colorIds, payload.defaultId) }
      const current = draftVersion(queryClient.getQueryData(queryKey))
        || await createAdminTemplateVersion(publicId, payload.renderer_key ? { renderer_key: payload.renderer_key } : {})
      return { version: await configureAdminTemplateVersion(publicId, current.id, payload) }
    },
    onSuccess: ({ template: next, version }) => {
      queryClient.setQueryData(queryKey, (current) => next || replaceVersion(current, version))
      queryClient.invalidateQueries({ queryKey: ['admin-cv-templates'] })
      queryClient.invalidateQueries({ queryKey: ['admin-cv-checklist', publicId] })
    },
    onError: (error) => {
      message.error(getApiErrorMessage(error, m.admin_cv_save_failed()))
      queryClient.invalidateQueries({ queryKey })
    },
  })
  const publish = useMutation({
    mutationFn: () => publishAdminTemplateVersion(publicId, draft.id),
    onSuccess: () => {
      setPublishOpen(false)
      queryClient.invalidateQueries({ queryKey })
      queryClient.invalidateQueries({ queryKey: ['admin-cv-templates'] })
      message.success(m.admin_cv_published())
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.admin_cv_publish_failed())),
  })
  const config = (payload) => save.mutate({ kind: 'config', payload })
  const pendingLayout = save.isPending ? save.variables?.payload?.renderer_key : undefined

  return (
    <>
      <EditorHeader
        template={template}
        draft={draft}
        pending={failingChecks(checklist.data).length}
        onHistory={() => setHistoryOpen(true)}
        onPublish={() => setPublishOpen(true)}
      />
      {!draft && working && <Alert tone="info" title={m.admin_cv_editing_live()} />}
      {working && (
        <Segmented
          block
          className="lg:hidden"
          value={pane}
          onChange={setPane}
          options={[{ value: 'settings', label: m.admin_cv_pane_settings() }, { value: 'preview', label: m.admin_cv_pane_preview() }]}
        />
      )}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,27rem)_minmax(0,1fr)]">
        <div className={cx('min-w-0 gap-4', pane === 'preview' ? 'hidden lg:grid' : 'grid')}>
          <InfoCard template={template} onSave={(payload) => save.mutate({ kind: 'info', payload })} />
          <Panel title={m.admin_cv_layout()} description={m.admin_cv_layout_hint()}>
            <LayoutPicker
              value={pendingLayout || working?.renderer_key}
              onChange={(rendererKey) => rendererKey !== working?.renderer_key && config({ renderer_key: rendererKey })}
            />
          </Panel>
          {working && (
            <>
              <StyleCard key={working.id} template={template} version={working} onSaveColors={(payload) => save.mutate({ kind: 'colors', payload })} onSaveStyle={(style) => config({ style })} />
              <SectionsCard key={`${working.id}-${working.renderer_key}`} version={working} onSave={config} />
            </>
          )}
        </div>
        <div className={cx('min-w-0 lg:sticky lg:top-4', pane === 'settings' && 'hidden lg:block')}>
          {working
            ? <TemplatePreview template={template} version={working} />
            : <p className="rounded-xl border border-dashed border-line-strong bg-surface p-8 text-center text-sm text-fg-muted">{m.admin_cv_preview_empty()}</p>}
        </div>
      </div>
      <PublishModal
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        template={template}
        draft={draft}
        checklist={checklist.data}
        publishing={publish.isPending}
        onPublish={() => publish.mutate()}
      />
      <Sheet open={historyOpen} onClose={() => setHistoryOpen(false)} title={m.admin_cv_history_title({ count: template.versions.length })}>
        <VersionHistory versions={template.versions} />
      </Sheet>
    </>
  )
}

// Trang chỉnh sửa một mẫu: thiết lập bên trái, xem trước bên phải, mọi thay đổi tự
// lưu. Mẫu đang hiển thị được sửa trên bản nháp (tạo tự động ở thay đổi đầu tiên);
// ứng viên chỉ thấy thay đổi sau khi xuất bản.
export default function AdminCvTemplateEditor({ publicId }) {
  const query = useQuery({ queryKey: ['admin-cv-template', publicId], queryFn: () => getAdminCvTemplate(publicId) })
  return (
    <QueryState query={query} skeleton={<SkeletonText lines={10} />} errorTitle={m.admin_cv_template_error()}>
      {(template) => <Editor template={template} />}
    </QueryState>
  )
}
