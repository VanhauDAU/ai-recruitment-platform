import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSession } from '@/entities/account/session'
import SavedJobsContext from './saved-jobs-context'
import { publishSavedJobsChanged, subscribeSavedJobsSync } from './saved-jobs-sync'
import useSavedJobsQuery from './use-saved-jobs-query'
import useToggleSavedJob from './use-toggle-saved-job'

export default function SavedJobsProvider({ children }) {
  const { user, isAuthenticated } = useSession()
  const isCandidate = isAuthenticated && user?.role === 'candidate'
  const candidateKey = isCandidate ? (user?.public_id || user?.id) : null
  // Mã riêng của tab này (ngẫu nhiên, tạo một lần) để bỏ qua sự kiện do chính nó phát.
  const [syncSourceId] = useState(() => `saved-jobs-${Math.random().toString(36).slice(2)}`)
  const {
    items,
    loading,
    refreshing,
    error: loadError,
    reload,
  } = useSavedJobsQuery(candidateKey)
  const publish = useCallback(
    () => publishSavedJobsChanged({ candidateKey, sourceId: syncSourceId }),
    [candidateKey, syncSourceId],
  )
  const { pendingJobIds, saveSuccess, toggle, error: toggleError } = useToggleSavedJob({ candidateKey, items, publish })
  const savedIds = useMemo(() => new Set(items.map((item) => item.job_detail?.public_id).filter(Boolean)), [items])

  useEffect(() => {
    if (!candidateKey) return undefined
    return subscribeSavedJobsSync((detail) => {
      if (!detail?.candidateKey || detail.candidateKey === candidateKey) reload()
    }, { sourceId: syncSourceId })
  }, [candidateKey, reload, syncSourceId])

  const value = useMemo(
    () => ({
      items,
      savedIds,
      pendingJobIds,
      loading,
      refreshing,
      error: toggleError ?? loadError,
      loadError,
      toggleError,
      reload,
      toggle,
      isCandidate,
      saveSuccess,
    }),
    [
      items,
      savedIds,
      pendingJobIds,
      loading,
      refreshing,
      toggleError,
      loadError,
      reload,
      toggle,
      isCandidate,
      saveSuccess,
    ],
  )

  return <SavedJobsContext.Provider value={value}>{children}</SavedJobsContext.Provider>
}
