import { useParams } from 'react-router'
import { Page } from '@/shared/ui/layout'
import { EmployerJobDetail } from '@/widgets/employer/job-detail'

export default function JobDetail() {
  const { publicId } = useParams()
  return (
    <Page>
      <EmployerJobDetail key={publicId} publicId={publicId} />
    </Page>
  )
}
