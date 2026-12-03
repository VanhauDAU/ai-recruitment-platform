import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MessageCircleIcon, SendIcon } from 'lucide-react'
import { ExtractedProfile, FitBreakdown } from '@/entities/application/job-fit'
import { useStartConversation } from '@/entities/messaging/conversation'
import { useSiteSettings } from '@/entities/system/site-settings'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { Alert, Button, Sheet, SkeletonText } from '@/shared/ui/core'
import { getCandidateSearchDetail, inviteSearchCandidate } from '../api/candidate-search.api'
import { candidateSearchKeys } from '../api/candidate-search.keys'
import { candidateStateLabel } from '../model/invitation-state'

/** Xem nhanh một ứng viên: hồ sơ trích xuất ẩn danh, mức phù hợp với tin, mời kết nối. */
export default function CandidateQuickView({ candidate, jobPublicId, onClose }) {
  const queryClient = useQueryClient()
  const detailQuery = useQuery({
    queryKey: candidateSearchKeys.detail(candidate.ref, jobPublicId),
    queryFn: () => getCandidateSearchDetail(candidate.ref, jobPublicId),
    // Mỗi lần gọi được ghi nhật ký truy cập: không tự gọi lại ở nền.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })
  const inviteMutation = useMutation({
    mutationFn: () => inviteSearchCandidate(candidate.ref, jobPublicId),
    onSuccess: () => {
      queryClient.setQueryData(candidateSearchKeys.detail(candidate.ref, jobPublicId), (current) => (
        current ? { ...current, invited: true, invitation_status: 'pending' } : current
      ))
      queryClient.invalidateQueries({ queryKey: candidateSearchKeys.all(), refetchType: 'active' })
      toast.success(m.employer_workspace_search_invite_success({ code: candidate.code }))
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_workspace_search_invite_failed())),
  })
  const startConversation = useStartConversation('employer')
  const connectEnabled = useSiteSettings().settings.connect_enabled === true
  const detail = detailQuery.data
  const state = detail || candidate
  const invitationId = state.invitation_public_id
  const connected = !state.applied && state.invitation_status === 'accepted'

  return (
    <Sheet
      open
      size="md"
      onClose={onClose}
      title={m.employer_workspace_search_quick_view_title({ code: candidate.code })}
      footer={(
        <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="m-0 text-xs text-fg-subtle">{m.employer_workspace_search_privacy_note()}</p>
          {connected ? (
            connectEnabled && invitationId && (
              <Button
                variant="primary"
                className="shrink-0"
                icon={<MessageCircleIcon aria-hidden />}
                loading={startConversation.isPending}
                onClick={() => startConversation.mutate({ invitation: invitationId })}
              >
                {m.employer_workspace_search_message()}
              </Button>
            )
          ) : (
            <Button
              variant="primary"
              className="shrink-0"
              icon={<SendIcon aria-hidden />}
              disabled={state.applied || state.invited}
              loading={inviteMutation.isPending}
              onClick={() => inviteMutation.mutate()}
            >
              {candidateStateLabel(state) || m.employer_workspace_search_invite()}
            </Button>
          )}
        </div>
      )}
    >
      {detailQuery.isLoading && <SkeletonText lines={10} />}
      {detailQuery.isError && (
        <Alert tone="danger" title={getApiErrorMessage(detailQuery.error, m.employer_workspace_search_load_failed())} />
      )}
      {detail && (
        <div className="flex flex-col gap-6">
          <section aria-labelledby="cs-profile-title">
            <h3 id="cs-profile-title" className="m-0 mb-2.5 text-[13px] font-semibold text-fg-subtle">{m.employer_workspace_search_profile_heading()}</h3>
            <ExtractedProfile profile={detail.profile} />
          </section>
          <section aria-labelledby="cs-fit-title">
            <h3 id="cs-fit-title" className="m-0 mb-2.5 text-[13px] font-semibold text-fg-subtle">{m.employer_workspace_search_fit_heading()}</h3>
            <FitBreakdown result={detail.result} showEvidence={false} />
          </section>
        </div>
      )}
    </Sheet>
  )
}
