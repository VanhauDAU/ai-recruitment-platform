import { useQuery } from '@tanstack/react-query'
import { applicationKeys, getRecruiterApplicationPage } from '@/entities/application/application'
import { useRealtimeOpen } from '@/shared/api/use-realtime'

export default function useUnreadApplicationCount(enabled) {
  const live = useRealtimeOpen()
  const query = useQuery({
    queryKey: applicationKeys.recruiterUnreadCount(),
    queryFn: () => getRecruiterApplicationPage({ scope: 'unread', page_size: 1 }),
    enabled,
    staleTime: 60_000,
    refetchInterval: live ? false : 120_000,
  })
  return query.data?.count || 0
}
