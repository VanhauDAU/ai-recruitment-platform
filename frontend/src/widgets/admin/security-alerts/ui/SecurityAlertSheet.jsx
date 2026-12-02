import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  ALERT_ACTIONS,
  ALERT_SEVERITY_TONES,
  ALERT_STATUS_TONES,
  actOnSecurityAlert,
  createIpRule,
  securityAlertKeys,
  securityAlertRuleLabel,
  securityAlertSeverityLabel,
  securityAlertStatusLabel,
} from '@/entities/system/security-alert'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { message } from '@/shared/lib/toast'
import { Badge, Button, Sheet, Textarea } from '@/shared/ui/core'

const ACTION_LABELS = {
  acknowledge: m.admin_alerts_action_acknowledge,
  resolve: m.admin_alerts_action_resolve,
  false_positive: m.admin_alerts_action_false_positive,
  reopen: m.admin_alerts_action_reopen,
}
const DAY_MS = 24 * 3600 * 1000

/** Chi tiết cảnh báo: bằng chứng, thao tác xử lý, chặn IP, nâng thành sự cố. */
export default function SecurityAlertSheet({ alert, onClose }) {
  const queryClient = useQueryClient()
  const [note, setNote] = useState('')
  const invalidate = () => queryClient.invalidateQueries({ queryKey: securityAlertKeys.all })
  const onError = (error) => message.error(getApiErrorMessage(error, m.admin_alerts_action_failed()))

  const act = useMutation({
    mutationFn: (action) => actOnSecurityAlert(alert.id, action, note),
    onSuccess: () => {
      message.success(m.admin_alerts_action_done())
      setNote('')
      invalidate()
    },
    onError,
  })
  const block = useMutation({
    mutationFn: () => createIpRule({
      cidr: alert.ip,
      action: 'block',
      reason: m.admin_alerts_block_reason({ id: alert.id }),
      expires_at: new Date(Date.now() + DAY_MS).toISOString(),
      alert: alert.id,
    }),
    onSuccess: () => {
      message.success(m.admin_alerts_blocked({ ip: alert.ip }))
      invalidate()
    },
    onError,
  })

  const busy = act.isPending || block.isPending
  return (
    <Sheet
      open={Boolean(alert)}
      onClose={onClose}
      size="md"
      title={alert ? securityAlertRuleLabel(alert.rule) : ''}
      description={alert ? formatDateTime(alert.last_seen_at) : ''}
    >
      {alert && (
        <div className="alerts-detail">
          <div className="alerts-actions">
            <Badge tone={ALERT_SEVERITY_TONES[alert.severity]}>{securityAlertSeverityLabel(alert.severity)}</Badge>
            <Badge tone={ALERT_STATUS_TONES[alert.status]}>{securityAlertStatusLabel(alert.status)}</Badge>
            <Badge>{m.admin_alerts_occurrences({ count: alert.occurrences })}</Badge>
          </div>
          {alert.incident_deadline && (
            <p className="alerts-incident">
              {m.admin_alerts_incident_deadline({ time: formatDateTime(alert.incident_deadline) })}
            </p>
          )}
          <dl className="alerts-meta">
            <dt>{m.admin_alerts_col_subject()}</dt>
            <dd className="alerts-mono">{[alert.user_email, alert.ip].filter(Boolean).join(' · ') || '—'}</dd>
            <dt>{m.admin_alerts_first_seen()}</dt>
            <dd>{formatDateTime(alert.first_seen_at)}</dd>
            {alert.handled_by_email && (
              <>
                <dt>{m.admin_alerts_handled_by()}</dt>
                <dd>{alert.handled_by_email} · {formatDateTime(alert.handled_at)}</dd>
              </>
            )}
          </dl>
          <div>
            <h3 className="font-semibold">{m.admin_alerts_evidence()}</h3>
            <pre className="alerts-evidence">{JSON.stringify(alert.evidence, null, 2)}</pre>
          </div>
          {alert.note && <p className="alerts-sub">{alert.note}</p>}
          <Textarea
            aria-label={m.admin_alerts_note_label()}
            placeholder={m.admin_alerts_note_label()}
            maxLength={1000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <div className="alerts-actions">
            {ALERT_ACTIONS[alert.status]?.map((action) => (
              <Button
                key={action}
                variant={action === 'resolve' ? 'primary' : 'secondary'}
                disabled={busy}
                onClick={() => act.mutate(action)}
              >
                {ACTION_LABELS[action]()}
              </Button>
            ))}
            {alert.ip && (
              <Button danger disabled={busy} onClick={() => block.mutate()}>{m.admin_alerts_action_block_ip()}</Button>
            )}
            {!alert.incident_deadline && (
              <Button danger variant="ghost" disabled={busy} onClick={() => act.mutate('escalate')}>
                {m.admin_alerts_action_escalate()}
              </Button>
            )}
          </div>
        </div>
      )}
    </Sheet>
  )
}
