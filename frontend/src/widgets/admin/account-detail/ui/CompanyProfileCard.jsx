import { LandmarkIcon } from 'lucide-react'
import { useState } from 'react'
import { COMPANY_HTML_FIELDS } from '@/entities/account/employer-profile'
import { Badge, Lightbox } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { ProfileFieldGrid, ProfileFieldSection, ProfileRichTextBlock } from './profile-field-display'

const IDENTITY_LABELS = {
  public_id: 'Mã công ty',
  slug: 'Đường dẫn định danh',
  legal_name: 'Tên pháp lý',
  trade_name: 'Tên thương mại',
  trade_name_same_as_registered: 'Tên thương mại trùng tên pháp lý',
  business_type: 'Loại hình doanh nghiệp',
  tax_code: 'Mã số thuế',
  company_size: 'Quy mô',
  founded_year: 'Năm thành lập',
  primary_industry: 'Lĩnh vực chính',
}

const CONTACT_LABELS = {
  address: 'Địa chỉ',
  website_url: 'Website',
  has_no_website: 'Đánh dấu không có website',
  email: 'Email doanh nghiệp',
  phone: 'Điện thoại doanh nghiệp',
}

const OPERATION_LABELS = {
  markets: 'Thị trường',
  target_customers: 'Khách hàng mục tiêu',
  has_no_logo: 'Đánh dấu không có logo',
  has_brand_page: 'Trang thương hiệu riêng',
}

const SYSTEM_LABELS = {
  created_by_email: 'Người tạo hồ sơ',
  created_by_public_id: 'Mã người tạo',
  created_at: 'Ngày tạo hồ sơ',
  updated_at: 'Cập nhật gần nhất',
}

function CompanyVisual({ company }) {
  const companyName = company.trade_name || company.legal_name || 'Công ty'
  return (
    <section className="overflow-hidden rounded-xl border border-line" aria-label="Hình ảnh nhận diện công ty">
      <div className="h-[clamp(140px,22vw,240px)] bg-subtle">
        {company.cover_image_url ? (
          <img src={company.cover_image_url} alt={`Ảnh bìa ${companyName}`} className="size-full object-cover" />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 text-fg-faint">
            <LandmarkIcon aria-hidden className="size-8" />
            <span className="text-[13px]">Chưa có ảnh bìa</span>
          </div>
        )}
      </div>
      <div className="flex items-center gap-3.5 bg-surface px-4 py-3">
        <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-surface text-fg-faint sm:size-16">
          {company.logo_url
            ? <img src={company.logo_url} alt={`Logo ${companyName}`} className="size-full object-contain" />
            : <LandmarkIcon aria-hidden className="size-6" />}
        </div>
        <div className="min-w-0">
          <h3 className="m-0 text-[17px] font-semibold text-fg">{companyName}</h3>
          <p className="m-0 text-sm text-fg-muted">{company.legal_name || 'Chưa cập nhật tên pháp lý'}</p>
        </div>
      </div>
    </section>
  )
}

function CompanyIndustries({ industries = [] }) {
  return (
    <ProfileFieldSection title="Lĩnh vực hoạt động">
      {industries.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {industries.map((industry) => (
            <Badge key={industry.id || industry.name} tone={industry.is_primary ? 'success' : 'neutral'}>
              {industry.name}{industry.is_primary ? ' · Chính' : ''}
            </Badge>
          ))}
        </div>
      ) : <p className="m-0 text-sm text-fg-faint">Chưa cập nhật</p>}
    </ProfileFieldSection>
  )
}

function CompanyGallery({ images = [] }) {
  const [index, setIndex] = useState(null)
  const slides = images.map((image, position) => ({ src: image.image_url, alt: image.caption || `Ảnh công ty ${position + 1}` }))
  return (
    <ProfileFieldSection title="Thư viện ảnh công ty" extra={<Badge>{`${images.length} ảnh`}</Badge>}>
      {slides.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(160px,1fr))]">
          {slides.map((slide, position) => (
            <figure key={images[position].id || slide.src} className="m-0 min-w-0 overflow-hidden rounded-lg border border-line">
              <button type="button" className="block w-full cursor-zoom-in" onClick={() => setIndex(position)}>
                <img src={slide.src} alt={slide.alt} className="aspect-[3/2] w-full object-cover" />
              </button>
              <figcaption className="truncate px-2.5 py-1.5 text-xs text-fg-muted">{slide.alt}</figcaption>
            </figure>
          ))}
        </div>
      ) : <p className="m-0 text-sm text-fg-faint">Chưa cập nhật ảnh thư viện</p>}
      <Lightbox images={slides} index={index} onIndexChange={setIndex} onClose={() => setIndex(null)} />
    </ProfileFieldSection>
  )
}

export default function CompanyProfileCard({ company, description, actions }) {
  return (
    <Panel title="Thông tin công ty" description={description} actions={actions} bodyClassName="grid gap-4">
      <CompanyVisual company={company} />
      <ProfileFieldSection title="Nhận diện và pháp lý"><ProfileFieldGrid data={company} labels={IDENTITY_LABELS} /></ProfileFieldSection>
      <ProfileFieldSection title="Thông tin liên hệ"><ProfileFieldGrid data={company} labels={CONTACT_LABELS} /></ProfileFieldSection>
      <ProfileFieldSection title="Hoạt động và hiển thị"><ProfileFieldGrid data={company} labels={OPERATION_LABELS} /></ProfileFieldSection>
      <CompanyIndustries industries={company.industries} />
      {[...COMPANY_HTML_FIELDS].map((field) => (
        <ProfileRichTextBlock
          key={field}
          label={field === 'description' ? 'Giới thiệu công ty' : 'Phúc lợi nhân viên'}
          html={company[field]}
        />
      ))}
      <CompanyGallery images={company.images} />
      <ProfileFieldSection title="Thông tin hệ thống"><ProfileFieldGrid data={company} labels={SYSTEM_LABELS} /></ProfileFieldSection>
    </Panel>
  )
}
