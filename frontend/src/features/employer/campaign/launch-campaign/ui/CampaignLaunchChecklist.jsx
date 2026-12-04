import { Check, ChevronDown, CircleAlert, CircleDashed } from 'lucide-react'
import { useId, useState } from 'react'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_VERIFY_URL } from '@/shared/config/portals'
import { formatDate } from '@/shared/lib/format'
import { Alert, Button, LinkButton } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

const MARKS = {
  ok: <Check aria-hidden className="size-4 text-success" />,
  todo: <CircleAlert aria-hidden className="size-4 text-warning" />,
  optional: <CircleDashed aria-hidden className="size-4 text-fg-subtle" />,
}

const COLLAPSED_KEY = 'employer-campaign-checklist-collapsed'

function readCollapsed() {
  try {
    return window.localStorage.getItem(COLLAPSED_KEY) === '1'
  } catch {
    return false
  }
}

// Nút sửa của từng điều kiện chưa đạt, dẫn tới đúng chỗ trên trang chiến dịch.
function FixAction({ code, actions }) {
  const fix = {
    end_date: [m.employer_campaign_checklist_fix_info, actions.onEditInfo],
    start_date: [m.employer_campaign_checklist_fix_info, actions.onEditInfo],
    jobs: [m.employer_campaign_jobs_add, actions.onAddJob],
    job_content: [m.employer_campaign_checklist_fix_jobs, () => actions.onOpenTab('job')],
  }[code]
  if (fix) return <Button size="sm" onClick={fix[1]}>{fix[0]()}</Button>
  if (code === 'publication') return <LinkButton size="sm" variant="link" to={EMPLOYER_VERIFY_URL}>{m.employer_campaign_launch_account_requirements()}</LinkButton>
  return null
}

/**
 * Việc còn thiếu để kích hoạt chiến dịch chưa chạy, theo danh sách kiểm tra của máy chủ; mỗi mục
 * chưa đạt có nút sửa ngay trên trang. Kênh tuyển dụng là mục khuyên làm, không bắt buộc.
 * Thu gọn được (chỉ còn tiêu đề "Còn N việc"); lựa chọn nhớ trên trình duyệt cho mọi chiến dịch.
 * `actions`: `{ onEditInfo, onAddJob, onOpenTab(tab) }`.
 */
export default function CampaignLaunchChecklist({ campaign, overview, channelCount = 0, actions }) {
  const items = overview.check?.items || []
  const passed = items.filter((item) => item.ok).length
  const todo = items.length - passed
  const scheduled = campaign.status === 'scheduled'
  const bodyId = useId()
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const toggle = () => {
    setCollapsed(!collapsed)
    try {
      window.localStorage.setItem(COLLAPSED_KEY, collapsed ? '0' : '1')
    } catch {
      // Trình duyệt chặn lưu trữ: chỉ nhớ trong phiên này.
    }
  }
  const rows = [
    ...items.map((item) => ({ ...item, mark: item.ok ? 'ok' : 'todo' })),
    {
      code: 'channels',
      label: m.employer_campaign_checklist_channels(),
      detail: channelCount ? m.employer_campaign_steps_channels({ count: channelCount }) : m.employer_campaign_steps_channels_optional(),
      mark: channelCount ? 'ok' : 'optional',
    },
  ]

  return (
    <Panel
      data-testid="campaign-launch-checklist"
      title={todo ? m.employer_campaign_launch_todo_title({ count: todo }) : m.employer_campaign_launch_all_met()}
      description={scheduled
        ? m.employer_campaign_checklist_scheduled({ date: formatDate(campaign.start_date) })
        : todo ? m.employer_campaign_checklist_intro() : m.employer_campaign_checklist_ready()}
      actions={(
        <Button
          size="sm"
          variant="ghost"
          aria-expanded={!collapsed}
          aria-controls={bodyId}
          iconRight={<ChevronDown aria-hidden className={collapsed ? undefined : 'rotate-180'} />}
          onClick={toggle}
        >
          {collapsed ? m.employer_campaign_checklist_expand() : m.employer_campaign_checklist_collapse()}
        </Button>
      )}
    >
      {!collapsed && (
        <div id={bodyId} className="flex flex-col gap-3">
          {overview.last_error?.error && (
            <Alert tone="danger" title={m.employer_campaign_launch_last_error()}>
              {getApiErrorMessage({ response: { data: overview.last_error.error } }, m.employer_campaign_launch_check_below())}
            </Alert>
          )}
          <ul className="divide-y divide-line rounded-lg border border-line">
            {rows.map((row) => (
              <li key={row.code} className="flex flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center sm:gap-3">
                <span className="flex min-w-0 flex-1 items-start gap-2.5">
                  <span className="mt-0.5 shrink-0">{MARKS[row.mark]}</span>
                  <span className="flex min-w-0 flex-col">
                    <span className={`text-sm ${row.mark === 'todo' ? 'font-medium text-fg' : 'text-fg-muted'}`}>{row.label}</span>
                    {row.mark !== 'ok' && row.detail && <span className="text-[13px] text-fg-muted">{row.detail}</span>}
                  </span>
                </span>
                {row.mark === 'todo' && <span className="pl-6 sm:pl-0"><FixAction code={row.code} actions={actions} /></span>}
                {row.mark === 'optional' && (
                  <span className="pl-6 sm:pl-0"><Button size="sm" variant="ghost" onClick={() => actions.onOpenTab('channels')}>{m.employer_campaign_checklist_fix_channels()}</Button></span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  )
}
