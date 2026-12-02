import { m } from '@/shared/config/i18n'
import { Badge } from '@/shared/ui/core'
import { DOCUMENT_STATUS } from '../model/document-status'

/** Nhãn trạng thái của một tệp (`scope="document"`) hoặc cả bộ hồ sơ (`scope="set"`). */
export default function DocumentStatusBadge({ status, scope = 'document' }) {
  const meta = DOCUMENT_STATUS[status]
  if (!meta) return <Badge>{m.employer_account_docs_not_updated()}</Badge>
  return <Badge tone={meta.tone}>{(scope === 'set' && meta.setLabel) ? meta.setLabel() : meta.label()}</Badge>
}
