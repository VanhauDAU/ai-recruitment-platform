import { DownloadIcon, FileOutputIcon, Trash2Icon } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  cancelDataRequest,
  dataRequestKeys,
  fetchDataExport,
  listMyDataRequests,
  submitDataRequest,
} from '@/entities/account/data-request'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { triggerBlobDownload } from '@/shared/lib/download-blob'
import { message } from '@/shared/lib/toast'
import { Badge, Button, Dialog, Field, QueryState, SkeletonText, Textarea } from '@/shared/ui/core'

const STATUS_TONES = { pending: 'warning', completed: 'success', rejected: 'danger', cancelled: 'neutral' }

function RightCard({ icon, title, description, children }) {
  return (
    <div className="ds-native flex flex-col gap-3 rounded-lg border border-line p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-lg text-fg-faint">{icon}</span>
        <div className="min-w-0">
          <h4 className="text-sm font-semibold text-fg">{title}</h4>
          <p className="mt-1 text-sm leading-6 text-fg-subtle">{description}</p>
        </div>
      </div>
      <div className="mt-auto">{children}</div>
    </div>
  )
}

/**
 * Quyền xuất dữ liệu và xóa tài khoản (Luật 91/2025/QH15) — dùng ở cả cổng ứng viên và NTD.
 * `heading={false}` khi nơi dùng đã đặt tiêu đề cho khối.
 */
export default function DataRequestsPanel({ heading = true }) {
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: dataRequestKeys.mine, queryFn: listMyDataRequests })
  const requests = Array.isArray(query.data) ? query.data : []
  const [erasureOpen, setErasureOpen] = useState(false)
  const [note, setNote] = useState('')
  const refresh = () => queryClient.invalidateQueries({ queryKey: dataRequestKeys.mine })
  const isPending = (kind) => requests.some((item) => item.kind === kind && item.status === 'pending')

  const submit = useMutation({
    mutationFn: submitDataRequest,
    onSuccess: () => {
      message.success(m.privacy_request_sent())
      setErasureOpen(false)
      setNote('')
      refresh()
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.privacy_request_failed())),
  })
  const cancel = useMutation({
    mutationFn: cancelDataRequest,
    onSuccess: () => { message.success(m.privacy_history_cancelled()); refresh() },
    onError: (error) => message.error(getApiErrorMessage(error, m.privacy_cancel_failed())),
  })
  const download = useMutation({
    mutationFn: async (publicId) => {
      triggerBlobDownload(await fetchDataExport(publicId), `procv-data-${publicId}.json`)
    },
    onError: () => message.error(m.privacy_download_failed()),
  })

  return (
    <section className="flex max-w-3xl flex-col gap-4">
      {heading && (
        <div>
          <h3 className="text-base font-semibold text-fg">{m.privacy_requests_title()}</h3>
          <p className="text-sm text-fg-subtle">{m.privacy_requests_subtitle()}</p>
        </div>
      )}
      <QueryState query={query} skeleton={<SkeletonText lines={4} />} isEmpty={() => false}>
        <div className="grid gap-3 sm:grid-cols-2">
          <RightCard icon={<FileOutputIcon aria-hidden />} title={m.privacy_export_title()} description={m.privacy_export_desc()}>
            <Button
              block
              disabled={isPending('export')}
              loading={submit.isPending && submit.variables?.kind === 'export'}
              onClick={() => submit.mutate({ kind: 'export' })}
            >
              {isPending('export') ? m.privacy_pending() : m.privacy_export_action()}
            </Button>
          </RightCard>
          <RightCard icon={<Trash2Icon aria-hidden />} title={m.privacy_erasure_title()} description={m.privacy_erasure_desc()}>
            <Button block danger disabled={isPending('erasure')} onClick={() => setErasureOpen(true)}>
              {isPending('erasure') ? m.privacy_pending() : m.privacy_erasure_action()}
            </Button>
          </RightCard>
        </div>

        {requests.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold text-fg">{m.privacy_history_title()}</h4>
            <ul className="mt-2 flex flex-col divide-y divide-line rounded-lg border border-line">
              {requests.map((item) => {
                const exportReady = item.export_available_until && new Date(item.export_available_until) > new Date()
                return (
                  <li key={item.public_id} className="flex flex-col gap-2 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 font-medium text-fg">
                        {item.kind_label}
                        <Badge tone={STATUS_TONES[item.status] || 'neutral'}>{item.status_label}</Badge>
                      </div>
                      <p className="text-fg-subtle">
                        {m.privacy_history_sent_at({ time: formatDateTime(item.created_at) })}
                        {exportReady && ` · ${m.privacy_history_available_until({ time: formatDateTime(item.export_available_until) })}`}
                      </p>
                      {item.resolution_note && <p className="text-fg-muted">{m.privacy_history_response({ note: item.resolution_note })}</p>}
                    </div>
                    {exportReady && (
                      <Button size="sm" variant="primary" icon={<DownloadIcon aria-hidden />} loading={download.isPending} onClick={() => download.mutate(item.public_id)}>
                        {m.privacy_history_download()}
                      </Button>
                    )}
                    {item.status === 'pending' && (
                      <Button size="sm" loading={cancel.isPending} onClick={() => cancel.mutate(item.public_id)}>
                        {m.privacy_history_cancel()}
                      </Button>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </QueryState>

      <Dialog
        open={erasureOpen}
        onClose={() => setErasureOpen(false)}
        dismissible={!submit.isPending}
        title={m.privacy_erasure_confirm_title()}
        description={m.privacy_erasure_confirm_body()}
        footer={(
          <>
            <Button onClick={() => setErasureOpen(false)} disabled={submit.isPending}>{m.common_action_cancel()}</Button>
            <Button danger variant="primary" loading={submit.isPending} onClick={() => submit.mutate({ kind: 'erasure', note })}>
              {m.privacy_erasure_submit()}
            </Button>
          </>
        )}
      >
        <Field label={m.privacy_erasure_note_label()} optional>
          <Textarea rows={3} maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
      </Dialog>
    </section>
  )
}
