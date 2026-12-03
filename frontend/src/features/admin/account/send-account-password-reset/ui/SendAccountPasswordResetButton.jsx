import { KeyRoundIcon } from 'lucide-react'
import { useState } from 'react'
import {
  AccountVerificationSummary,
  sendAdminAccountPasswordReset,
} from '@/entities/account/admin-account'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import ActionDialog from '@/shared/ui/confirm-action/ActionDialog'
import ReasonField from '@/shared/ui/confirm-action/ReasonField'
import { Button, Tooltip } from '@/shared/ui/core'

const RESET_REASONS = [
  'Người dùng quên mật khẩu, đã xác minh qua email công ty',
  'Người dùng quên mật khẩu, đã xác minh qua số điện thoại',
]

export default function SendAccountPasswordResetButton({
  account,
  disabled = false,
  disabledReason = '',
  label = 'Gửi đặt lại mật khẩu',
  onSuccess,
  variant = 'secondary',
}) {
  const form = useAppForm({ defaultValues: { reason: '' } })
  const [open, setOpen] = useState(false)
  const [sending, setSending] = useState(false)

  const close = () => {
    if (sending) return
    setOpen(false)
    form.reset()
  }

  const submit = async (values) => {
    setSending(true)
    try {
      const result = await sendAdminAccountPasswordReset(account.public_id, { reason: values.reason.trim() })
      message.success('Đã xếp lịch gửi email đặt lại mật khẩu.')
      onSuccess?.(result)
      setOpen(false)
      form.reset()
    } catch (error) {
      message.error(getApiErrorMessage(error, 'Không thể gửi liên kết đặt lại mật khẩu.'))
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <Tooltip content={disabled ? disabledReason : 'Gửi link để người dùng tự đặt mật khẩu mới'}>
        <span className="inline-flex" tabIndex={disabled ? 0 : undefined}>
          <Button
            icon={variant === 'primary' ? <KeyRoundIcon aria-hidden /> : null}
            disabled={disabled}
            variant={variant}
            onClick={() => setOpen(true)}
          >
            {label}
          </Button>
        </span>
      </Tooltip>
      <ActionDialog
        form={form}
        loading={sending}
        onCancel={close}
        onSubmit={submit}
        open={open}
        size="lg"
        submitLabel="Gửi email đặt lại"
        target={account.email}
        title="Gửi liên kết đặt lại mật khẩu"
      >
        <AccountVerificationSummary account={account} />
        <p className="action-dialog__lead">
          Liên kết có thời hạn và chỉ dùng một lần. Mật khẩu hiện tại chưa bị thay đổi ở bước này.
        </p>
        <ReasonField
          description="Ghi kênh xác minh và thông tin đã đối chiếu với hồ sơ."
          label="Lý do gửi liên kết"
          presets={RESET_REASONS}
        />
      </ActionDialog>
    </>
  )
}
