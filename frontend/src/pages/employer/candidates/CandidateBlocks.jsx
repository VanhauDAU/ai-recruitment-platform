import { CandidateBlockList } from '@/features/employer/candidate/manage-candidate-blocks'
import { m } from '@/shared/config/i18n'
import { Page, PageHeader } from '@/shared/ui/layout'

export default function CandidateBlocks() {
  return (
    <Page>
      <PageHeader
        title={m.employer_workspace_title_candidate_blocks()}
        description={m.employer_workspace_blocklist_page_intro()}
        help={[m.employer_page_help_candidate_blocks_1(), m.employer_page_help_candidate_blocks_2()]}
      />
      <CandidateBlockList />
    </Page>
  )
}
