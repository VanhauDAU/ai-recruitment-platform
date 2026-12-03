import { useMutation, useQuery } from '@tanstack/react-query'
import { Building2Icon, PlusIcon, SearchXIcon } from 'lucide-react'
import { useState } from 'react'
import { employerProfileKeys, getEmployerCompanyList, joinEmployerCompany } from '@/entities/account/employer-profile'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { Alert, Avatar, Badge, Button, EmptyState, Pagination, QueryState, SearchInput, Skeleton } from '@/shared/ui/core'

const PAGE_SIZE = 6

function CompanyCard({ company, joining, disabled, onSelect }) {
  const industries = company.industries_detail || []
  const size = company.company_size ? m.employer_company_size_employees({ size: company.company_size }) : m.employer_company_size_unknown()
  return (
    <article className="flex min-w-0 gap-3 rounded-xl border border-line bg-surface p-4">
      <Avatar variant="logo" size="lg" src={company.logo_url || undefined} name={company.company_name} />
      <div className="grid min-w-0 flex-1 gap-1">
        <h3 className="m-0 truncate text-sm font-semibold text-fg" title={company.company_name}>{company.company_name}</h3>
        <p className="m-0 text-xs text-fg-muted">{m.employer_company_tax_code_value({ code: company.tax_code || m.employer_company_not_updated() })}</p>
        <p className="m-0 truncate text-xs text-fg-muted" title={company.address || ''}>
          {company.address || m.employer_company_address_unknown()} · {size}
        </p>
        {industries.length > 0 && (
          <div className="flex min-w-0 flex-wrap gap-1 overflow-hidden" title={industries.map((item) => item.name).join(' · ')}>
            {industries.map((item) => <Badge key={item.id}>{item.name}</Badge>)}
          </div>
        )}
      </div>
      <Button size="sm" className="self-start" loading={joining} disabled={disabled} onClick={onSelect}>{m.employer_company_select()}</Button>
    </article>
  )
}

/** Tìm hồ sơ công ty có sẵn (mặc định: công ty mới tạo) và gửi yêu cầu tham gia. */
export default function CompanySearchPanel({ onLinked, onCreateInstead }) {
  const [input, setInput] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const companiesQuery = useQuery({
    queryKey: employerProfileKeys.companyDirectoryPage(query, page),
    queryFn: () => getEmployerCompanyList({ query, page }),
    placeholderData: (previous) => previous,
  })
  const join = useMutation({
    mutationFn: joinEmployerCompany,
    onSuccess: async () => {
      toast.success(m.employer_company_join_sent())
      await onLinked()
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_company_join_send_failed())),
  })
  const search = () => {
    setQuery(input.trim())
    setPage(1)
  }

  return (
    <section className="grid gap-4" aria-labelledby="company-search-title">
      <form
        role="search"
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault()
          search()
        }}
      >
        <SearchInput
          className="min-w-0 flex-1"
          value={input}
          onChange={setInput}
          placeholder={m.employer_company_search_placeholder()}
          aria-label={m.employer_company_search_label()}
        />
        <Button type="submit" variant="primary">{m.employer_company_search()}</Button>
      </form>
      <Alert tone="info" title={m.employer_company_search_note_label()}>
        {m.employer_company_search_note_body()} <strong>{m.employer_company_search_note_name()}</strong> {m.employer_company_search_note_tail()}
      </Alert>
      <QueryState
        query={companiesQuery}
        errorTitle={m.employer_company_search_load_error()}
        skeleton={<div className="grid gap-3 md:grid-cols-2"><Skeleton height={112} radius={12} /><Skeleton height={112} radius={12} /></div>}
        empty={(
          <EmptyState
            icon={<SearchXIcon />}
            title={m.employer_company_search_empty()}
            description={m.employer_company_search_empty_hint()}
            action={<Button variant="primary" icon={<PlusIcon aria-hidden />} onClick={onCreateInstead}>{m.employer_company_flow_create_title()}</Button>}
          />
        )}
      >
        {(payload) => (
          <>
            <h2 id="company-search-title" className="m-0 flex items-center gap-2 text-sm font-semibold text-fg">
              <Building2Icon aria-hidden className="size-4 text-fg-muted" />
              {query ? m.employer_company_search_results() : m.employer_company_search_recent()}
            </h2>
            <div className="grid gap-3 md:grid-cols-2" aria-busy={companiesQuery.isFetching || undefined}>
              {payload.results.map((company) => (
                <CompanyCard
                  key={company.public_id}
                  company={company}
                  joining={join.isPending && join.variables?.company === company.public_id}
                  disabled={join.isPending}
                  onSelect={() => join.mutate({ company: company.public_id })}
                />
              ))}
            </div>
            <Pagination page={page} pageSize={PAGE_SIZE} total={payload.count} onChange={setPage} />
          </>
        )}
      </QueryState>
    </section>
  )
}
