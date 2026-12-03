import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { applicationKeys, getTalentPool, removeFromTalentPool } from '@/entities/application/application'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { useListParams } from '@/shared/hooks/use-list-params'
import { formatDateTime } from '@/shared/lib/date-time'
import { toast } from '@/shared/lib/toast'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { Badge, Button, EmptyState, Pagination, QueryState, SearchInput, SkeletonText, TextLink } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import { Panel, Toolbar } from '@/shared/ui/layout'

const PAGE_SIZE = 20
const EXPORT_COLUMNS = [
  { key: 'candidate_name', label: m.employer_workspace_app_candidate() },
  { key: 'candidate_email', label: m.employer_workspace_csv_email() },
  { key: 'source_job_title', label: m.employer_workspace_csv_source_job() },
  { key: 'tags', label: m.employer_workspace_csv_tags() },
  { key: 'note', label: m.employer_workspace_csv_note() },
  { key: 'created_at', label: m.employer_workspace_pool_csv_saved_at() },
  { key: 'expires_at', label: m.employer_workspace_csv_expires() },
]

/** Kho ứng viên tiềm năng: tìm theo tên/email/thẻ (gõ tới đâu lọc tới đó), bỏ khỏi kho. */
export default function TalentPoolList() {
  const list = useListParams({ keys: ['q'] })
  const queryClient = useQueryClient()
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const params = { q: list.filters.q, page: list.page }
  const query = useQuery({
    queryKey: applicationKeys.talentPool(params),
    queryFn: () => getTalentPool({ ...(params.q ? { q: params.q } : {}), page: params.page }),
    placeholderData: keepPreviousData,
  })
  const removeMutation = useMutation({
    mutationFn: (publicId) => removeFromTalentPool(publicId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: applicationKeys.all })
      toast.success(m.employer_workspace_pool_removed())
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_workspace_pool_remove_error())),
  })

  function remove(entry) {
    requestConfirmation({
      title: m.employer_workspace_pool_remove_title(),
      description: m.employer_workspace_pool_remove_description({ name: entry.candidate_name }),
      confirmText: m.employer_workspace_pool_remove(),
      danger: true,
      onConfirm: () => removeMutation.mutateAsync(entry.public_id),
    })
  }

  return (
    <Panel flush>
      <Toolbar
        start={(
          <SearchInput
            value={list.search}
            onChange={list.setSearch}
            aria-label={m.employer_workspace_pool_search()}
            placeholder={m.employer_workspace_pool_search_placeholder()}
          />
        )}
        end={(
          <DataActions
            rows={query.data?.results}
            columns={EXPORT_COLUMNS}
            filename={`kho-ung-vien-trang-${list.page}`}
            exportLabel={m.employer_workspace_export_scope({ count: query.data?.results?.length || 0, page: list.page })}
            onRefresh={() => query.refetch()}
            refreshing={query.isFetching}
          />
        )}
      />
      <div className="[&>.ds-alert]:m-3">
        <QueryState
          query={query}
          skeleton={<SkeletonText lines={5} className="p-4" />}
          errorTitle={m.employer_workspace_pool_load_error()}
          empty={<EmptyState title={m.employer_workspace_pool_empty()} />}
        >
          {(data) => (
            <ul className={`m-0 list-none p-0 transition-opacity ${query.isPlaceholderData ? 'opacity-60' : ''}`}>
              {data.results.map((entry) => (
                <li key={entry.public_id} className="flex flex-col gap-2 border-b border-line px-4 py-3 last:border-b-0 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="m-0 truncate text-sm font-semibold">{entry.candidate_name}</p>
                    <p className="m-0 truncate text-[13px] text-fg-subtle">{entry.candidate_email}</p>
                    {entry.source_application_public_id && (
                      <TextLink
                        className="text-[13px]"
                        to={`${employerAppPath('/ho-so-ung-tuyen')}?job=${entry.source_job_public_id}&application=${entry.source_application_public_id}`}
                      >
                        {m.employer_workspace_pool_source_application({ job: entry.source_job_title })}
                      </TextLink>
                    )}
                    {entry.tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">{entry.tags.map((tag) => <Badge key={tag} tone="info">{tag}</Badge>)}</div>
                    )}
                    {entry.note && <p className="m-0 mt-2 text-[13px] text-fg-muted">{entry.note}</p>}
                    <p className="m-0 mt-1 text-xs text-fg-faint">
                      {m.employer_workspace_pool_saved_meta({ saved: formatDateTime(entry.created_at), expires: formatDateTime(entry.expires_at) })}
                    </p>
                  </div>
                  <Button size="sm" className="shrink-0 self-start" onClick={() => remove(entry)}>{m.employer_workspace_pool_remove()}</Button>
                </li>
              ))}
            </ul>
          )}
        </QueryState>
      </div>
      {query.data?.count > 0 && (
        <div className="border-t border-line px-4 py-3 empty:hidden">
          <Pagination page={list.page} pageSize={PAGE_SIZE} total={query.data.count} onChange={list.setPage} />
        </div>
      )}
      {confirmationModal}
    </Panel>
  )
}
