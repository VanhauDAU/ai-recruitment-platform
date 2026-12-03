import { useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { adminMfaKeys, BackupCodes, startAdminMfaEnrollment, verifyAdminMfa } from '@/entities/account/admin-mfa'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { Alert, Button, Field, Input, Skeleton } from '@/shared/ui/core'
import './admin-mfa.css'

function useQrDataUrl(text) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!text) return undefined
    let alive = true
    import('qrcode').then(({ toDataURL }) => toDataURL(text, { margin: 1, width: 352 })).then((value) => {
      if (alive) setUrl(value)
    })
    return () => { alive = false }
  }, [text])
  return url
}

/**
 * Bước hai của đăng nhập quản trị. `challenge`: `{ mfa_token, enrollment_required }` từ
 * `/auth/login/`. Đăng ký lần đầu: quét QR, nhập mã, lưu mã dự phòng rồi mới `onDone`.
 */
export default function AdminMfaChallenge({ challenge, onDone, onRestart }) {
  const [code, setCode] = useState('')
  const [backupCodes, setBackupCodes] = useState(null)
  const enrolling = challenge.enrollment_required
  const setup = useQuery({
    queryKey: adminMfaKeys.setup(challenge.mfa_token),
    queryFn: () => startAdminMfaEnrollment(challenge.mfa_token),
    enabled: enrolling,
    staleTime: Infinity,
    retry: false,
  })
  const qr = useQrDataUrl(setup.data?.otpauth_url)
  const verify = useMutation({
    mutationFn: () => verifyAdminMfa(challenge.mfa_token, code.trim()),
    onSuccess: (data) => {
      if (data.backup_codes?.length) setBackupCodes(data.backup_codes)
      else onDone()
    },
    onError: () => setCode(''),
  })
  const expired = verify.error?.response?.data?.mfa_token || setup.error?.response?.data?.mfa_token

  if (backupCodes) {
    return (
      <section className="amfa" aria-labelledby="amfa-title">
        <h2 id="amfa-title" className="text-lg font-semibold">{m.admin_mfa_backup_title()}</h2>
        <BackupCodes codes={backupCodes} onDone={onDone} />
      </section>
    )
  }

  return (
    <section className="amfa" aria-labelledby="amfa-title">
      <h2 id="amfa-title" className="text-lg font-semibold">
        {enrolling ? m.admin_mfa_enroll_title() : m.admin_mfa_title()}
      </h2>
      <p className="amfa__hint">{enrolling ? m.admin_mfa_enroll_hint() : m.admin_mfa_enter_code()}</p>
      {enrolling && (setup.data ? (
        <>
          {qr ? <img className="amfa__qr" src={qr} alt={m.admin_mfa_qr_alt()} /> : <Skeleton className="amfa__qr" />}
          <p className="amfa__hint">{m.admin_mfa_secret_label()}</p>
          <p className="amfa__secret">{setup.data.secret}</p>
        </>
      ) : !setup.isError && <Skeleton className="amfa__qr" />)}
      {(verify.isError || setup.isError) && (
        <Alert
          tone="danger"
          title={getApiErrorMessage(verify.error || setup.error, m.admin_mfa_failed())}
        />
      )}
      {expired ? (
        <Button variant="primary" onClick={onRestart}>{m.admin_mfa_back()}</Button>
      ) : (
        <form
          className="amfa"
          onSubmit={(event) => {
            event.preventDefault()
            if (code.trim()) verify.mutate()
          }}
        >
          <Field label={m.admin_mfa_code_label()}>
            <Input
              autoFocus
              autoComplete="one-time-code"
              inputMode={enrolling ? 'numeric' : 'text'}
              maxLength={20}
              placeholder={enrolling ? '123456' : m.admin_mfa_code_placeholder()}
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
          </Field>
          <div className="amfa__row">
            <Button variant="ghost" onClick={onRestart}>{m.admin_mfa_back()}</Button>
            <Button type="submit" variant="primary" loading={verify.isPending} disabled={!code.trim()}>
              {m.admin_mfa_submit()}
            </Button>
          </div>
        </form>
      )}
    </section>
  )
}
