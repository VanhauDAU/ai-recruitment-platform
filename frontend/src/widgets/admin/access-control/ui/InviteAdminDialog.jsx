import { useMutation } from '@tanstack/react-query'
import { UserPlus } from 'lucide-react'
import { useState } from 'react'
import { createAdminInvitation } from '@/entities/account/admin-account'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import { Alert, Button, Dialog, Field, Input, Textarea } from '@/shared/ui/core'

const EMPTY = { email: '', full_name: '', reason: '' }

/** Nút + hộp thoại mời quản trị viên mới (superuser). */
export default function InviteAdminDialog({ defaultOpen = false, onInvited }) {
  const [open, setOpen] = useState(defaultOpen)
  const [form, setForm] = useState(EMPTY)
  const invite = useMutation({
    mutationFn: () => createAdminInvitation({
      email: form.email.trim(),
      full_name: form.full_name.trim(),
      reason: form.reason.trim(),
    }),
    onSuccess: () => {
      message.success(m.admin_access_invite_sent({ email: form.email.trim() }))
      setForm(EMPTY)
      setOpen(false)
      onInvited?.()
    },
  })
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))
  const ready = form.email.trim() && form.full_name.trim() && form.reason.trim()

  return (
    <>
      <Button size="sm" variant="primary" icon={<UserPlus aria-hidden />} onClick={() => setOpen(true)}>
        {m.admin_access_invite()}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        size="sm"
        dismissible={!invite.isPending}
        title={m.admin_access_invite()}
        description={m.admin_access_invite_hint()}
        footer={(
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>{m.admin_mfa_cancel()}</Button>
            <Button variant="primary" loading={invite.isPending} disabled={!ready} onClick={() => invite.mutate()}>
              {m.admin_access_invite_send()}
            </Button>
          </>
        )}
      >
        <div className="grid gap-3">
          {invite.isError && <Alert tone="danger" title={getApiErrorMessage(invite.error, m.admin_access_action_failed())} />}
          <Field label={m.admin_access_invite_email()} required>
            <Input type="email" autoComplete="off" value={form.email} onChange={set('email')} />
          </Field>
          <Field label={m.admin_access_invite_name()} required>
            <Input maxLength={150} value={form.full_name} onChange={set('full_name')} />
          </Field>
          <Field label={m.admin_access_invite_reason()} required>
            <Textarea maxLength={500} value={form.reason} onChange={set('reason')} />
          </Field>
        </div>
      </Dialog>
    </>
  )
}
