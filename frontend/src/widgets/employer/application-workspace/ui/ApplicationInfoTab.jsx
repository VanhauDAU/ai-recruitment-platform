import { HistoryOutlined, StopOutlined, WarningOutlined } from '@ant-design/icons'
import { Alert, Skeleton } from 'antd'
import { Link } from 'react-router'
import { ApplicationDecisionBar } from '@/features/employer/candidate/application-status-decision'
import { BlockCandidateButton } from '@/features/employer/candidate/block-candidate'
import { DeleteApplicationsButton } from '@/features/employer/candidate/delete-applications'
import { SaveToTalentPoolButton } from '@/features/employer/candidate/save-to-talent-pool'
import { RECRUITER_APPLICATION_STATUS_LABELS, TERMINAL_APPLICATION_STATUSES } from '@/entities/application/application'
import { employerAppPath } from '@/shared/config/portals'
import { m } from '@/shared/config/i18n'
import { formatApplicationDate, pendingNoticeOf, statusSteps } from '../model/application-workspace'
import ApplicationCvPreview from './ApplicationCvPreview'
import ApplicationHistoryTimeline from './ApplicationHistoryTimeline'

const SOURCE_LABELS = {
  applied: m.employer_workspace_app_source_applied(),
  recommended: m.employer_workspace_app_source_recommended(),
  invited: m.employer_workspace_app_source_invited(),
}

/** Một dòng nhãn – giá trị; nhãn cột trái cố định để mắt dò theo cột giá trị. */
function InfoRow({ label, children }) {
  return (
    <div className="aw-info">
      <dt>{label}</dt>
      <dd>{children || '—'}</dd>
    </div>
  )
}

function TextBlock({ label, children }) {
  return (
    <div className="aw-info aw-info--block">
      <dt>{label}</dt>
      <dd className="aw-info__text">{children}</dd>
    </div>
  )
}

