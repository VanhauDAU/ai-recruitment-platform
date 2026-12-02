import { useMutation, useQueryClient } from '@tanstack/react-query'
import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { revokePortalSessions, securityAlertKeys } from '@/entities/system/security-alert'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import { Button, Dialog, Field, Input, Select } from '@/shared/ui/core'
import { PORTAL_OPTIONS } from './portal-options'

/** Kill switch: đăng xuất mọi tài khoản của một cổng (cần xác thực lại TOTP). */
export default function PortalKillSwitch() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [portal, setPortal] = useState('candidate')
  const [reason, setReason] = useState('')
  const kill = useMutation({
    mutationFn: () => revokePortalSessions(portal, reason.trim()),
    onSuccess: (result) => {
      message.success(m.admin_sessions_kill_done({ accounts: result.accounts, sessions: result.sessions }))
      setOpen(false)
      setReason('')
      queryClient.invalidateQueries({ queryKey: securityAlertKeys.sessions })
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.admin_sessions_failed())),
  })
  return (
    <>
      <Button size="sm" danger icon={<LogOut aria-hidden />} onClick={() => setOpen(true)}>{m.admin_sessions_kill()}</Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        size="sm"
        dismissible={!kill.isPending}
        title={m.admin_sessions_kill()}
        description={m.admin_sessions_kill_hint()}
        footer={(
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>{m.admin_mfa_cancel()}</Button>
            <Button danger variant="primary" loading={kill.isPending} disabled={!reason.trim()} onClick={() => kill.mutate()}>
              {m.admin_sessions_kill()}
            </Button>
          </>
        )}
      >
        <div className="grid gap-3">
          <Field label={m.admin_sessions_kill_portal()}>
            <Select value={portal} options={PORTAL_OPTIONS.filter((item) => item.value)} onChange={setPortal} />
          </Field>
          <Field label={m.admin_sessions_kill_reason()}>
            <Input maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
          </Field>
        </div>
      </Dialog>
    </>
  )
}
