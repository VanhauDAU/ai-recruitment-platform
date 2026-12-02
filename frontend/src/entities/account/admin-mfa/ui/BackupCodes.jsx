import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import { Button } from '@/shared/ui/core'
import './backup-codes.css'

/** Danh sách mã dự phòng chỉ hiện một lần, kèm nút sao chép. */
export default function BackupCodes({ codes, onDone }) {
  const copy = async () => {
    await navigator.clipboard?.writeText(codes.join('\n'))
    message.success(m.admin_mfa_backup_copied())
  }
  return (
    <div className="mfa-codes">
      <p className="mfa-codes__hint">{m.admin_mfa_backup_hint()}</p>
      <ul className="mfa-codes__list" aria-label={m.admin_mfa_backup_title()}>
        {codes.map((code) => <li key={code}>{code}</li>)}
      </ul>
      <div className="mfa-codes__row">
        <Button onClick={copy}>{m.admin_mfa_backup_copy()}</Button>
        {onDone && <Button variant="primary" onClick={onDone}>{m.admin_mfa_backup_done()}</Button>}
      </div>
    </div>
  )
}
