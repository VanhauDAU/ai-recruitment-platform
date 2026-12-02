import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { m } from '@/shared/config/i18n'
import { Combobox } from '@/shared/ui/core'
import { getEmployerJobPage } from '../api/job.api'
import { jobKeys } from '../api/job.keys'
import { employerJobStatus, jobDisplayTitle } from '../lib/employer-job-status'
import { formatLocations } from '../lib/job-options'

// Tin trùng tên vẫn phân biệt được: mã tin · trạng thái · nơi làm · số ứng viên (gõ mã để lọc).
function jobOption(job) {
  const description = [
    job.code,
    employerJobStatus(job).label,
    formatLocations(job),
    m.employer_job_list_candidate_count({ count: job.candidate_count ?? 0 }),
  ].filter(Boolean).join(' · ')
  return { value: job.public_id, label: jobDisplayTitle(job), description }
}

/**
 * Chọn một tin của công ty (lọc hồ sơ, gợi ý kho ứng viên, tìm CV). `params` lọc danh sách
 * tin (vd. `{ status: 'active' }`, `{ campaign }`); gõ để lọc không dấu. `allLabel` thêm mục
 * "Tất cả tin" với giá trị ''.
 */
export default function EmployerJobSelect({ value, onChange, params, allLabel, placeholder = m.employer_job_select_placeholder(), ...props }) {
  const jobParams = useMemo(() => ({ page_size: 100, ...params }), [params])
  const query = useQuery({
    queryKey: jobKeys.employerList(jobParams),
    queryFn: () => getEmployerJobPage(jobParams),
    staleTime: 60_000,
  })
  const options = useMemo(() => [
    ...(allLabel ? [{ value: '', label: allLabel }] : []),
    ...(query.data?.results || []).map(jobOption),
  ], [allLabel, query.data])
  return (
    <Combobox
      value={value}
      onChange={onChange}
      options={options}
      loading={query.isPending}
      placeholder={placeholder}
      popupClassName="ds-popup--wide"
      {...props}
    />
  )
}
