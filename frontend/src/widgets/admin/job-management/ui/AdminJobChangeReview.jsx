import { EyeOffIcon } from 'lucide-react'
import { formatAdminJobDate, formatAdminJobDateTime } from '@/entities/job/admin-job'
import { cx } from '@/shared/lib/cx'
import { Alert, Badge, EmptyState } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import AdminJobRichText from './AdminJobRichText'

const NOT_PROVIDED = <p className="m-0 italic opacity-70">Chưa cung cấp</p>

function ListValue({ items, comparedTo, tone }) {
  if (!items?.length) return NOT_PROVIDED
  return (
    <div className="flex flex-wrap gap-1">
      {items.map((item) => (
        <Badge tone={comparedTo?.includes(item) ? 'neutral' : tone} key={item}>{item}</Badge>
      ))}
    </div>
  )
}

function ChangeValue({ change, side }) {
  const value = side === 'before' ? change.before : change.after
  if (change.kind === 'rich') return <AdminJobRichText html={value} />
  if (change.kind === 'date') return <p className="m-0">{formatAdminJobDate(value)}</p>
  if (change.kind === 'list') {
    return (
      <ListValue
        comparedTo={side === 'before' ? change.after : change.before}
        items={value}
        tone={side === 'before' ? 'danger' : 'success'}
      />
    )
  }
  return value ? <p className="m-0">{value}</p> : NOT_PROVIDED
}

function ChangeSide({ change, side, label }) {
  const before = side === 'before'
  return (
    <div className={cx('min-w-0 rounded-lg border p-3 text-sm wrap-anywhere', before ? 'border-danger/30 bg-danger-soft' : 'border-success/30 bg-success-soft')}>
      <span className={cx('mb-1.5 block text-xs font-semibold uppercase tracking-wide', before ? 'text-danger' : 'text-success')}>{label}</span>
      <ChangeValue change={change} side={side} />
    </div>
  )
}

export default function AdminJobChangeReview({ job }) {
  const contentChanges = job.content_changes || {}
  const changes = contentChanges.changes || []
  const badge = contentChanges.has_baseline
    ? `${contentChanges.changed_count || 0} thay đổi`
    : 'Chưa có bản gốc'

  return (
    <Panel
      title="Thay đổi sau khi đăng"
      description="Đối chiếu nội dung hiện tại với nội dung của lần đăng gần nhất"
      actions={<Badge>{badge}</Badge>}
    >
      {!contentChanges.has_baseline ? (
        <Alert title="Chưa có bản đã đăng để so sánh">
          Tin chưa có bản nội dung được lưu ở lần đăng, nên không có gì để đối chiếu. Từ lần đăng kế tiếp, mọi chỉnh sửa của nhà tuyển dụng sẽ được liệt kê tại đây.
        </Alert>
      ) : (
        <div className="grid gap-3">
          <p className="m-0 text-xs text-fg-muted">
            So với bản đăng lúc {formatAdminJobDateTime(contentChanges.baseline_captured_at)}
          </p>
          {contentChanges.hidden_sensitive_count > 0 && (
            <Alert tone="warning" icon={<EyeOffIcon />} title={`${contentChanges.hidden_sensitive_count} thay đổi thuộc thông tin liên hệ bị ẩn theo quyền của bạn.`} />
          )}
          {changes.length ? changes.map((change) => (
            <article key={change.key}>
              <h3 className="m-0 mb-2 text-sm font-semibold">{change.label}</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                <ChangeSide change={change} side="before" label="Bản đã đăng" />
                <ChangeSide change={change} side="after" label="Bản hiện tại" />
              </div>
            </article>
          )) : <EmptyState compact title="Nội dung trùng khớp bản đã đăng" />}
        </div>
      )}
    </Panel>
  )
}
