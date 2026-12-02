import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { SendIcon } from 'lucide-react'
import { applicationKeys, getTalentSuggestions, inviteFromTalentPool } from '@/entities/application/application'
import { EmployerJobSelect } from '@/entities/job/job'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import { Badge, Button, EmptyState, QueryState, SkeletonText } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

const ACTIVE_JOBS = { status: 'active' }

/** Xếp lại người trong kho theo một tin đang tuyển và mời họ ứng tuyển. */
export default function TalentSuggestions({ jobPublicId, onJobChange }) {
  const queryClient = useQueryClient()
  const suggestionsQuery = useQuery({
    queryKey: applicationKeys.talentSuggestions(jobPublicId),
    queryFn: () => getTalentSuggestions(jobPublicId),
    enabled: Boolean(jobPublicId),
  })
  const inviteMutation = useMutation({
    mutationFn: ({ entryId }) => inviteFromTalentPool(entryId, jobPublicId),
    onSuccess: (_data, { name }) => {
      queryClient.invalidateQueries({ queryKey: applicationKeys.talentSuggestions(jobPublicId) })
      message.success(m.employer_workspace_pool_invited_success({ name }))
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.employer_workspace_pool_invite_error())),
  })

  return (
    <Panel
      title={m.employer_workspace_pool_suggestions_title()}
      description={m.employer_workspace_pool_suggestions_description()}
      bodyClassName="flex flex-col gap-3"
    >
      <EmployerJobSelect
        aria-label={m.employer_workspace_pool_select_job()}
        placeholder={m.employer_workspace_pool_select_job()}
        params={ACTIVE_JOBS}
        value={jobPublicId}
        onChange={onJobChange}
      />
      {!jobPublicId ? <EmptyState compact title={m.employer_workspace_pool_select_job_hint()} /> : (
        <QueryState
          query={suggestionsQuery}
          skeleton={<SkeletonText lines={3} />}
          errorTitle={m.employer_workspace_pool_suggestions_error()}
          empty={<EmptyState compact title={m.employer_workspace_pool_suggestions_empty()} />}
        >
          {(suggestions) => (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {suggestions.map(({ entry, score, reasons, already_invited: invited }) => (
                <li key={entry.public_id} className="rounded-lg border border-line p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="m-0 truncate text-sm font-semibold">{entry.candidate_name}</p>
                      <p className="m-0 truncate text-xs text-fg-subtle">{m.employer_workspace_pool_applied_before({ job: entry.source_job_title })}</p>
                    </div>
                    <Badge tone="brand">{m.employer_workspace_pool_score({ score })}</Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">{reasons.map((reason) => <Badge key={reason}>{reason}</Badge>)}</div>
                  <Button
                    size="sm"
                    className="mt-2"
                    variant={invited ? 'secondary' : 'primary'}
                    icon={<SendIcon aria-hidden />}
                    disabled={invited}
                    loading={inviteMutation.isPending && inviteMutation.variables?.entryId === entry.public_id}
                    onClick={() => inviteMutation.mutate({ entryId: entry.public_id, name: entry.candidate_name })}
                  >
                    {invited ? m.employer_workspace_pool_invited() : m.employer_workspace_pool_invite()}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </QueryState>
      )}
    </Panel>
  )
}
