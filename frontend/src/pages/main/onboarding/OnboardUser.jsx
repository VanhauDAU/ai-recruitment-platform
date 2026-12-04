import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { useNavigate } from 'react-router'
import { candidatePreferenceKeys, getCandidateJobPreferences } from '@/entities/job/candidate-preferences'
import { jobKeys } from '@/entities/job/job'
import { useSession } from '@/entities/account/session'
import { OnboardingChat } from '@/widgets/main/onboarding-interview'
import PageLoading from '@/shared/ui/PageLoading'
import { buildPersonalizedJobsUrl } from './model/personalized-jobs-url'

export default function OnboardUser() {
  const { setCurrentUser, user } = useSession()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const preferenceQuery = useQuery({
    queryKey: candidatePreferenceKeys.jobPreferences,
    queryFn: getCandidateJobPreferences,
    gcTime: 0,
  })
  const targetRef = useRef('/viec-lam')

  if (preferenceQuery.isPending) return <PageLoading />

  return (
    <OnboardingChat
      preference={preferenceQuery.data ?? null}
      user={user}
      onSaved={(saved) => {
        setCurrentUser({ ...user, job_preferences_configured: saved.job_preferences_configured })
        queryClient.setQueryData(candidatePreferenceKeys.jobPreferences, saved)
        queryClient.removeQueries({ queryKey: jobKeys.candidateRecommendationsRoot })
        queryClient.removeQueries({ queryKey: jobKeys.inlineRecommendationsRoot })
        targetRef.current = buildPersonalizedJobsUrl(saved)
      }}
      onFinish={() => navigate(targetRef.current, { replace: true })}
      onSkip={() => navigate('/', { replace: true })}
    />
  )
}
