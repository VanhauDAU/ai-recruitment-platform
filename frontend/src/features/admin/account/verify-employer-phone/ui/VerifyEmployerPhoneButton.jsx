import { useMutation, useQueryClient } from '@tanstack/react-query'
import { PhoneIcon } from 'lucide-react'
import { useState } from 'react'
import { adminAccountKeys, verifyAdminEmployerPhone } from '@/entities/account/admin-account'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { useAppForm } from '@/shared/lib/forms'
import { isVietnameseMobile } from '@/shared/lib/phone'
import { toast } from '@/shared/lib/toast'
import ActionDialog from '@/shared/ui/confirm-action/ActionDialog'
import ReasonField from '@/shared/ui/confirm-action/ReasonField'
import { Button, FormField, Input } from '@/shared/ui/core'

/** Admin ghi nhận SĐT NTD đã xác minh sau khi tự gọi xác nhận chủ tài khoản (ADR-0040). */
export default function VerifyEmployerPhoneButton({ account, defaultPhone = '' }) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const form = useAppForm({ defaultValues: { phone: defaultPhone, reason: '' } })
  const mutation = useMutation({
    mutationFn: ({ phone, reason }) => verifyAdminEmployerPhone(account.public_id, { phone: phone.trim(), reason: reason.trim() }),
    onSuccess: (detail) => {
      queryClient.setQueryData(adminAccountKeys.detail(account.public_id), detail)
      queryClient.invalidateQueries({ queryKey: adminAccountKeys.all })
      toast.success(m.admin_recruiter_phone_verified_toast())
      setOpen(false)
      form.reset({ phone: defaultPhone, reason: '' })
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.admin_recruiter_phone_verify_failed())),
  })

  const close = () => {
    if (mutation.isPending) return
    setOpen(false)
    form.reset({ phone: defaultPhone, reason: '' })
  }

  return (
    <>
      <Button size="sm" icon={<PhoneIcon aria-hidden />} onClick={() => setOpen(true)}>
        {m.admin_recruiter_phone_verify_action()}
      </Button>
      <ActionDialog
        form={form}
        loading={mutation.isPending}
        onCancel={close}
        onSubmit={(values) => mutation.mutate(values)}
        open={open}
        submitLabel={m.admin_recruiter_phone_verify_submit()}
        target={account.email}
        title={m.admin_recruiter_phone_verify_title()}
      >
        <p className="action-dialog__lead">{m.admin_recruiter_phone_verify_lead()}</p>
        <FormField
          name="phone"
          label={m.admin_recruiter_phone()}
          rules={{
            required: m.admin_recruiter_phone_required(),
            validate: (value) => isVietnameseMobile(value) || m.admin_recruiter_phone_invalid(),
          }}
        >
          <Input inputMode="tel" autoComplete="off" placeholder="0912 345 678" />
        </FormField>
        <ReasonField
          label={m.admin_recruiter_phone_verify_reason()}
          presets={[m.admin_recruiter_phone_verify_reason_called()]}
        />
      </ActionDialog>
    </>
  )
}
