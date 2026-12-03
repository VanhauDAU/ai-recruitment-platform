import { CircleStopIcon, ClockIcon, LockOpenIcon } from 'lucide-react'
import { useState } from 'react'
import { useWatch } from 'react-hook-form'
import {
  CASE_DECISION_REASONS,
  changeAdminEmployerVerificationLifecycle,
  decideAdminEmployerVerification,
  getAdminEmployerDecisionImpact,
  getAdminEmployerLifecycleImpact,
  unlockAdminEmployerVerificationResubmission,
  verificationStatusMeta,
} from '@/entities/company/admin-employer-verification'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { cx } from '@/shared/lib/cx'
import { useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import ActionDialog from '@/shared/ui/confirm-action/ActionDialog'
import ImpactFacts from '@/shared/ui/confirm-action/ImpactFacts'
import ReasonField from '@/shared/ui/confirm-action/ReasonField'
import useImpactConfirmation from '@/shared/ui/confirm-action/use-impact-confirmation'
import { Alert, Badge, Button, Checkbox, FormField } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { decisionImpactFacts } from '../model/decision-impact-facts'
import { statusTone } from '../model/status-tone'
import { getTaxReviewState } from '../model/tax-review-state'
import useNextVerificationCase from '../model/use-next-verification-case'
import DecisionStatusNote from './DecisionStatusNote'

const DECISION_ACTIONS = {
  approved: { label: 'Duyệt hồ sơ', variant: 'primary', done: 'Đã duyệt hồ sơ', wide: true },
  changes_requested: { label: 'Yêu cầu bổ sung', done: 'Đã yêu cầu bổ sung' },
  rejected: { label: 'Từ chối hồ sơ', danger: true, done: 'Đã từ chối hồ sơ' },
}

const LIFECYCLE_ACTIONS = {
  revoked: { label: 'Thu hồi xác thực', danger: true, icon: <CircleStopIcon aria-hidden />, done: 'Đã thu hồi xác thực' },
  expired: { label: 'Đánh dấu hết hiệu lực', icon: <ClockIcon aria-hidden />, done: 'Đã đánh dấu hết hiệu lực' },
}

const UNLOCK_ACTION = { label: 'Mở khóa nộp lại', icon: <LockOpenIcon aria-hidden />, done: 'Đã mở khóa nộp lại', wide: true }

const DEFAULT_VALUES = { reason: '', tax_override: false, tax_override_reason: '' }

function actionMeta(mode) {
  if (mode?.type === 'unlock') return UNLOCK_ACTION
  if (mode?.type === 'lifecycle') return LIFECYCLE_ACTIONS[mode.action]
  return DECISION_ACTIONS[mode?.action]
}

function workflowPayload(mode, values = {}) {
  const reason = (values.reason || '').trim()
  if (mode.type === 'unlock') return { reason, lock_version: mode.lockVersion }
  if (mode.type === 'lifecycle') return { reason }
  return {
    decision: mode.action,
    reason,
    tax_override: Boolean(values.tax_override),
    tax_override_reason: (values.tax_override_reason || '').trim(),
  }
}

function NextCase({ label, nextCase }) {
  return (
    <Alert
      tone="success"
      title={label}
      action={nextCase.next ? (
        <Button size="sm" variant="primary" onClick={nextCase.goNext}>
          {`Hồ sơ tiếp theo (còn ${nextCase.remaining})`}
        </Button>
      ) : (
        <span className="text-xs text-fg-muted">
          {nextCase.loading ? 'Đang tìm hồ sơ tiếp theo…' : 'Đã hết hồ sơ chờ duyệt'}
        </span>
      )}
    />
  )
}

/** Quyết định cuối cho hồ sơ xác thực: duyệt/bổ sung/từ chối, thu hồi, mở khóa nộp lại. */
export default function VerificationFinalDecisionPanel({ verificationCase, taxEvidence, onChanged }) {
  const form = useAppForm({ defaultValues: DEFAULT_VALUES })
  const [mode, setMode] = useState(null)
  const [unlocking, setUnlocking] = useState(false)
  const [decided, setDecided] = useState(null)
  const taxOverride = useWatch({ control: form.control, name: 'tax_override' })
  const caseId = verificationCase.public_id
  const taxReview = getTaxReviewState(taxEvidence)
  const needsTaxConfirm = mode?.type === 'decision' && mode.action === 'approved' && taxReview.requiresManualApproval
  const meta = actionMeta(mode)

  const impactState = useImpactConfirmation({
    open: Boolean(mode) && mode.type !== 'unlock',
    ready: !needsTaxConfirm || Boolean(taxOverride),
    previewKey: `${mode?.type}:${mode?.action}:${taxOverride ? 1 : 0}`,
    preview: (values) => {
      const payload = workflowPayload(mode, values || { tax_override: taxOverride })
      return mode.type === 'decision'
        ? getAdminEmployerDecisionImpact(caseId, payload)
        : getAdminEmployerLifecycleImpact(caseId, mode.action, payload)
    },
    confirm: (impact, values) => {
      const payload = { ...workflowPayload(mode, values), impact_token: impact.impact_token }
      return mode.type === 'decision'
        ? decideAdminEmployerVerification(caseId, payload)
        : changeAdminEmployerVerificationLifecycle(caseId, mode.action, payload)
    },
  })
  const nextCase = useNextVerificationCase(caseId, {
    enabled: decided?.caseId === caseId && decided.type === 'decision',
  })

  const close = () => {
    if (impactState.submitting || unlocking) return
    setMode(null)
    form.reset(DEFAULT_VALUES)
  }
  const openWorkflow = (type, action) => {
    form.reset(DEFAULT_VALUES)
    setMode({ type, action, lockVersion: verificationCase.lock_version })
  }

  const submit = async (values) => {
    try {
      if (mode.type === 'unlock') {
        setUnlocking(true)
        await unlockAdminEmployerVerificationResubmission(caseId, workflowPayload(mode, values))
      } else if (!(await impactState.submit(values))) {
        return
      }
      message.success(`${meta.done}.`)
      setDecided({ caseId, type: mode.type, label: meta.done })
      setMode(null)
      form.reset(DEFAULT_VALUES)
      await onChanged?.()
    } catch (error) {
      const stale = error?.response?.status === 409
      message.error(stale
        ? 'Hồ sơ vừa thay đổi. Dữ liệu đã được tải lại, hãy kiểm tra rồi thao tác lại.'
        : getApiErrorMessage(error))
      if (stale) await onChanged?.()
    } finally {
      setUnlocking(false)
    }
  }

  const { status } = verificationCase
  const isResubmissionLocked = Boolean(verificationCase.resubmission_locked_at)
  const rejectionCount = Number(verificationCase.final_rejection_count || 0)
  const rejectionLimit = Number(verificationCase.rejection_limit || 3)
  const reasonRequired = mode?.type !== 'decision' || mode.action !== 'approved'
  const { facts, notes } = decisionImpactFacts(impactState.impact, { lifecycle: mode?.type === 'lifecycle' })
  const actions = [
    ...(status === 'in_review' ? Object.entries(DECISION_ACTIONS).map(([action, item]) => ({ type: 'decision', action, item })) : []),
    ...(status === 'approved' ? Object.entries(LIFECYCLE_ACTIONS).map(([action, item]) => ({ type: 'lifecycle', action, item })) : []),
    ...(isResubmissionLocked ? [{ type: 'unlock', action: 'unlock', item: UNLOCK_ACTION }] : []),
  ]

  return (
    <Panel
      title="2. Quyết định hồ sơ"
      actions={<Badge tone={statusTone(status)}>{verificationStatusMeta(status).label}</Badge>}
    >
      <div className="grid gap-3">
        {decided?.caseId === caseId && decided.type === 'decision' && <NextCase label={decided.label} nextCase={nextCase} />}
        <DecisionStatusNote verificationCase={verificationCase} isResubmissionLocked={isResubmissionLocked} />
        {rejectionCount > 0 && (
          <div className="flex items-center justify-between gap-3 text-[13px]">
            <span className="font-medium text-fg">Số quyết định từ chối cuối</span>
            <Badge tone={isResubmissionLocked ? 'danger' : 'warning'}>{`${rejectionCount}/${rejectionLimit}`}</Badge>
          </div>
        )}
        {actions.length > 0 && (
          <div className="grid grid-cols-2 gap-2">
            {actions.map(({ type, action, item }) => {
              const blocked = action === 'approved' && taxReview.blocksApproval
              return (
                <Button
                  key={action}
                  block
                  className={cx('whitespace-nowrap', item.wide && 'col-span-2')}
                  variant={item.variant}
                  danger={item.danger}
                  icon={item.icon}
                  disabled={blocked}
                  title={blocked ? taxReview.message : undefined}
                  onClick={() => openWorkflow(type, action)}
                >
                  {item.label}
                </Button>
              )
            })}
          </div>
        )}
        {verificationCase.decision_reason && (
          <p className="m-0 text-[13px] text-fg-muted">
            <strong className="text-fg">Lý do gần nhất:</strong> {verificationCase.decision_reason}
          </p>
        )}
      </div>

      <ActionDialog
        form={form}
        loading={impactState.submitting || unlocking}
        onCancel={close}
        onSubmit={submit}
        open={Boolean(mode)}
        submitDisabled={impactState.impact?.can_apply === false}
        submitLabel={meta?.label}
        target={[verificationCase.full_name || verificationCase.email, verificationCase.company?.name].filter(Boolean).join(' · ')}
        title={meta?.label || 'Xử lý xác thực'}
        tone={meta?.danger ? 'danger' : 'default'}
      >
        {needsTaxConfirm && (
          <>
            <Alert tone="warning" title={`${taxReview.message} Chỉ duyệt khi đã đối chiếu giấy tờ gốc.`} />
            <FormField
              name="tax_override"
              valueProp="checked"
              rules={{ validate: (value) => value || 'Xác nhận đã đối chiếu giấy tờ gốc trước khi duyệt.' }}
            >
              <Checkbox>Tôi đã đối chiếu giấy tờ gốc và chịu trách nhiệm duyệt thủ công</Checkbox>
            </FormField>
            {taxOverride && <ReasonField label="Căn cứ duyệt thủ công" maxLength={2000} name="tax_override_reason" />}
          </>
        )}
        <ReasonField
          label={reasonRequired ? 'Lý do' : 'Ghi chú (không bắt buộc)'}
          maxLength={2000}
          presets={CASE_DECISION_REASONS[mode?.action] || []}
          required={reasonRequired}
        />
        {mode?.type !== 'unlock' && (
          <ImpactFacts
            changed={impactState.changed}
            error={impactState.error}
            facts={facts}
            loading={impactState.loading}
            notes={notes}
            onRetry={impactState.reload}
          />
        )}
      </ActionDialog>
    </Panel>
  )
}
