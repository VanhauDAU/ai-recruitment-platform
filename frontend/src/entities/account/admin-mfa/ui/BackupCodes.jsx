import { Copy, Download } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { triggerBlobDownload } from '@/shared/lib/download-blob'
import { message } from '@/shared/lib/toast'
import { Button } from '@/shared/ui/core'
import './backup-codes.css'

function backupCodesFile(codes) {
  const created = new Date().toISOString().slice(0, 10)
  const lines = [m.admin_mfa_backup_file_title(), m.admin_mfa_backup_file_note({ date: created }), '', ...codes, '']
  return new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
}

/** Danh sách mã dự phòng chỉ hiện một lần, kèm sao chép và tải tệp .txt. */
export default function BackupCodes({ codes, onDone }) {
  const copy = async () => {
    await navigator.clipboard?.writeText(codes.join('\n'))
    message.success(m.admin_mfa_backup_copied())
  }
  const download = () => triggerBlobDownload(backupCodesFile(codes), 'procv-admin-backup-codes.txt')
  return (
    <div className="mfa-codes">
      <p className="mfa-codes__hint">{m.admin_mfa_backup_hint()}</p>
      <ul className="mfa-codes__list" aria-label={m.admin_mfa_backup_title()}>
        {codes.map((code) => <li key={code}>{code}</li>)}
      </ul>
      <div className="mfa-codes__row">
        <Button icon={<Copy aria-hidden />} onClick={copy}>{m.admin_mfa_backup_copy()}</Button>
        <Button icon={<Download aria-hidden />} onClick={download}>{m.admin_mfa_backup_download()}</Button>
        {onDone && <Button variant="primary" onClick={onDone}>{m.admin_mfa_backup_done()}</Button>}
      </div>
    </div>
  )
}
