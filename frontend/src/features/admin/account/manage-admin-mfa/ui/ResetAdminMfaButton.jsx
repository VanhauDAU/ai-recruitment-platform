import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { resetAdminMfa } from '@/entities/account/admin-mfa'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import { Button, Dialog, Field, Input } from '@/shared/ui/core'

/** Superuser đặt lại TOTP cho một admin (mất điện thoại), kèm lý do. */
export default function ResetAdminMfaButton({ account, invalidateKey }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const queryClient = useQueryClient()
  const reset = useMutation({
    mutationFn: () => resetAdminMfa(account.public_id, reason.trim()),
    onSuccess: () => {
      message.success(m.admin_mfa_reset_done())
      setOpen(false)
      setReason('')
      if (invalidateKey) queryClient.invalidateQueries({ queryKey: invalidateKey })
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.admin_mfa_failed())),
  })
  return (
    <>
      <Button size="sm" variant="ghost" danger onClick={() => setOpen(true)}>{m.admin_mfa_reset()}</Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        size="sm"
        dismissible={!reset.isPending}
        title={m.admin_mfa_reset()}
        description={m.admin_mfa_reset_confirm({ email: account.email })}
        footer={(
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>{m.admin_mfa_cancel()}</Button>
            <Button danger variant="primary" loading={reset.isPending} disabled={!reason.trim()} onClick={() => reset.mutate()}>
              {m.admin_mfa_reset()}
            </Button>
          </>
        )}
      >
        <Field label={m.admin_mfa_reset_reason()}>
          <Input maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
        </Field>
      </Dialog>
    </>
  )
}
