import { m } from '@/shared/config/i18n'
import { Alert, Button } from '@/shared/ui/core'
import { Panel, StickyActions } from '@/shared/ui/layout'
import AccentPalettePicker from './AccentPalettePicker'
import PinnedJobsPicker from './PinnedJobsPicker'
import SectionOrderList from './SectionOrderList'

/**
 * Tab "Bố cục" của workspace trang công ty. `controller` là kết quả của
 * `useCompanyLayoutDraft(page)` do nơi dùng giữ để chia sẻ bản nháp với bản xem
 * trước. Không có quyền sửa thì mọi điều khiển bị khoá và không có thanh lưu
 * (lý do bị chặn hiện ở đầu trang).
 */
export default function CompanyLayoutControls({ page, controller }) {
  const { registry, content, permissions } = page
  const { draft, dirty, saving, notice } = controller
  const canEdit = Boolean(permissions.can_edit_layout)
  const disabled = !canEdit || saving
  const contentKeys = new Set(
    [...(content.sections || []), ...(content.sidebar || [])].map((section) => section.key),
  )

  return (
    <div className="grid gap-4">
      {notice && (
        <Alert tone={notice.type === 'error' ? 'danger' : 'warning'} title={notice.text} onClose={controller.dismissNotice} />
      )}
      {!canEdit && <p className="m-0 text-sm text-fg-muted">{m.employer_company_layout_read_only()}</p>}

      <Panel title={m.employer_company_layout_sections()} description={m.employer_company_layout_sections_hint()}>
        <SectionOrderList
          sections={registry.sections}
          order={draft.section_order}
          hidden={draft.hidden_sections}
          contentKeys={contentKeys}
          disabled={disabled}
          onChange={controller.update}
        />
      </Panel>

      <Panel title={m.employer_company_layout_accent()}>
        <AccentPalettePicker
          accents={registry.accents}
          value={draft.accent}
          disabled={disabled}
          onChange={(accent) => controller.update({ accent })}
        />
      </Panel>

      <Panel title={m.employer_company_layout_pinned()}>
        <PinnedJobsPicker
          jobs={controller.pinnedJobs}
          max={registry.limits?.pinned_jobs ?? 0}
          disabled={disabled}
          onChange={(ids) => controller.update({ pinned_job_public_ids: ids })}
          onPick={controller.pinJob}
        />
      </Panel>

      {canEdit && (
        <StickyActions status={dirty ? m.employer_company_layout_dirty() : m.employer_company_layout_in_sync()}>
          <Button disabled={!dirty || saving} onClick={controller.reset}>{m.employer_company_layout_undo()}</Button>
          <Button variant="primary" loading={saving} disabled={!dirty} onClick={controller.save}>{m.employer_company_save_changes()}</Button>
        </StickyActions>
      )}
    </div>
  )
}
