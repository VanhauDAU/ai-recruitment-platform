import { PlusIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { LinkButton } from '@/shared/ui/core'
import { Page, PageHeader } from '@/shared/ui/layout'
import { EmployerJobList } from '@/widgets/employer/job-list'

export default function JobList() {
  return (
    <Page>
      <PageHeader
        title={m.employer_workspace_title_jobs()}
        help={[m.employer_page_help_jobs_1(), m.employer_page_help_jobs_2(), m.employer_page_help_jobs_3(), m.employer_page_help_jobs_4()]}
        actions={(
          <LinkButton variant="primary" icon={<PlusIcon aria-hidden />} to={employerAppPath('/tin-tuyen-dung/tao-moi')}>
            {m.employer_job_list_post_job_short()}
          </LinkButton>
        )}
      />
      <EmployerJobList />
    </Page>
  )
}
