import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { ADMIN_DASHBOARD_PERIODS, adminDashboardKeys, getAdminDashboard } from '@/entities/dashboard/admin-dashboard'
import { useRealtimeOpen } from '@/shared/api/use-realtime'

const DEFAULT_PERIOD = 30

/** Số liệu tổng quan theo kỳ `?period=` trên URL; có kết nối realtime thì bỏ hỏi lại định kỳ. */
export function useAdminDashboard() {
  const [searchParams, setSearchParams] = useSearchParams()
  const requested = Number(searchParams.get('period'))
  const period = ADMIN_DASHBOARD_PERIODS.includes(requested) ? requested : DEFAULT_PERIOD
  const live = useRealtimeOpen()
  const query = useQuery({
    queryKey: adminDashboardKeys.detail(period),
    queryFn: ({ signal }) => getAdminDashboard(period, { signal }),
    placeholderData: keepPreviousData,
    refetchInterval: live ? false : 60_000,
    refetchOnWindowFocus: 'always',
    staleTime: 30_000,
  })

  const changePeriod = (value) => {
    setSearchParams((params) => {
      const next = new URLSearchParams(params)
      if (value === DEFAULT_PERIOD) next.delete('period')
      else next.set('period', String(value))
      return next
    }, { replace: true })
  }

  return { period, changePeriod, query }
}
