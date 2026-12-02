import { useEffect, useRef, useState } from 'react'
import { reauthenticateAdmin } from '@/entities/account/admin-mfa'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { setStepUpHandler } from '@/shared/api/step-up'
import { m } from '@/shared/config/i18n'
import { Alert, Button, Dialog, Field, Input } from '@/shared/ui/core'
import './admin-mfa.css'

/**
 * Gắn một lần trong khung cổng quản trị: thao tác nhạy cảm bị 403 `mfa_reauth_required` sẽ
 * mở hộp nhập mã TOTP, xác thực lại rồi client tự gửi lại request ban đầu.
 */
export default function AdminReauthGate() {
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const resolver = useRef(null)

  useEffect(() => setStepUpHandler(() => new Promise((resolve) => {
    resolver.current = resolve
    setCode('')
    setError('')
    setOpen(true)
  })), [])

  const finish = (result) => {
    setOpen(false)
    resolver.current?.(result)
    resolver.current = null
  }

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await reauthenticateAdmin(code.trim())
      finish(true)
    } catch (err) {
      setCode('')
      setError(getApiErrorMessage(err, m.admin_mfa_failed()))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={() => finish(false)}
      size="sm"
      dismissible={!busy}
      title={m.admin_mfa_reauth_title()}
      description={m.admin_mfa_reauth_hint()}
    >
      <form className="amfa" onSubmit={submit}>
        {error && <Alert tone="danger" title={error} />}
        <Field label={m.admin_mfa_code_label()}>
          <Input
            autoFocus
            autoComplete="one-time-code"
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
        </Field>
        <div className="amfa__row">
          <Button variant="ghost" onClick={() => finish(false)} disabled={busy}>{m.admin_mfa_cancel()}</Button>
          <Button type="submit" variant="primary" loading={busy} disabled={code.trim().length !== 6}>
            {m.admin_mfa_submit()}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
