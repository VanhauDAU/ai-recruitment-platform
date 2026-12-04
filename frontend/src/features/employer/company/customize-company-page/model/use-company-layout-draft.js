import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { employerCompanyPageKeys, updateEmployerCompanyPageLayout } from '@/entities/company/employer-company-page'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { toast } from '@/shared/lib/toast'

const LAYOUT_FIELDS = ['section_order', 'hidden_sections', 'accent', 'pinned_job_public_ids']
const STALE_CODE = 'COMPANY_PAGE_LAYOUT_STALE'
const STALE_NOTICE = m.employer_company_layout_stale()
const LOCK_VERSION_ERROR = m.employer_company_layout_lock_version()

function badRequestMessage(error) {
  const { lock_version: lockVersion, ...fields } = error.response.data || {}
  if (Object.keys(fields).length) return getApiErrorMessage({ response: { ...error.response, data: fields } }, m.employer_company_layout_save_failed())
  return lockVersion ? LOCK_VERSION_ERROR : m.employer_company_layout_save_failed()
}

function fieldSignature(field, value) {
  return JSON.stringify(field === 'hidden_sections' ? [...(value || [])].sort() : value)
}

export function useCompanyLayoutDraft(page) {
  const queryClient = useQueryClient()
  const [base, setBase] = useState(page.layout)
  const [draft, setDraft] = useState(page.layout)
  const [pickedJobs, setPickedJobs] = useState([])
  const [notice, setNotice] = useState(null)
  const changed = LAYOUT_FIELDS.filter(
    (field) => fieldSignature(field, base[field]) !== fieldSignature(field, draft[field]),
  )
  const dirty = changed.length > 0
  useUnsavedChanges(dirty)

  function adopt(layout) {
    setBase(layout)
    setDraft(layout)
  }

  if (!dirty && page.layout.lock_version > base.lock_version) adopt(page.layout)

  const mutation = useMutation({
    mutationFn: updateEmployerCompanyPageLayout,
    onSuccess: (nextPage) => {
      queryClient.setQueryData(employerCompanyPageKeys.page, nextPage)
      adopt(nextPage.layout)
      setNotice(null)
      toast.success(m.employer_company_layout_saved())
    },
    onError: (error) => {
      const { status, data } = error?.response || {}
      if (status === 409 && data?.code === STALE_CODE) {
        if (data.layout) {
          queryClient.setQueryData(employerCompanyPageKeys.page, (current) => current && { ...current, layout: data.layout })
          adopt(data.layout)
        } else {
          setDraft(base)
        }
        setNotice({ type: 'warning', text: STALE_NOTICE })
      } else if (status === 403) {
        setDraft(base)
        setNotice({ type: 'error', text: getApiErrorMessage(error, m.employer_company_layout_forbidden()) })
      } else {
        toast.error(status === 400 ? badRequestMessage(error) : getApiErrorMessage(error, m.employer_company_layout_save_failed()))
        return
      }
      queryClient.invalidateQueries({ queryKey: employerCompanyPageKeys.page })
    },
  })

  const knownJobs = [...(page.pinned_jobs || []), ...pickedJobs]

  return {
    draft,
    dirty,
    notice,
    saving: mutation.isPending,
    pinnedJobs: (draft.pinned_job_public_ids || []).map((publicId) => (
      knownJobs.find((job) => job.public_id === publicId) || { public_id: publicId, title: m.employer_company_pinned_fallback_title() }
    )),
    update: (patch) => setDraft((current) => ({ ...current, ...patch })),
    pinJob(job) {
      setPickedJobs((current) => [...current.filter((item) => item.public_id !== job.public_id), job])
      setDraft((current) => (current.pinned_job_public_ids.includes(job.public_id)
        ? current
        : { ...current, pinned_job_public_ids: [...current.pinned_job_public_ids, job.public_id] }))
    },
    reset() {
      setDraft(base)
      setNotice(null)
    },
    save() {
      if (!dirty) return
      mutation.mutate({
        lock_version: base.lock_version,
        ...Object.fromEntries(changed.map((field) => [field, draft[field]])),
      })
    },
    dismissNotice: () => setNotice(null),
  }
}
