import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { applicationKeys, getCandidateBlocks, liftCandidateBlock } from '@/entities/application/application'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { toast } from '@/shared/lib/toast'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { Badge, Button, EmptyState, Pagination, QueryState, SkeletonText } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import { Panel, Toolbar } from '@/shared/ui/layout'

const PAGE_SIZE = 20
const EXPORT_COLUMNS = [
  { key: 'candidate_name', label: m.employer_workspace_app_candidate() },
  { key: 'candidate_email', label: m.employer_workspace_csv_email() },
  { key: 'reason_label', label: m.employer_workspace_block_reason() },
  { key: 'source_job_title', label: m.employer_workspace_csv_source_job() },
  { key: 'note', label: m.employer_workspace_csv_note() },
  { key: 'blocked_by_name', label: m.employer_workspace_blocklist_csv_blocked_by() },
  { key: 'created_at', label: m.employer_workspace_blocklist_csv_blocked_at() },
  {
    label: m.employer_workspace_csv_expires(),
    value: (block) => block.expires_at || m.employer_workspace_blocklist_no_expiry(),
  },
]

/** Ứng viên công ty đang chặn: lý do, người chặn, thời hạn; gỡ chặn sau khi xác nhận. */
export default function CandidateBlockList() {
  const [page, setPage] = useState(1)
  const queryClient = useQueryClient()
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const query = useQuery({
    queryKey: applicationKeys.candidateBlocks(page),
    queryFn: () => getCandidateBlocks(page),
    placeholderData: keepPreviousData,
  })
  const liftMutation = useMutation({
    mutationFn: (publicId) => liftCandidateBlock(publicId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: applicationKeys.all })
      toast.success(m.employer_workspace_blocklist_lifted())
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_workspace_blocklist_lift_error())),
  })

  function lift(block) {
    requestConfirmation({
      title: m.employer_workspace_blocklist_lift_title(),
      description: m.employer_workspace_blocklist_lift_description({ name: block.candidate_name }),
      confirmText: m.employer_workspace_blocklist_lift(),
      onConfirm: () => liftMutation.mutateAsync(block.public_id),
    })
  }

  return (
    <Panel flush>
      <Toolbar
        end={(
          <DataActions
            rows={query.data?.results}
            columns={EXPORT_COLUMNS}
            filename={`ung-vien-bi-chan-trang-${page}`}
            exportLabel={m.employer_workspace_export_scope({ count: query.data?.results?.length || 0, page })}
            onRefresh={() => query.refetch()}
            refreshing={query.isFetching}
          />
        )}
      />
      <div className="[&>.ds-alert]:m-3">
        <QueryState
          query={query}
          skeleton={<SkeletonText lines={6} className="p-4" />}
          errorTitle={m.employer_workspace_blocklist_load_error()}
          empty={<EmptyState title={m.employer_workspace_blocklist_empty()} />}
        >
          {(data) => (
            <ul className={`m-0 list-none p-0 transition-opacity ${query.isPlaceholderData ? 'opacity-60' : ''}`}>
              {data.results.map((block) => (
                <li key={block.public_id} className="flex flex-col gap-3 border-b border-line px-4 py-3 last:border-b-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="m-0 truncate text-sm font-semibold">{block.candidate_name}</p>
                    <p className="m-0 truncate text-[13px] text-fg-subtle">{block.candidate_email}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <Badge tone="danger">{block.reason_label}</Badge>
                      {block.source_job_title && (
                        <span className="text-xs text-fg-subtle">{m.employer_workspace_blocklist_from_application({ job: block.source_job_title })}</span>
                      )}
                    </div>
                    {block.note && <p className="m-0 mt-1 text-[13px] text-fg-muted">{block.note}</p>}
                    <p className="m-0 mt-1 text-xs text-fg-faint">
                      {m.employer_workspace_blocklist_blocked_by({ name: block.blocked_by_name, date: formatDateTime(block.created_at) })}
                      {' · '}
                      {block.expires_at
                        ? m.employer_workspace_expires_on({ date: formatDateTime(block.expires_at) })
                        : m.employer_workspace_blocklist_no_expiry()}
                    </p>
                  </div>
                  {block.can_lift && <Button size="sm" className="shrink-0 self-start sm:self-center" onClick={() => lift(block)}>{m.employer_workspace_blocklist_lift()}</Button>}
                </li>
              ))}
            </ul>
          )}
        </QueryState>
      </div>
      {query.data?.count > 0 && (
        <div className="border-t border-line px-4 py-3 empty:hidden">
          <Pagination page={page} pageSize={PAGE_SIZE} total={query.data.count} onChange={setPage} />
        </div>
      )}
      {confirmationModal}
    </Panel>
  )
}
