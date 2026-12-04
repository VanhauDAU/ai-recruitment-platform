import { useMemo, useState } from 'react'
import { useLoginPrompt } from '@/features/common/account/auth'
import { useSession } from '@/entities/account/session'
import { toast } from '@/shared/lib/toast'
import { buildJobAlertPrefill } from '../lib/job-alert-prefill'

export default function useJobListSaving({ filters, provinces, selectedLocationGroups }) {
  const { isAuthenticated, loading: sessionLoading, user } = useSession()
  const { promptLogin } = useLoginPrompt()
  const [alertOpen, setAlertOpen] = useState(false)
  const { searchParams } = filters
  const alertInitialValues = useMemo(
    () => buildJobAlertPrefill({ provinces, searchParams, selectedLocationGroups }),
    [provinces, searchParams, selectedLocationGroups],
  )
  const canCreateJobAlert = !sessionLoading && (!isAuthenticated || user?.role === 'candidate')

  function saveFilter() {
    if (!isAuthenticated) {
      promptLogin(() => {
        filters.persistFilter()
        toast.success('Đăng nhập thành công. Đã lưu bộ lọc.')
      })
      return
    }
    filters.persistFilter()
    toast.success('Đã lưu bộ lọc hiện tại')
  }

  function createJobAlert() {
    if (!canCreateJobAlert) return
    if (!isAuthenticated) {
      promptLogin(() => setAlertOpen(true))
      return
    }
    setAlertOpen(true)
  }

  return {
    saveFilter,
    createJobAlert,
    canCreateJobAlert,
    alertModal: { open: alertOpen, initialValues: alertInitialValues, onClose: () => setAlertOpen(false) },
  }
}
