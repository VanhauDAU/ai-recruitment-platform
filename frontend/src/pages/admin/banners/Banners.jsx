import { BannerManager } from '@/features/admin/content/manage-banners'
import { m } from '@/shared/config/i18n'
import { Page, PageHeader } from '@/shared/ui/layout'
import { HeroSlide } from '@/widgets/common/hero-banner'

const renderPreview = (banner) => <HeroSlide banner={banner} eager />

export default function Banners() {
  return (
    <Page>
      <PageHeader title={m.admin_nav_banners()} />
      <BannerManager renderPreview={renderPreview} />
    </Page>
  )
}
