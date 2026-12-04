import { m } from '@/shared/config/i18n'
import { Page, PageHeader } from '@/shared/ui/layout'
import { ConnectionRequestWorkspace } from '@/widgets/employer/connection-requests'

export default function ConnectionRequests() {
  return (
    <Page width="wide">
      <PageHeader
        title={m.employer_workspace_title_connection_requests()}
        description={m.employer_workspace_conn_subtitle()}
        help={[m.employer_page_help_connection_requests_1(), m.employer_page_help_connection_requests_2(), m.employer_page_help_connection_requests_3()]}
      />
      <ConnectionRequestWorkspace />
    </Page>
  )
}
