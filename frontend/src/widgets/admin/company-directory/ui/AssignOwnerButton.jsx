import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { adminCompanyKeys, assignAdminCompanyOwner } from '@/entities/company/admin-company'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Button } from '@/shared/ui/core'
import ActionDialog from '@/shared/ui/confirm-action/ActionDialog'
import ReasonField from '@/shared/ui/confirm-action/ReasonField'

/** Chỉ định một NTD đã xác thực làm quản lý khi công ty chưa có quản lý hợp lệ. */
export default function AssignOwnerButton({ company, recruiter }) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const form = useAppForm({ defaultValues: { reason: '' } })
  const close = () => {
    setOpen(false)
    form.reset()
  }
  const assign = useMutation({
    mutationFn: ({ reason }) => assignAdminCompanyOwner(company.public_id, { recruiter: recruiter.public_id, reason: reason.trim() }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminCompanyKeys.detail(company.public_id) })
      message.success('Đã chỉ định quản lý công ty mới.')
      close()
    },
    onError: (error) => message.error(getApiErrorMessage(error, 'Không thể chỉ định quản lý công ty.')),
  })
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>Chỉ định quản lý</Button>
      <ActionDialog
        open={open}
        form={form}
        title="Chỉ định quản lý công ty"
        target={recruiter.account.full_name || recruiter.account.email}
        submitLabel="Chỉ định"
        loading={assign.isPending}
        onCancel={close}
        onSubmit={assign.mutate}
      >
        <p className="action-dialog__lead">Quản lý cũ (nếu có) chuyển thành thành viên. Quản lý mới sẽ duyệt các yêu cầu tham gia tiếp theo.</p>
        <ReasonField label="Lý do chỉ định quản lý công ty" placeholder="Ví dụ: owner cũ đã nghỉ việc, xác nhận qua email công ty" />
      </ActionDialog>
    </>
  )
}
