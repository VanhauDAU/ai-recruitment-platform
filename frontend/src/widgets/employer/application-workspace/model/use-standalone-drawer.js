import { useQuery } from '@tanstack/react-query'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { applicationKeys, getRecruiterApplicationPage } from '@/entities/application/application'
import { employerAppPath } from '@/shared/config/portals'
import { DRAWER_TABS } from './application-workspace'
import useCachedApplication from './use-cached-application'

/**
 * The application drawer outside the applications page (the interview calendar). Reads
 * `application` / `tab` from the URL like the workspace does, so Back closes it.
 * `siblings` (`[{ public_id, job, candidate }]`, in screen order) drive ‹ › and let the
 * row be fetched when no list holds it yet (one current application per job + candidate).
 */
export default function useStandaloneDrawer({ siblings = [], scheduleInterview } = {}) {
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const selectedPublicId = searchParams.get('application') || ''
  const tab = searchParams.get('tab')
  const activeTab = DRAWER_TABS.includes(tab) ? tab : 'info'
  const cached = useCachedApplication(selectedPublicId)
  const index = siblings.findIndex((item) => item.public_id === selectedPublicId)
  const current = siblings[index]
  const params = current ? { job: current.job, candidate: current.candidate, page_size: 1 } : null
  const rowQuery = useQuery({
    queryKey: applicationKeys.recruiterList(params || {}),
    queryFn: () => getRecruiterApplicationPage(params),
    enabled: Boolean(params) && !cached,
  })
  const fetched = rowQuery.data?.results?.find((item) => item.public_id === selectedPublicId) || null

  function update(mutate, options) {
    const next = new URLSearchParams(searchParams)
    mutate(next)
    setSearchParams(next, options)
  }
  const openApplication = (application, nextTab) => update((next) => {
    next.set('application', application.public_id)
    if (nextTab && nextTab !== 'info') next.set('tab', nextTab)
    else next.delete('tab')
  }, selectedPublicId ? { replace: true, state: location.state } : { state: { applicationDrawer: true } })

  return {
    view: 'list',
    selectedPublicId,
    selectedApplication: cached || fetched,
    activeTab,
    position: index >= 0 ? index + 1 : 0,
    applicationCount: siblings.length,
    previousApplication: index > 0 ? siblings[index - 1] : undefined,
    nextApplication: index >= 0 ? siblings[index + 1] : undefined,
    openApplication,
    closeApplication: () => {
      if (location.state?.applicationDrawer) navigate(-1)
      else update((next) => ['application', 'tab'].forEach((key) => next.delete(key)), { replace: true })
    },
    setTab: (nextTab) => update((next) => {
      if (nextTab === 'info') next.delete('tab')
      else next.set('tab', nextTab)
    }, { replace: true, state: location.state }),
    // "N tin đang ứng tuyển" mở danh sách hồ sơ của ứng viên ở trang hồ sơ.
    setListFilters: ({ candidate }) => navigate(employerAppPath(`/ho-so-ung-tuyen?candidate=${encodeURIComponent(candidate)}`)),
    scheduleInterview,
  }
}
