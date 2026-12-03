import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { companyKeys, getPublicCompanies } from '@/entities/company/company'
import { m } from '@/shared/config/i18n'
import { Combobox } from '@/shared/ui/core'

const SEARCH_DELAY_MS = 300
const companyName = (company) => company.trade_name || company.company_name

/** Chọn công ty công khai, tìm theo tên ở server; `onCompany` trả kèm object công ty để xem trước slide. */
export default function CompanySelect({ value, onChange, initialCompany, onCompany, ...props }) {
  const [search, setSearch] = useState('')
  const [keyword, setKeyword] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setKeyword(search.trim()), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [search])
  const query = useQuery({
    queryKey: [...companyKeys.all, 'banner-picker', keyword],
    queryFn: ({ signal }) => getPublicCompanies(keyword ? { q: keyword } : {}, { signal }),
    staleTime: 60_000,
  })
  // Trang có phân trang hoặc mảng trần; dạng khác không được làm hỏng form.
  const page = query.data?.results ?? query.data
  const companies = [initialCompany, ...(Array.isArray(page) ? page : [])]
    .filter((company, index, list) => company && list.findIndex((item) => item?.public_id === company.public_id) === index)

  return (
    <Combobox
      {...props}
      value={value || ''}
      onSearch={setSearch}
      loading={query.isFetching}
      placeholder={m.admin_banner_company_placeholder()}
      emptyText={m.admin_banner_company_empty()}
      options={companies.map((company) => ({
        value: company.public_id,
        label: companyName(company),
        description: m.admin_banner_company_jobs({ count: company.active_public_job_count ?? 0 }),
      }))}
      onChange={(next) => {
        onChange?.(next || null)
        onCompany?.(companies.find((company) => company.public_id === next) || null)
      }}
    />
  )
}
