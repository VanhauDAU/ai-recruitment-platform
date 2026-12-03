import { useParams } from 'react-router'
import { Page } from '@/shared/ui/layout'
import { AdminCvTemplateEditor } from '@/widgets/admin/cv-templates'

export default function AdminCvTemplateEditorPage() {
  const { publicId } = useParams()
  return (
    <Page width="wide">
      <AdminCvTemplateEditor key={publicId} publicId={publicId} />
    </Page>
  )
}
