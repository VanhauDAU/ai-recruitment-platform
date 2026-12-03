import { useQuery } from '@tanstack/react-query'
import { GlobeIcon } from 'lucide-react'
import { ACCOUNT_STATUS_LABELS } from '@/entities/account/admin-account'
import { domainClaimStatusPresentation, formatDomainClaimDate } from '@/entities/account/employer-profile'
import {
  adminCompanyDomainClaimKeys,
  getAdminCompanyDomainClaim,
  verificationStatusMeta,
} from '@/entities/company/admin-employer-verification'
import { useRealtimeOpen } from '@/shared/api/use-realtime'
import { Badge, DescriptionList, QueryState, Sheet, Timeline } from '@/shared/ui/core'
import { METHOD_LABELS } from '../model/domain-review-options'

const LEGAL_METHOD_LABELS = {
  business_registration: 'Giấy đăng ký doanh nghiệp',
  authorization_and_id: 'Ủy quyền + giấy tờ định danh',
}
const EVENT_LABELS = {
  challenge_created: 'Đã tạo mã DNS',
  challenge_rotated: 'Đã đổi mã DNS',
  dns_check_passed: 'Kiểm tra DNS thành công',
  dns_check_failed: 'Kiểm tra DNS chưa đạt',
  manual_review_requested: 'Đã yêu cầu duyệt thủ công',
  manual_approved: 'Đã duyệt thủ công',
  manual_rejected: 'Đã từ chối duyệt thủ công',
  grace_started: 'Bắt đầu thời gian gia hạn',
  reverified: 'Đã xác minh lại',
  revoked: 'Đã thu hồi',
  expired: 'Đã hết hiệu lực',
}
const yesNo = (value) => (value ? 'Có' : 'Chưa')

function Section({ title, items }) {
  return (
    <section className="grid gap-3 border-t border-line pt-4">
      <h3 className="m-0 text-sm font-semibold">{title}</h3>
      <DescriptionList columns={2} emptyValue="—" items={items} />
    </section>
  )
}

function ClaimDetail({ claim }) {
  const status = domainClaimStatusPresentation(claim)
  const profile = claim.requester_profile || {}
  const date = formatDomainClaimDate
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="m-0 flex items-center gap-2 text-base font-semibold">
            <GlobeIcon aria-hidden className="size-4 shrink-0 text-brand-strong" />
            <span className="break-all">{claim.domain}</span>
          </p>
          <p className="m-0 mt-1 text-sm text-fg-muted">{claim.company_name}</p>
        </div>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>

      <Section
        title="Doanh nghiệp"
        items={[
          { label: 'Mã công ty', value: claim.company },
          { label: 'Mã số thuế', value: claim.company_tax_code },
          { label: 'Email công ty', value: claim.company_email },
          { label: 'Số điện thoại', value: claim.company_phone },
          { label: 'Website', value: claim.company_website_url },
        ]}
      />
      <Section
        title="Người yêu cầu"
        items={[
          { label: 'Email', value: claim.requested_by_email },
          { label: 'Trạng thái tài khoản', value: ACCOUNT_STATUS_LABELS[claim.requested_by_status] || claim.requested_by_status },
          { label: 'Email đã xác thực', value: yesNo(claim.requested_by_email_verified) },
          { label: 'Số điện thoại đã xác thực', value: yesNo(profile.phone_verified) },
          { label: 'Mã hồ sơ NTD', value: profile.public_id },
          { label: 'Vai trò công ty', value: profile.company_role },
          { label: 'Hồ sơ pháp lý', value: profile.legal_status && verificationStatusMeta(profile.legal_status).label },
          { label: 'Phương thức pháp lý', value: LEGAL_METHOD_LABELS[profile.legal_method] || profile.legal_method },
        ]}
      />
      <Section
        title="Bằng chứng và vòng đời"
        items={[
          { label: 'Phương thức', value: METHOD_LABELS[claim.method] || claim.method },
          { label: 'Tên bản ghi TXT', value: claim.txt_name },
          { label: 'Tạo lúc', value: date(claim.created_at) },
          { label: 'Cập nhật lúc', value: date(claim.updated_at) },
          { label: 'Mã DNS hết hạn', value: date(claim.challenge_expires_at) },
          { label: 'Yêu cầu duyệt thủ công', value: date(claim.manual_review_requested_at) },
          { label: 'Xác minh lúc', value: date(claim.verified_at) },
          { label: 'Kiểm tra gần nhất', value: date(claim.last_checked_at) },
          { label: 'Kiểm tra tiếp theo', value: date(claim.next_check_at) },
          { label: 'Gia hạn đến', value: date(claim.grace_expires_at) },
          { label: 'Hết hiệu lực', value: date(claim.expires_at) },
          { label: 'Phiên bản', value: `${claim.revision ?? '—'} / khóa ${claim.lock_version ?? '—'}` },
        ]}
      />
      <Section
        title="Quyết định gần nhất"
        items={[
          { label: 'Người duyệt', value: claim.reviewer_email },
          { label: 'Lý do', value: claim.review_reason, full: true },
        ]}
      />
      <section className="grid gap-3 border-t border-line pt-4">
        <h3 className="m-0 text-sm font-semibold">Lịch sử xử lý</h3>
        {claim.events?.length ? (
          <Timeline
            items={claim.events.map((event) => ({
              key: event.public_id,
              title: EVENT_LABELS[event.event_type] || event.event_type,
              time: date(event.created_at),
              description: [event.actor_email, event.payload?.reason].filter(Boolean).join(' · '),
              tone: /approved|passed/.test(event.event_type) ? 'success' : undefined,
            }))}
          />
        ) : <p className="m-0 text-sm text-fg-muted">Chưa có sự kiện audit.</p>}
      </section>
    </div>
  )
}

/** Toàn bộ dữ kiện và lịch sử của một yêu cầu xác minh tên miền. */
export default function AdminCompanyDomainDetailSheet({ publicId, onClose }) {
  const live = useRealtimeOpen()
  const detailQuery = useQuery({
    queryKey: adminCompanyDomainClaimKeys.detail(publicId),
    queryFn: ({ signal }) => getAdminCompanyDomainClaim(publicId, { signal }),
    enabled: Boolean(publicId),
    refetchInterval: publicId && !live ? 10_000 : false,
    refetchOnWindowFocus: 'always',
    staleTime: 0,
  })

  return (
    <Sheet open={Boolean(publicId)} onClose={onClose} size="md" title="Chi tiết xác minh tên miền">
      {publicId && (
        <QueryState query={detailQuery} errorTitle="Không tải được chi tiết domain">
          {(claim) => <ClaimDetail claim={claim} />}
        </QueryState>
      )}
    </Sheet>
  )
}
