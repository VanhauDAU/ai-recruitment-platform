import { MailIcon } from 'lucide-react'
import { useState } from 'react'
import { Button, Tooltip } from '@/shared/ui/core'
import IdentityRecoveryModal from './IdentityRecoveryModal'

export default function ChangeAccountEmailButton({
  account,
  disabled = false,
  disabledReason = '',
  onSuccess,
  variant = 'secondary',
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Tooltip content={disabled ? disabledReason : 'Khôi phục email đăng nhập'}>
        <span className="inline-flex" tabIndex={disabled ? 0 : undefined}>
          <Button
            variant={variant}
            size={variant === 'link' ? 'sm' : 'md'}
            icon={variant === 'link' ? null : <MailIcon aria-hidden />}
            disabled={disabled}
            onClick={() => setOpen(true)}
          >
            Đổi email đăng nhập
          </Button>
        </span>
      </Tooltip>
      <IdentityRecoveryModal
        account={account}
        open={open}
        onSuccess={onSuccess}
        onClose={() => setOpen(false)}
      />
    </>
  )
}
