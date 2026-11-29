import { useQuery } from '@tanstack/react-query'
import { Form } from 'antd'
import {
  dataRequestKeys,
  getAdminDataRequestDetail,
} from '@/entities/account/data-request'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { getIntlLocale, m } from '@/shared/config/i18n'
import ActionDialog from '@/shared/ui/confirm-action/ActionDialog'
import ImpactFacts from '@/shared/ui/confirm-action/ImpactFacts'
import ReasonField from '@/shared/ui/confirm-action/ReasonField'
import { decisionPresets } from '../model/data-request-filters'

const formatNumber = (value) => Number(value ?? 0).toLocaleString(getIntlLocale())

function dialogMeta(action, kind) {
  if (action === 'reject') {
    return {
      title: m.admin_privacy_dialog_reject_title(),
      submitLabel: m.admin_privacy_dialog_reject_submit(),
      tone: 'danger',
      required: true,
      label: m.admin_privacy_reject_note(),
      placeholder: m.admin_privacy_dialog_reject_note_placeholder(),
    }
  }
  if (kind === 'erasure') {
    return {
      title: m.admin_privacy_dialog_complete_erasure_title(),
      submitLabel: m.admin_privacy_dialog_complete_erasure_submit(),
      tone: 'danger',
      required: false,
      label: m.admin_privacy_dialog_complete_note_label(),
      placeholder: m.admin_privacy_dialog_complete_note_placeholder(),
    }
  }
  return {
    title: m.admin_privacy_dialog_complete_export_title(),
    submitLabel: m.admin_privacy_dialog_complete_export_submit(),
    tone: 'default',
    required: false,
    label: m.admin_privacy_dialog_complete_note_label(),
    placeholder: m.admin_privacy_dialog_complete_note_placeholder(),
  }
}

function buildImpactData(action, row, detail) {
  const account = detail?.account_detail || row.account
  const footprint = detail?.footprint || {}
  const blockers = detail?.blockers || []

  if (action === 'reject') {
    return {
      facts: [
        { label: m.admin_privacy_impact_account(), value: `${account.email} (${account.public_id})` },
        { label: m.admin_privacy_impact_reject_result(), value: m.admin_privacy_impact_reject_kept(), tone: 'success' },
      ],
      notes: [m.admin_privacy_reject_note()],
      blockers: [],
    }
  }

  if (row.kind === 'export') {
    return {
      facts: [
        { label: m.admin_privacy_impact_account(), value: `${account.email} (${account.public_id})` },
        { label: m.admin_privacy_impact_export_window(), value: m.admin_privacy_impact_export_7days(), tone: 'success' },
      ],
      notes: [m.admin_privacy_complete_export_desc()],
      blockers: [],
    }
  }

  const facts = [
    { label: m.admin_privacy_impact_account(), value: `${account.email} (${account.public_id})`, tone: 'danger' },
  ]
  if (detail) {
    facts.push({
      label: m.admin_privacy_impact_sessions(),
      value: formatNumber(footprint.active_session_count),
      tone: 'warning',
    })
    if (account.role !== 'employer') {
      facts.push({
        label: m.admin_privacy_impact_cvs(),
        value: formatNumber(footprint.cv_count),
        tone: footprint.cv_count > 0 ? 'danger' : 'default',
      })
      facts.push({
        label: m.admin_privacy_impact_apps(),
        value: formatNumber(footprint.application_count),
      })
    }
    facts.push({
      label: m.admin_privacy_impact_messages(),
      value: formatNumber(footprint.message_count),
      tone: footprint.message_count > 0 ? 'warning' : 'default',
    })
  }

  return {
    facts,
    notes: [m.admin_privacy_complete_erasure_desc()],
    blockers,
  }
}

/** Hộp thoại xử lý hoàn tất / từ chối yêu cầu dữ liệu cá nhân theo chuẩn ActionDialog. */
export default function DataRequestDecisionDialog({
  decision,
  loading = false,
  onCancel,
  onSubmit,
}) {
  const [form] = Form.useForm()
  const open = Boolean(decision?.open && decision?.row)
  const row = decision?.row
  const action = decision?.action || 'complete'
  const meta = dialogMeta(action, row?.kind)

  const detailQuery = useQuery({
    queryKey: dataRequestKeys.adminDetail(row?.public_id),
    queryFn: ({ signal }) => getAdminDataRequestDetail(row.public_id, { signal }),
    enabled: open && Boolean(row?.public_id),
  })

  const impact = row ? buildImpactData(action, row, detailQuery.data) : { facts: [], notes: [], blockers: [] }
  const blocked = action === 'complete' && impact.blockers.length > 0

  async function handleSubmit() {
    let values
    try {
      values = await form.validateFields()
    } catch {
      return
    }
    onSubmit({
      action,
      row,
      note: values.note?.trim() || '',
    })
  }

  function handleClose() {
    if (loading) return
    form.resetFields()
    onCancel()
  }

  return (
    <ActionDialog
      loading={loading}
      onCancel={handleClose}
      onSubmit={handleSubmit}
      open={open}
      submitDisabled={blocked}
      submitLabel={meta.submitLabel}
      target={row ? `${row.public_id} · ${row.account.email} · ${row.kind_label}` : undefined}
      title={meta.title}
      tone={meta.tone}
      width={600}
    >
      <ImpactFacts
        blockers={impact.blockers}
        error={detailQuery.isError ? getApiErrorMessage(detailQuery.error) : ''}
        facts={detailQuery.isError && !detailQuery.data ? [] : impact.facts}
        heading={m.admin_privacy_impact_heading()}
        loading={detailQuery.isLoading && !detailQuery.data}
        notes={impact.notes}
        onRetry={() => detailQuery.refetch()}
      />

      <Form form={form} initialValues={{ note: '' }} layout="vertical" preserve={false}>
        <ReasonField
          label={meta.label}
          maxLength={1000}
          name="note"
          placeholder={meta.placeholder}
          presets={row ? decisionPresets(action, row.kind) : []}
          required={meta.required}
          rows={3}
        />
      </Form>
    </ActionDialog>
  )
}
