import { ExternalLinkIcon, EyeIcon } from 'lucide-react'
import { employerAppPath, MAIN_PORTAL_URL } from '@/shared/config/portals'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { Alert, Badge, Button, LinkButton } from '@/shared/ui/core'
import { PageHeader } from '@/shared/ui/layout'

// Lý do bị chặn mà chính người dùng xử lý được: dẫn tới bước xác thực.
const VERIFY_BLOCKERS = new Set(['OWNER_NOT_VERIFIED', 'NOT_VERIFIED'])

/**
 * Đầu trang của trình dựng: số liệu, độ hoàn thiện (`completeness`, do workspace gắn),
 * liên kết trang công khai, nút mở bản xem trước khi màn hẹp (`onPreview`) và một
 * thông báo khi người dùng chỉ được xem.
 */
export default function CompanyPageHeader({ page, completeness, onPreview }) {
  const { company, stats, permissions } = page
  const blocker = permissions.blockers?.[0]
  const totals = [
    [stats?.follower_count, m.employer_company_header_followers({ count: Number(stats?.follower_count) || 0 })],
    [stats?.active_public_job_count, m.employer_company_header_active_jobs({ count: Number(stats?.active_public_job_count) || 0 })],
  ]
  return (
    <>
      <PageHeader
        title={m.employer_company_header_title()}
        help={[m.employer_page_help_company_page_1(), m.employer_page_help_company_page_2(), m.employer_page_help_company_page_3()]}
        description={company.display_name}
        badge={!company.is_public && <Badge>{m.employer_company_header_not_public()}</Badge>}
        meta={(
          <>
            <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0" aria-label={m.employer_company_header_stats_label()}>
              {totals.map(([value, label]) => (
                <li key={label}><strong className="font-semibold text-fg">{(Number(value) || 0).toLocaleString(getIntlLocale())}</strong> {label}</li>
              ))}
            </ul>
            {completeness}
          </>
        )}
        actions={(
          <>
            {onPreview && <Button icon={<EyeIcon aria-hidden />} onClick={onPreview}>{m.employer_company_preview_title()}</Button>}
            {company.is_public && (
              <LinkButton href={`${MAIN_PORTAL_URL.replace(/\/$/, '')}${company.public_path}`} iconRight={<ExternalLinkIcon aria-hidden />}>
                {m.employer_company_header_view_public()}
              </LinkButton>
            )}
          </>
        )}
      />
      {blocker && (
        <Alert
          tone="warning"
          title={blocker.message}
          action={VERIFY_BLOCKERS.has(blocker.code) && (
            <LinkButton size="sm" to={employerAppPath('/xac-thuc-tai-khoan')}>{m.employer_company_verify_account()}</LinkButton>
          )}
        />
      )}
    </>
  )
}
