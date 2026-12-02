import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { resendAdminInvitation, revokeAdminInvitation } from '@/entities/account/admin-account'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import { Button, Dialog, Field, Input } from '@/shared/ui/core'

/** Gửi lại / thu hồi lời mời ngay trên dòng của người được mời. Thu hồi xóa luôn tài khoản chờ. */
export default function InvitationActions({ account, onChanged }) {
  const invitation = account.invitation
  const [revoking, setRevoking] = useState(false)
  const [reason, setReason] = useState('')
  const onError = (error) => message.error(getApiErrorMessage(error, m.admin_access_action_failed()))
  const resend = useMutation({
    mutationFn: () => resendAdminInvitation(invitation.public_id),
    onSuccess: () => {
      message.success(m.admin_access_resent())
      onChanged?.()
    },
    onError,
  })
  const revoke = useMutation({
    mutationFn: () => revokeAdminInvitation(invitation.public_id, reason.trim()),
    onSuccess: () => {
      message.success(m.admin_access_revoked())
      setRevoking(false)
      onChanged?.()
    },
    onError,
  })

  return (
    <>
      <Button size="sm" variant="ghost" loading={resend.isPending} onClick={() => resend.mutate()}>{m.admin_access_resend()}</Button>
      {invitation.status === 'pending' && (
        <Button size="sm" variant="ghost" danger onClick={() => setRevoking(true)}>{m.admin_access_revoke()}</Button>
      )}
      <Dialog
        open={revoking}
        onClose={() => setRevoking(false)}
        size="sm"
        dismissible={!revoke.isPending}
        title={m.admin_access_revoke_title()}
        description={m.admin_access_revoke_confirm({ email: account.email })}
        footer={(
          <>
            <Button variant="ghost" onClick={() => setRevoking(false)}>{m.admin_mfa_cancel()}</Button>
            <Button danger variant="primary" loading={revoke.isPending} disabled={!reason.trim()} onClick={() => revoke.mutate()}>
              {m.admin_access_revoke()}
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
