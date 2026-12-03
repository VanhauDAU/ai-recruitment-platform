import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo } from 'react'
import { jobQueries } from '@/entities/job/job'
import { locationQueries } from '@/entities/system/location'
import { toast } from '@/shared/lib/toast'

const EMPTY = []

/** Danh mục ngành nghề + tỉnh/thành cho mọi bề mặt khai báo nhu cầu công việc. */
export function useJobPreferenceCatalog({ includeSkills = false } = {}) {
  const categoriesQuery = useQuery(jobQueries.categories())
  const provincesQuery = useQuery(locationQueries.provinces())
  const skillsQuery = useQuery({ ...jobQueries.skills(), enabled: includeSkills })
  const queries = includeSkills ? [categoriesQuery, provincesQuery, skillsQuery] : [categoriesQuery, provincesQuery]
  const loading = queries.some((query) => query.isPending)
  const failed = queries.some((query) => query.isError)
  const categories = categoriesQuery.data ?? EMPTY
  const provinces = provincesQuery.data ?? EMPTY
  const skills = (includeSkills && skillsQuery.data) || EMPTY

  useEffect(() => {
    if (failed) toast.error('Không tải được danh mục. Vui lòng thử lại.')
  }, [failed])

  const provinceOptions = useMemo(
    () => provinces.map((province) => ({ value: province.id, label: province.name })),
    [provinces],
  )
  const specializationSuggestions = useMemo(
    () => categories
      .filter((category) => category.category_type === 'specialization')
      .map((category) => ({ id: category.id, label: category.name, value: category.name })),
    [categories],
  )
  const skillOptions = useMemo(
    () => skills.map((skill) => ({ value: skill.id, label: skill.name })),
    [skills],
  )

  return { categories, loading, provinceOptions, provinces, skillOptions, skills, specializationSuggestions }
}
