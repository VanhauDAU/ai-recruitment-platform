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
