import { ExternalLinkIcon, PencilIcon, UploadIcon } from 'lucide-react'
import { useState } from 'react'
import { companyValueLabel } from '@/entities/account/employer-profile'
import { CompanyUpdateRequestBadge } from '@/entities/company/employer-company-page'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { formatDateTime } from '@/shared/lib/date-time'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'
import ConfirmAction from '@/shared/ui/confirm-action/ConfirmAction'
import { Alert, Avatar, Badge, Button, DescriptionList, Lightbox, SkeletonText, TextLink } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import RichContent from '@/shared/ui/rich-text/RichContent'
import { documentLabel } from '../model/company-documents'

const sizeLabel = (size) => (size ? m.employer_company_size_employees({ size }) : '')
const listValue = (field, value) => (Array.isArray(value) ? value.map((item) => companyValueLabel(field, item)).join(', ') : value) || ''
const richValue = (html) => (html ? <RichContent html={html} /> : '')

/** Nhãn của nút sửa theo yêu cầu đang mở (bổ sung giấy tờ, sửa và gửi lại, tạo mới…). */
function editLabel(request) {
  if (request.documents.length) return m.employer_company_update_add_documents()
  if (request.inReview) return m.employer_company_request_in_review()
  if (request.editable) {
    return request.editable.status === 'changes_requested' ? m.employer_company_update_edit_resubmit() : m.employer_company_update_edit_request()
  }
  return m.employer_company_update_create_request()
}

