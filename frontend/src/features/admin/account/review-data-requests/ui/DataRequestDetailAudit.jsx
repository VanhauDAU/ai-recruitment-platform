import { CheckCircleFilled, ClockCircleOutlined, CloseCircleFilled } from '@ant-design/icons'
import { Tag, Timeline } from 'antd'
import { DATA_REQUEST_STATUS_COLORS } from '@/entities/account/data-request'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'

const formatNumber = (value) => Number(value ?? 0).toLocaleString(getIntlLocale())

function auditLabel(action) {
  if (action === 'privacy_request_completed') return m.admin_privacy_detail_audit_completed()
  if (action === 'privacy_request_rejected') return m.admin_privacy_detail_audit_rejected()
  return action
}

export default function DataRequestDetailAudit({ detail, account, onSelectRequest }) {
  return (
    <>
      <section className="drq-detail-section">
        <h4 className="drq-detail-section__title">{m.admin_privacy_detail_section_resolution()}</h4>
        {detail.handled_at && (
          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-slate-500">{m.admin_privacy_detail_handled_by()}</dt>
              <dd className="mt-1 break-words text-sm font-semibold text-slate-800">{detail.handled_by_email || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">{m.admin_privacy_detail_handled_at()}</dt>
              <dd className="mt-1 break-words text-sm font-semibold text-slate-800">{formatDateTime(detail.handled_at)}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-slate-500">{m.admin_privacy_detail_resolution_note()}</dt>
              <dd className="drq-note-box">
                {detail.resolution_note || <span className="text-slate-400">{m.admin_privacy_no_note()}</span>}
              </dd>
            </div>
          </dl>
        )}
        <Timeline
          className="mt-5"
          items={[
            {
              icon: <ClockCircleOutlined className="text-slate-400" />,
              content: (
                <div>
                  <p className="font-semibold text-slate-800">{m.admin_privacy_detail_audit_submitted()}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {account.email} · {formatDateTime(detail.created_at)}
                  </p>
                </div>
              ),
            },
            ...(detail.audit_events || []).map((event) => ({
              icon: event.action === 'privacy_request_rejected'
                ? <CloseCircleFilled className="text-rose-500" />
                : <CheckCircleFilled className="text-emerald-500" />,
              content: (
                <div>
                  <p className="font-semibold text-slate-800">{auditLabel(event.action)}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {[event.actor_email, formatDateTime(event.created_at)].filter(Boolean).join(' · ')}
                  </p>
                </div>
              ),
            })),
          ]}
        />
      </section>

      {detail.other_requests?.length > 0 && (
        <section className="drq-detail-section">
          <h4 className="drq-detail-section__title">
            {m.admin_privacy_detail_section_other({ count: formatNumber(detail.other_requests.length) })}
          </h4>
          <div className="mt-3 space-y-2">
            {detail.other_requests.map((item) => (
              <button
                key={item.public_id}
                type="button"
                className="drq-other-item"
                onClick={() => onSelectRequest?.(item.public_id)}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-slate-500">{item.public_id}</span>
                  <span className="font-semibold text-slate-800">{item.kind_label}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-slate-500">{formatDateTime(item.created_at)}</span>
                  <Tag color={DATA_REQUEST_STATUS_COLORS[item.status]} className="!m-0">
                    {item.status_label}
                  </Tag>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  )
}
