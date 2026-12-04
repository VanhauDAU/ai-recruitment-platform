import { useSearchParams } from 'react-router'
import { TalentPoolList, TalentSuggestions } from '@/features/employer/candidate/manage-talent-pool'
import { m } from '@/shared/config/i18n'
import { Page, PageHeader } from '@/shared/ui/layout'

export default function TalentPool() {
  const [searchParams, setSearchParams] = useSearchParams()
  // Đổi tin gợi ý giữ nguyên tìm kiếm/trang của danh sách kho.
  const setJob = (value) => setSearchParams((current) => {
    const next = new URLSearchParams(current)
    if (value) next.set('job', value)
    else next.delete('job')
    return next
  }, { replace: true })

  return (
    <Page width="wide">
      <PageHeader
        title={m.employer_workspace_title_talent_pool()}
        description={m.employer_workspace_pool_page_intro()}
        help={[m.employer_page_help_talent_pool_1(), m.employer_page_help_talent_pool_2(), m.employer_page_help_talent_pool_3()]}
      />
      <div className="grid items-start gap-4 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7"><TalentPoolList /></div>
        <div className="min-w-0 lg:col-span-5">
          <TalentSuggestions jobPublicId={searchParams.get('job') || ''} onJobChange={setJob} />
        </div>
      </div>
    </Page>
  )
}