/** Nhãn trạng thái tin cậy: một dải mềm, chữ chạy hết chiều ngang, không chen nút. */
function TrustFlag({ tone, icon, title, detail, action }) {
  return (
    <div className={`aw-flag aw-flag--${tone}`} role="status">
      <span className="aw-flag__icon" aria-hidden>{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="aw-flag__title">{title}</p>
        {detail && <p className="aw-flag__detail">{detail}</p>}
      </div>
      {action}
    </div>
  )
}

/** Ứng viên đang bị chặn, hoặc có dấu hiệu ứng tuyển hàng loạt. */
function TrustFlags({ application }) {
  if (application.candidate_blocked) {
    return (
      <TrustFlag
        tone="danger"
        icon={<StopOutlined />}
        title={m.employer_workspace_app_blocked_title()}
        action={<Link to={employerAppPath('/ung-vien-bi-chan')} className="aw-flag__link">{m.employer_workspace_app_manage()}</Link>}
      />
    )
  }
  const signal = application.mass_apply_signal
  if (!signal) return null
  return (
    <TrustFlag
      tone="warning"
      icon={<WarningOutlined />}
      title={m.employer_workspace_app_mass_apply_title()}
      detail={m.employer_workspace_app_mass_apply_description({ jobs: signal.jobs, days: signal.window_days })}
    />
  )
}

/** Các bước hồ sơ đã qua, bước hiện tại và bước còn lại. */
function StatusStepper({ application }) {
  const steps = statusSteps(application)
  const ended = ['rejected', 'withdrawn'].includes(application.status)
  return (
    <>
      <ol className="aw-steps" aria-label={m.employer_workspace_app_status_steps()}>
        {steps.map(({ step, at, state }, index) => (
          <li key={step} className={`aw-step is-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
            <span className="aw-step__dot" aria-hidden>{state === 'done' ? '✓' : index + 1}</span>
            <span className="aw-step__label">{RECRUITER_APPLICATION_STATUS_LABELS[step]}</span>
            <span className="aw-step__date">{at ? formatApplicationDate(at) : ''}</span>
          </li>
        ))}
      </ol>
      {ended && (
        <p className="aw-steps__ended">
          {m.employer_workspace_app_ended_as({ status: RECRUITER_APPLICATION_STATUS_LABELS[application.status] })}
        </p>
      )}
    </>
  )
}

/**
 * Tab "Thông tin ứng tuyển": trái là trạng thái, quyết định và chi tiết ứng tuyển; phải là
 * CV đã nộp và lịch sử trạng thái. `submission` là một lần nộp cũ, chỉ để xem.
 * `onInterview(application, moveOnly)`: chuyển sang "Phỏng vấn" mở form đặt lịch.
 */
export default function ApplicationInfoTab({
  application, submission, publicId, candidateName, snapshotQuery, historyQuery, onDeleted, onInterview,
}) {
  const snapshot = snapshotQuery.data
  const history = historyQuery.data || []
  const restricted = Boolean(application?.candidate_account_restricted)
  // Lần nộp cũ chỉ để xem: không ra quyết định, không có thư/ghi chú của lần đó.
  const readOnly = Boolean(submission)
  const record = submission || application

  return (
    <div className="aw-info-grid">
      <div className="aw-info-grid__main">
        <section className="aw-card space-y-4" aria-labelledby="application-status-title">
          <h3 id="application-status-title" className="aw-card__title">{m.employer_workspace_app_status_title()}</h3>
          {record && <StatusStepper application={record} />}
          {restricted && !readOnly && (
            <Alert
              showIcon
              type="warning"
              title={m.employer_workspace_app_account_restricted_title()}
              description={m.employer_workspace_app_account_restricted_description()}
            />
          )}
          {application && !readOnly && <TrustFlags application={application} />}
          {application && !readOnly && (
            // Trái: chuyển trạng thái; phải: thao tác với ứng viên, ngăn bằng đường kẻ.
            <div className="aw-actions">
              <div className="aw-actions__main">
                <p className="aw-eyebrow">{m.employer_workspace_app_move_to()}</p>
                <ApplicationDecisionBar
                  application={application}
                  candidateName={candidateName}
                  pendingNotice={pendingNoticeOf(history)}
                  onInterview={onInterview}
                />
              </div>
              <div className="aw-actions__side">
                <p className="aw-eyebrow">{m.employer_workspace_app_candidate_actions()}</p>
                <SaveToTalentPoolButton application={application} candidateName={candidateName} type="text" size="middle" block />
                {!application.candidate_blocked && (
                  <BlockCandidateButton application={application} candidateName={candidateName} type="text" size="middle" block label={m.employer_workspace_app_block()} />
                )}
                {TERMINAL_APPLICATION_STATUSES.includes(application.status) && (
                  <DeleteApplicationsButton
                    type="text"
                    size="middle"
                    block
                    publicIds={[application.public_id]}
                    title={m.employer_workspace_app_delete_one_title({ name: candidateName })}
                    label={m.employer_workspace_app_delete_one()}
                    onDeleted={onDeleted}
                  />
                )}
              </div>
            </div>
          )}
        </section>

        <section className="aw-card" aria-labelledby="application-info-title">
          <h3 id="application-info-title" className="aw-card__title">{m.employer_workspace_app_application_info()}</h3>
          {!snapshot && <Skeleton active paragraph={{ rows: 4 }} />}
          {snapshot && (
            <dl className="aw-info-list">
              <InfoRow label={m.employer_workspace_app_job()}>{application?.job_title}</InfoRow>
              <InfoRow label={m.employer_workspace_app_applied_date()}>
                {formatApplicationDate(snapshot.applied_at, true)}
              </InfoRow>
              {!readOnly && application?.last_reminded_at && (
                <InfoRow label={m.employer_workspace_app_awaiting_response()}>
                  {m.employer_workspace_app_reminded({ date: formatApplicationDate(application.last_reminded_at, true) })}
                </InfoRow>
              )}
              {!readOnly && application && (
                <InfoRow label={m.employer_workspace_app_source()}>
                  {application.campaign_channel_label
                    ? m.employer_workspace_app_campaign_channel({ channel: application.campaign_channel_label })
                    : SOURCE_LABELS[application.source] || application.source || m.employer_workspace_app_source_direct()}
                </InfoRow>
              )}
              <InfoRow label={m.employer_workspace_app_preferred_location()}>
                {snapshot.preferred_location_names?.join(', ') || m.employer_workspace_app_no_requirement()}
              </InfoRow>
              <InfoRow label={m.employer_workspace_app_ai_analysis()}>
                {snapshot.allow_ai_analysis ? m.employer_workspace_app_ai_consented() : m.employer_workspace_app_ai_no_consent()}
              </InfoRow>
              {!readOnly && application?.cover_letter && <TextBlock label={m.employer_workspace_app_cover_letter()}>{application.cover_letter}</TextBlock>}
              {!readOnly && application?.candidate_note && <TextBlock label={m.employer_workspace_app_candidate_note()}>{application.candidate_note}</TextBlock>}
            </dl>
          )}
        </section>
      </div>

      <div className="aw-info-grid__side">
        <ApplicationCvPreview
          candidateName={candidateName}
          selectedApplication={application}
          snapshot={snapshot}
          selectedPublicId={submission?.public_id || publicId}
          loading={snapshotQuery.isLoading}
          error={snapshotQuery.error}
          onRetry={() => snapshotQuery.refetch()}
        />
        <section className="aw-card" aria-labelledby="application-history-title">
          <h3 id="application-history-title" className="aw-card__title">
            <HistoryOutlined className="text-[var(--brand-primary)]" aria-hidden /> {m.employer_workspace_app_history()}
          </h3>
          <ApplicationHistoryTimeline
            items={history}
            loading={historyQuery.isLoading}
            error={historyQuery.error}
            onRetry={() => historyQuery.refetch()}
          />
        </section>
      </div>
    </div>
  )
}
