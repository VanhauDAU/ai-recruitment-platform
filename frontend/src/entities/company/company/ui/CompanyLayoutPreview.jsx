import { useMemo } from 'react'
import { applyPendingCompanyContent } from '../lib/company-content-overlay'
import { applyCompanyLayout } from '../lib/company-layout'
import CompanyProfileView from './CompanyProfileView'

export default function CompanyLayoutPreview({ content, layout, registry, pendingContent, slots, narrow = false }) {
  const profile = useMemo(() => {
    const source = pendingContent
      ? applyPendingCompanyContent(content, pendingContent.contentForm, { registry, benefits: pendingContent.benefits })
      : content
    return applyCompanyLayout(source, layout, registry)
  }, [content, layout, registry, pendingContent])

  return (
    <div className={`company-profile-embedded ${narrow ? 'company-profile-embedded--narrow' : ''}`}>
      <CompanyProfileView profile={profile} slots={slots} preview />
    </div>
  )
}
