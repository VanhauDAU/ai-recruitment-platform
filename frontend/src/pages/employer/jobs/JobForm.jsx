import { useParams } from 'react-router'
import { Page } from '@/shared/ui/layout'
import { EmployerJobEditor } from '@/widgets/employer/job-editor'

export default function JobForm() {
  const { publicId } = useParams()
  return (
    <Page width="wide">
      <EmployerJobEditor key={publicId} publicId={publicId} />
    </Page>
  )
}
