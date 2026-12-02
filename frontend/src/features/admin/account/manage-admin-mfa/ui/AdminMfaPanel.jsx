import { useMutation, useQuery } from '@tanstack/react-query'
import { ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { adminMfaKeys, BackupCodes, getAdminMfaStatus, regenerateAdminBackupCodes } from '@/entities/account/admin-mfa'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { Alert, Badge, Button, Field, Input } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

/** Trạng thái TOTP của chính admin + tạo lại mã dự phòng. */
export default function AdminMfaPanel() {
  const status = useQuery({ queryKey: adminMfaKeys.status, queryFn: ({ signal }) => getAdminMfaStatus({ signal }) })
  const [code, setCode] = useState('')
  const regenerate = useMutation({ mutationFn: () => regenerateAdminBackupCodes(code.trim()), onSettled: () => setCode('') })
  const data = status.data
  return (
    <Panel title={m.admin_mfa_title()}>
      {data && (
        <p className="mb-3 flex items-center gap-2">
          <ShieldCheck aria-hidden />
          {data.enabled
            ? <Badge tone="success">{m.admin_mfa_status_on({ count: data.backup_codes_remaining })}</Badge>
            : <Badge tone="warning">{m.admin_mfa_status_off()}</Badge>}
        </p>
      )}
      {regenerate.data ? (
        <BackupCodes codes={regenerate.data} />
      ) : data?.enabled && (
        <form
          className="grid gap-3 sm:max-w-sm"
          onSubmit={(event) => {
            event.preventDefault()
            regenerate.mutate()
          }}
        >
          {regenerate.isError && <Alert tone="danger" title={getApiErrorMessage(regenerate.error, m.admin_mfa_failed())} />}
          <Field label={m.admin_mfa_regenerate()} description={m.admin_mfa_regenerate_hint()}>
            <Input inputMode="numeric" maxLength={6} autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value)} />
          </Field>
          <div>
            <Button type="submit" loading={regenerate.isPending} disabled={code.trim().length !== 6}>
              {m.admin_mfa_regenerate()}
            </Button>
          </div>
        </form>
      )}
    </Panel>
  )
}
