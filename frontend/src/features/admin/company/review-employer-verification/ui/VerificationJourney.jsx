import { CheckIcon, ChevronDownIcon, ChevronUpIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { VERIFICATION_CHECK_LABELS } from '@/entities/company/admin-employer-verification'
import { cx } from '@/shared/lib/cx'
import { Badge, Button } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

const CHECK_DESCRIPTIONS = {
  email_verified: 'Địa chỉ email đăng nhập đã được xác nhận.',
  registration_completed: 'Thông tin nhà tuyển dụng đã được khai báo đầy đủ.',
  phone_verified: 'Số điện thoại liên hệ đã được xác minh.',
  company_linked: 'Tài khoản đã được gắn với đúng hồ sơ doanh nghiệp.',
  representative_documents_submitted: 'Đã có đủ giấy tờ chứng minh quyền đại diện.',
  business_documents_approved: 'Admin đã đối chiếu và duyệt giấy tờ doanh nghiệp.',
  candidate_dpa_approved: 'Văn bản xử lý dữ liệu ứng viên đã được duyệt.',
  dpa_accepted: 'Nhà tuyển dụng đã chấp nhận DPA của nền tảng.',
}

/** Tiến độ các điều kiện xác thực; danh sách từng bước mở khi cần. */
export default function VerificationJourney({ checks = {} }) {
  const titleId = useId()
  const stepsId = useId()
  const [expanded, setExpanded] = useState(false)
  const steps = Object.entries(VERIFICATION_CHECK_LABELS)
  const total = steps.length
  const completed = steps.filter(([key]) => Boolean(checks[key])).length
  const remaining = total - completed
  const firstPendingIndex = steps.findIndex(([key]) => !checks[key])

  return (
    <Panel>
      <section className="grid gap-3" aria-labelledby={titleId}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 id={titleId} className="m-0 text-sm font-semibold text-fg">
              {remaining ? 'Theo dõi hành trình xác thực' : 'Hồ sơ đã hoàn tất toàn bộ điều kiện'}
            </h3>
            <p className="m-0 text-xs text-fg-muted">
              {remaining
                ? `Còn ${remaining} bước cần hoàn thiện trước khi hồ sơ đủ điều kiện xác thực.`
                : `Cả ${total} bước xác thực đều đã được đáp ứng và lưu vết trên hệ thống.`}
            </p>
          </div>
          <Badge tone={remaining ? 'warning' : 'success'} icon={remaining ? null : <CheckIcon aria-hidden />}>
            {remaining ? `Còn ${remaining} bước` : 'Đã hoàn tất'}
          </Badge>
        </div>
        <div
          className="h-1.5 overflow-hidden rounded-full bg-subtle"
          role="progressbar"
          aria-label={`Tiến độ ${total} bước xác thực`}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={completed}
          aria-valuetext={`${completed} trên ${total} bước đã hoàn tất`}
        >
          <div className="h-full rounded-full bg-success" style={{ width: `${total ? (completed / total) * 100 : 0}%` }} />
        </div>
        <Button
          size="sm"
          variant="link"
          className="justify-self-start"
          iconRight={expanded ? <ChevronUpIcon aria-hidden /> : <ChevronDownIcon aria-hidden />}
          aria-expanded={expanded}
          aria-controls={stepsId}
          onClick={() => setExpanded((current) => !current)}
        >
          {expanded ? 'Thu gọn' : `Xem ${total} bước`}
        </Button>
        {expanded && (
          <ol id={stepsId} className="m-0 grid list-none gap-2 p-0" aria-label={`Chi tiết ${total} bước xác thực`}>
            {steps.map(([key, label], index) => {
              const done = Boolean(checks[key])
              const current = !done && index === firstPendingIndex
              return (
                <li key={key} className="flex gap-2" aria-current={current ? 'step' : undefined}>
                  <span
                    aria-hidden
                    className={cx(
                      'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold',
                      done ? 'bg-success-soft text-success' : current ? 'bg-warning-soft text-warning' : 'bg-subtle text-fg-faint',
                    )}
                  >
                    {done ? <CheckIcon className="size-3" /> : index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="m-0 text-[13px] font-medium text-fg">{label}</p>
                    <p className="m-0 text-xs text-fg-muted">{CHECK_DESCRIPTIONS[key]}</p>
                  </div>
                  <span className={cx('ml-auto shrink-0 text-xs', current ? 'font-semibold text-warning' : 'text-fg-subtle')}>
                    {done ? 'Đã hoàn tất' : current ? 'Cần xử lý tiếp' : 'Đang chờ'}
                  </span>
                </li>
              )
            })}
          </ol>
        )}
      </section>
    </Panel>
  )
}
