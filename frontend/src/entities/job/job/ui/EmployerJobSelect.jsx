import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { m } from '@/shared/config/i18n'
import { Combobox } from '@/shared/ui/core'
import { getEmployerJobPage } from '../api/job.api'
import { jobKeys } from '../api/job.keys'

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
    ...(query.data?.results || []).map((job) => ({ value: job.public_id, label: job.title || job.code })),
  ], [allLabel, query.data])
  return (
    <Combobox
      value={value}
      onChange={onChange}
      options={options}
      loading={query.isPending}
      placeholder={placeholder}
      {...props}
    />
  )
}
