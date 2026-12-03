import { formatDateTime } from '@/shared/lib/date-time'
import { sanitizeHtml } from '@/shared/lib/sanitize-html'
import { Alert, Avatar, Badge, DescriptionList } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

const formatDate = (value) => formatDateTime(value, { dateStyle: 'medium' })

function CompanyDescription({ description }) {
  const html = sanitizeHtml(description)
  if (!html) return <span className="text-fg-faint">Chưa cập nhật mô tả doanh nghiệp</span>
  return (
    <div
      className="text-sm leading-7 text-fg-muted [overflow-wrap:anywhere] [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2.5 [&_p:last-child]:mb-0 [&_ul]:list-disc [&_ul]:pl-5"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}

function ownerWarning(company) {
  const warnings = []
  if (company.owner_count > 1) warnings.push(`Dữ liệu bất thường: ${company.owner_count} quản lý công ty`)
  if (!company.has_eligible_owner) {
    warnings.push(company.owner_count ? 'Quản lý công ty chưa xác thực hoặc không còn hoạt động' : 'Công ty chưa có quản lý')
    warnings.push('Yêu cầu tham gia của công ty này do quản trị viên duyệt. Có thể chỉ định quản lý công ty mới ở tab Nhà tuyển dụng.')
  }
  return warnings.join(' · ')
}

/** Tab "Tổng quan": giới thiệu, hồ sơ pháp lý, tổ chức NTD, liên hệ và nguồn tạo. */
export default function CompanyOverviewPanel({ company }) {
  const warning = ownerWarning(company)
  return (
    <div className="grid gap-4">
      <Panel title="Thông tin doanh nghiệp">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar variant="logo" size="xl" src={company.logo_url || undefined} name={company.company_name} />
          <div className="grid min-w-0 gap-1.5">
            <h3 className="truncate text-base font-bold">{company.trade_name || company.company_name}</h3>
            <div className="flex flex-wrap gap-1.5">
              {company.business_type_label && <Badge>{company.business_type_label}</Badge>}
              {company.company_size_label && <Badge>{company.company_size_label}</Badge>}
            </div>
          </div>
        </div>
        <div className="mt-4 border-t border-line pt-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-fg-muted">Giới thiệu</p>
          <CompanyDescription description={company.description} />
        </div>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
        <Panel title="Hồ sơ pháp lý">
          <DescriptionList
            columns={2}
            items={[
              { key: 'company_name', label: 'Tên đăng ký', value: company.company_name },
              { key: 'trade_name', label: 'Tên giao dịch', value: company.trade_name },
              { key: 'tax_code', label: 'Mã số thuế', value: company.tax_code || 'Không có quyền xem' },
              { key: 'business_type', label: 'Loại hình', value: company.business_type_label },
              { key: 'company_size', label: 'Quy mô', value: company.company_size_label },
              { key: 'founded_year', label: 'Năm thành lập', value: company.founded_year },
              { key: 'address', label: 'Địa chỉ', value: company.address, full: true },
              {
                key: 'industries',
                label: 'Lĩnh vực',
                full: true,
                value: company.industries?.length ? (
                  <div className="flex flex-wrap gap-1">
                    {company.industries.map((industry) => (
                      <Badge key={industry.id} tone={industry.is_primary ? 'success' : 'neutral'}>
                        {industry.name}{industry.is_primary ? ' · chính' : ''}
                      </Badge>
                    ))}
                  </div>
                ) : null,
              },
            ]}
          />
        </Panel>

        <div className="grid content-start gap-4">
          <Panel title="Tổ chức nhà tuyển dụng">
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                [company.recruiter_count, 'Tổng NTD'],
                [company.owner_count, 'Quản lý'],
                [company.member_count, 'Member'],
              ].map(([value, label]) => (
                <div key={label} className="grid rounded-lg bg-subtle px-2 py-2.5">
                  <strong className="text-lg">{value}</strong>
                  <span className="text-xs text-fg-muted">{label}</span>
                </div>
              ))}
            </div>
            {warning && <Alert className="mt-3" tone="warning" title={warning} />}
          </Panel>
          <Panel title="Liên hệ">
            <DescriptionList
              layout="inline"
                items={[
                { key: 'website', label: 'Website', value: company.website_url },
                { key: 'email', label: 'Email', value: company.email || 'Không có quyền xem' },
                { key: 'phone', label: 'Điện thoại', value: company.phone },
              ]}
            />
          </Panel>
          <Panel title="Nguồn tạo">
            <DescriptionList
              layout="inline"
                items={[
                { key: 'created_by', label: 'Người tạo', value: company.created_by?.full_name || company.created_by?.email },
                { key: 'created_at', label: 'Ngày tạo', value: formatDate(company.created_at) },
                { key: 'updated_at', label: 'Cập nhật', value: formatDate(company.updated_at) },
              ]}
            />
          </Panel>
        </div>
      </div>
    </div>
  )
}
