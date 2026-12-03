import { useParams } from 'react-router'
import { Page } from '@/shared/ui/layout'
import { AdminCvPositionDetail } from '@/widgets/admin/cv-positions'

export default function AdminCvPositionDetailPage() {
  const { publicId } = useParams()
  return (
    <Page width="wide">
      <AdminCvPositionDetail key={publicId} publicId={publicId} />
    </Page>
  )
}