/** "Yêu cầu của tôi": trạng thái yêu cầu cập nhật gần nhất, nút sửa/tạo và rút yêu cầu. */
function MyUpdateRequest({ request, onEdit }) {
  const { query, latest } = request
  const submittedAt = formatDateTime(latest?.submitted_at, { dateStyle: 'medium', fallback: '' })
  const rejection = latest?.status === 'rejected'
    ? latest.rejection_reason || latest.review_note || m.employer_company_update_no_reason()
    : ''
  return (
    <section
      aria-label={m.employer_company_update_mine()}
      aria-busy={query.isPending || undefined}
      className="flex flex-col gap-3 rounded-xl border border-line bg-subtle px-4 py-3 sm:flex-row sm:items-center"
    >
      {query.isPending && query.isFetching ? <SkeletonText lines={1} className="flex-1" /> : (
        <>
          <div className="min-w-0 flex-1 text-sm">
            <h2 className="m-0 text-sm font-semibold text-fg">{m.employer_company_update_mine()}</h2>
            {query.isError && <p className="m-0 text-fg-muted">{m.employer_company_update_status_unknown()}</p>}
            {!query.isError && submittedAt && <p className="m-0 text-fg-muted">{m.employer_company_update_last_sent({ date: submittedAt })}</p>}
            {!query.isError && rejection && <p className="m-0 text-danger">{m.employer_company_update_rejection({ reason: rejection })}</p>}
          </div>
          {!query.isError && (
            <div className="flex flex-wrap items-center gap-2">
              {request.documents.length
                ? <Badge tone="warning">{m.employer_company_update_needs_documents()}</Badge>
                : <CompanyUpdateRequestBadge status={latest?.status} />}
              <Button
                size="sm"
                icon={request.documents.length ? <UploadIcon aria-hidden /> : <PencilIcon aria-hidden />}
                disabled={request.writeLocked || request.inReview}
                onClick={onEdit}
              >
                {editLabel(request)}
              </Button>
              {request.canWithdraw && (
                <ConfirmAction
                  title={m.employer_company_request_withdraw_title()}
                  description={<>{m.employer_company_update_withdraw_confirm()}<br />{m.employer_company_update_withdraw_hint()}</>}
                  confirmText={m.employer_company_request_withdraw()}
                  cancelText={m.employer_company_close()}
                  danger
                  onConfirm={() => request.withdraw.mutateAsync()}
                >
                  <Button size="sm" variant="ghost" danger disabled={request.writeLocked}>{m.employer_company_request_withdraw()}</Button>
                </ConfirmAction>
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}

/**
 * Chế độ xem của công ty đang liên kết: một vùng thông báo (lỗi đồng bộ yêu cầu → giấy tờ bị trả
 * lại → `notice` của trang), yêu cầu cập nhật của tôi và hồ sơ công ty.
 */
export default function LinkedCompanyPanel({ profile, request, notice, onEdit }) {
  const company = profile.company
  const [viewing, setViewing] = useState(null)
  const images = (company.images || []).map((image) => ({ src: image.image_url, alt: m.employer_company_image_alt() }))
  const industries = company.industries_detail || []
  const alert = request.query.isError ? (
    <Alert
      tone="danger"
      title={m.employer_company_update_load_error()}
      action={<Button size="sm" loading={request.query.isFetching} onClick={() => request.query.refetch()}>{m.employer_company_retry()}</Button>}
    >
      {m.employer_company_update_load_error_hint()}
    </Alert>
  ) : request.documents.length ? (
    <Alert
      tone="warning"
      title={m.employer_company_update_documents_requested()}
      action={<Button size="sm" variant="primary" icon={<UploadIcon aria-hidden />} disabled={request.writeLocked} onClick={onEdit}>{m.employer_company_update_add_documents_now()}</Button>}
    >
      <ul className="m-0 grid list-none gap-1 p-0">
        {request.documents.map((document) => (
          <li key={document.public_id || document.id}>
            <strong>{documentLabel(document)}:</strong> {document.review_note || m.employer_company_update_document_default_note()}
          </li>
        ))}
      </ul>
    </Alert>
  ) : notice

  return (
    <div className="grid gap-4">
      {alert}
      <MyUpdateRequest request={request} onEdit={onEdit} />
      <Panel>
        <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start">
          <Avatar variant="logo" size={64} src={company.logo_url || undefined} name={company.company_name} />
          <div className="grid min-w-0 flex-1 gap-1">
            <h2 className="m-0 break-words text-lg font-semibold text-fg">{company.company_name}</h2>
            <p className="m-0 text-sm text-fg-muted">
              {company.address || m.employer_company_address_unknown()} · {sizeLabel(company.company_size) || m.employer_company_size_unknown()}
            </p>
            <p className="m-0 text-xs text-fg-subtle">{m.employer_company_linked_fixed_note()}</p>
            <TextLink to={employerAppPath('/trang-cong-ty')} className="w-fit text-sm">{m.employer_company_customize_public_page()}</TextLink>
          </div>
        </div>
        <div className="mt-5 border-t border-line pt-5">
          <DescriptionList
            columns={2}
            emptyValue="—"
            items={[
              company.code && { key: 'code', label: m.ui_code_company(), value: <CodeBadge code={company.code} /> },
              { key: 'tax', label: m.employer_company_tax_code(), value: company.tax_code },
              {
                key: 'website',
                label: 'Website',
                value: company.has_no_website ? m.employer_company_no_website() : company.website_url && (
                  <TextLink href={company.website_url} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 break-all">
                    {company.website_url} <ExternalLinkIcon aria-hidden className="size-3.5 shrink-0" />
                  </TextLink>
                ),
              },
              { key: 'industries', label: m.employer_company_industries(), value: industries.map((item) => item.name).join(', ') },
              { key: 'primary', label: m.employer_company_primary_industry(), value: industries.find((item) => item.is_primary)?.name },
              { key: 'size', label: m.employer_company_size(), value: sizeLabel(company.company_size) },
              { key: 'markets', label: m.employer_company_markets(), value: listValue('markets', company.markets) },
              { key: 'customers', label: m.employer_company_target_customers(), value: listValue('target_customers', company.target_customers) },
              { key: 'email', label: 'Email', value: company.email },
              { key: 'phone', label: m.employer_company_phone(), value: company.phone },
              { key: 'address', label: m.employer_company_address(), value: company.address, full: true },
              { key: 'description', label: m.employer_company_description(), value: richValue(company.description), full: true },
              { key: 'benefits', label: m.employer_company_employee_benefits(), value: richValue(company.employee_benefits), full: true },
              images.length > 0 && {
                key: 'images',
                label: m.employer_company_images(),
                full: true,
                value: (
                  <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3 lg:grid-cols-4">
                    {images.map((image, index) => (
                      <li key={image.src} className="aspect-[3/2] overflow-hidden rounded-lg border border-line">
                        <button type="button" className="block size-full cursor-zoom-in" onClick={() => setViewing(index)}>
                          <img src={image.src} alt={image.alt} className="size-full object-cover" loading="lazy" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ),
              },
            ]}
          />
        </div>
      </Panel>
      <Lightbox images={images} index={viewing} onIndexChange={setViewing} onClose={() => setViewing(null)} />
    </div>
  )
}
