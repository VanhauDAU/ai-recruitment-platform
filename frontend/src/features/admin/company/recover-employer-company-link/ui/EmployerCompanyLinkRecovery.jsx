import { useQueryClient } from '@tanstack/react-query'
import { UnlinkIcon } from 'lucide-react'
import { useState } from 'react'
import {
  adminAccountKeys,
  getEmployerCompanyUnlinkImpact,
  unlinkEmployerCompany,
} from '@/entities/account/admin-account'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { useAppForm } from '@/shared/lib/forms'
import { toast } from '@/shared/lib/toast'
import ActionDialog from '@/shared/ui/confirm-action/ActionDialog'
import ImpactFacts from '@/shared/ui/confirm-action/ImpactFacts'
import ReasonField from '@/shared/ui/confirm-action/ReasonField'
import useImpactConfirmation from '@/shared/ui/confirm-action/use-impact-confirmation'
import { Alert, Button } from '@/shared/ui/core'

const BLOCKER_LABELS = {
  COMPANY_OWNER_WITH_MEMBERS: 'Là quản lý công ty còn thành viên khác: chuyển quyền quản lý trước',
  ACTIVE_JOBS_EXIST: 'Còn tin đang tuyển: đóng các tin trước',
  OPEN_CAMPAIGNS_EXIST: 'Còn chiến dịch chưa kết thúc: hoàn tất hoặc hủy trước',
  HANDOVER_REQUIRED: m.admin_company_unlink_handover_required(),
}

const WITHDRAWAL_LABELS = {
  VERIFICATION_CASE: 'Hồ sơ xác thực, kể cả đã duyệt (về trạng thái nháp)',
  VERIFICATION_DOCUMENTS: 'Giấy tờ xác thực của công ty này',
  COMPANY_UPDATE_REQUESTS: 'Yêu cầu cập nhật công ty đang chờ (bị hủy)',
}

const UNLINK_REASONS = [
  'Nhà tuyển dụng xác nhận đã chọn nhầm công ty',
  'Công ty xác nhận người này không thuộc doanh nghiệp',
]

export default function EmployerCompanyLinkRecovery({ publicId, company }) {
  const queryClient = useQueryClient()
  const form = useAppForm({ defaultValues: { reason: '' } })
  const [open, setOpen] = useState(false)
  const impactState = useImpactConfirmation({
    open,
    preview: (values) => getEmployerCompanyUnlinkImpact(publicId, values?.reason || ''),
    confirm: (impact, values) => unlinkEmployerCompany(publicId, values.reason, impact.impact_token),
  })

  if (!company) return null
  const close = () => {
    if (impactState.submitting) return
    setOpen(false)
    form.reset()
  }
  const submit = async (values) => {
    try {
      if (!(await impactState.submit(values))) return
      toast.success('Đã gỡ liên kết công ty. Nhà tuyển dụng có thể chọn lại công ty.')
      setOpen(false)
      form.reset()
      await queryClient.invalidateQueries({ queryKey: adminAccountKeys.all })
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Liên kết đã thay đổi. Vui lòng kiểm tra lại.'))
    }
  }
  const impact = impactState.impact
  const notes = (impact?.withdrawals || []).map((code) => `Tự rút: ${WITHDRAWAL_LABELS[code] || code}`)
  if (impact?.resource_resolution === 'handover_to_owner' && impact.default_receiver_name) {
    notes.unshift(m.admin_company_unlink_auto_handover({ name: impact.default_receiver_name }))
  } else if (impact?.resource_resolution === 'close_open') {
    notes.unshift(m.admin_company_unlink_auto_close())
  }
  if (impact?.counts.active_compliance_holds) {
    notes.push('Compliance hold vẫn giữ trên tài khoản cho đến khi được duyệt xác thực lại')
  }
  const facts = impact ? [
    { label: m.admin_company_unlink_total_jobs(), value: impact.counts.company_jobs ?? 0 },
    { label: 'Tin đang tuyển', value: impact.counts.active_jobs },
    { label: 'Chiến dịch chưa kết thúc', value: impact.counts.open_campaigns },
    { label: 'Thành viên khác', value: impact.counts.other_members, tone: impact.blockers?.includes('COMPANY_OWNER_WITH_MEMBERS') ? 'danger' : undefined },
  ] : []

  return (
    <>
      <Alert
        tone="warning"
        title="Gỡ khỏi công ty"
        action={<Button danger size="sm" icon={<UnlinkIcon aria-hidden />} onClick={() => setOpen(true)}>Gỡ liên kết</Button>}
      >
        {m.admin_company_unlink_summary()}
      </Alert>
      <ActionDialog
        form={form}
        loading={impactState.submitting}
        onCancel={close}
        onSubmit={submit}
        open={open}
        submitDisabled={impact?.can_apply === false}
        submitLabel="Gỡ liên kết"
        target={company.name}
        title="Gỡ liên kết công ty"
        tone="danger"
      >
        <p className="action-dialog__lead">Thao tác được ghi nhật ký; không xóa công ty hay dữ liệu lịch sử.</p>
        <ImpactFacts
          blockers={(impact?.blockers || []).map((code) => BLOCKER_LABELS[code] || code)}
          changed={impactState.changed}
          error={impactState.error}
          facts={facts}
          loading={impactState.loading}
          notes={notes}
          onRetry={impactState.reload}
        />
        <ReasonField label="Lý do xử lý" presets={UNLINK_REASONS} />
      </ActionDialog>
    </>
  )
}
