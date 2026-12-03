import { FilterIcon } from 'lucide-react'
import { useState } from 'react'
import { EmployerJobSelect } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { Button, Combobox, Field, Sheet } from '@/shared/ui/core'
import { FilterChips } from '@/shared/ui/layout'
import { STATUS_TILES } from '../model/application-workspace'

/**
 * Bộ lọc của CV ứng tuyển trên điện thoại: một nút (kèm số điều kiện đang áp dụng) mở tấm đáy
 * gồm trạng thái, tin, chiến dịch và "Chưa phản hồi". Lọc áp dụng ngay khi chọn; đóng tấm là
 * xem kết quả. Màn rộng vẫn dùng ô trạng thái và thanh lọc đầy đủ.
 */
export default function ApplicationFilterSheet({ workspace, counts }) {
  const [open, setOpen] = useState(false)
  const { filters, view } = workspace
  const active = [filters.status, filters.job, filters.campaign, filters.scope].filter(Boolean).length

  return (
    <>
      <Button icon={<FilterIcon aria-hidden />} onClick={() => setOpen(true)}>
        {active ? m.employer_workspace_app_filters_count({ count: active }) : m.employer_workspace_app_filters()}
      </Button>
      <Sheet
        side="bottom"
        open={open}
        onClose={() => setOpen(false)}
        title={m.employer_workspace_app_filters()}
        footer={(
          <div className="grid grid-cols-2 gap-2 [&>*]:w-full">
            <Button disabled={!workspace.hasFilters} onClick={workspace.clearFilters}>{m.employer_workspace_app_clear_filters()}</Button>
            <Button variant="primary" onClick={() => setOpen(false)}>{m.employer_workspace_app_filters_done()}</Button>
          </div>
        )}
      >
        <div className="grid gap-4">
          {view === 'list' && (
            <Field label={m.employer_workspace_app_status_label()} group>
              <FilterChips
                ariaLabel={m.employer_workspace_app_filter_status()}
                value={filters.status}
                onChange={(value) => workspace.setListFilters({ status: value, scope: '' })}
                items={STATUS_TILES.map((tile) => ({
                  value: tile.value,
                  label: tile.label,
                  count: counts?.[tile.key] === undefined ? undefined : formatNumber(counts[tile.key]),
                }))}
              />
            </Field>
          )}
          <Field label={m.employer_workspace_app_job()}>
            <EmployerJobSelect
              placeholder={m.employer_workspace_app_all_jobs()}
              params={filters.campaign ? { campaign: filters.campaign } : undefined}
              value={filters.job}
              onChange={(value) => workspace.setListFilters({ job: value })}
            />
          </Field>
          <Field label={m.employer_workspace_app_campaign_label()}>
            <Combobox
              placeholder={m.employer_workspace_app_all_campaigns()}
              loading={workspace.campaignOptionsLoading}
              options={workspace.campaignOptions}
              value={filters.campaign}
              onChange={(value) => workspace.setListFilters({ campaign: value, job: '' })}
            />
          </Field>
          {view === 'list' && (
            <FilterChips
              label={m.employer_workspace_app_attention()}
              items={[{ value: 'unanswered', label: m.employer_workspace_app_filter_unanswered(), count: workspace.summary?.unanswered }]}
              value={filters.scope === 'unanswered' ? 'unanswered' : ''}
              onChange={(value) => workspace.setListFilters({ scope: value })}
            />
          )}
        </div>
      </Sheet>
    </>
  )
}
