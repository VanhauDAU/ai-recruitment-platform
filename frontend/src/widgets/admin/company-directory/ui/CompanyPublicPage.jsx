import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLinkIcon } from 'lucide-react'
import { Suspense, useState } from 'react'
import {
  adminCompanyKeys,
  getAdminCompanyPublicPage,
  setAdminCompanyContentReview,
  setAdminCompanyPolicyHold,
} from '@/entities/company/admin-company'
import { CompanyProfileView } from '@/entities/company/company'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { MAIN_PORTAL_URL } from '@/shared/config/portals'
import { formatDateTime } from '@/shared/lib/date-time'
import { useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Alert, Badge, Button, LinkButton, QueryState, SkeletonBlock } from '@/shared/ui/core'
import ActionDialog from '@/shared/ui/confirm-action/ActionDialog'
import ReasonField from '@/shared/ui/confirm-action/ReasonField'
import { Panel } from '@/shared/ui/layout'

const ACTION_COPY = {
  apply: {
    title: 'Tạm ẩn trang công ty',
    confirm: 'Tạm ẩn trang',
    reasonLabel: 'Lý do tạm ẩn',
    success: 'Đã tạm ẩn trang công ty khỏi các bề mặt công khai.',
  },
  release: {
    title: 'Khôi phục trang công ty',
    confirm: 'Khôi phục hiển thị',
    reasonLabel: 'Lý do khôi phục',
    success: 'Đã khôi phục hiển thị trang công ty.',
  },
  require: {
    title: 'Bật duyệt trước nội dung',
    confirm: 'Bật duyệt trước',
    reasonLabel: 'Lý do bật duyệt trước',
    success: 'Từ giờ nội dung trang của công ty phải chờ duyệt trước khi lên trang.',
  },
  release_review: {
    title: 'Tắt duyệt trước nội dung',
    confirm: 'Tắt duyệt trước',
    reasonLabel: 'Lý do tắt duyệt trước',
    success: 'Nội dung trang của công ty lại được đăng ngay và hậu kiểm.',
  },
}
const ACTION_DESCRIPTIONS = {
  apply: (name) => `Trang của ${name} sẽ trả 404 và bị loại khỏi danh bạ, gợi ý và sitemap cho tới khi được khôi phục.`,
  release: (name) => `Trang của ${name} sẽ hiển thị lại trên các bề mặt công khai.`,
  require: (name) => `Mỗi lần ${name} sửa nội dung trang sẽ thành yêu cầu cập nhật chờ quản trị viên duyệt.`,
  release_review: (name) => `${name} sửa nội dung trang sẽ lên trang ngay; quản trị viên xem lại ở mục Thay đổi nội dung.`,
}
// Dữ liệu việc làm và công ty tương tự thuộc trang công khai; bản xem trước chỉ đánh dấu vị trí.
const PREVIEW_SLOTS = {
  jobs: <p className="text-sm text-fg-muted">Danh sách việc làm đang tuyển hiển thị tại đây trên trang công khai.</p>,
  similar_companies: <p className="text-sm text-fg-muted">Công ty cùng lĩnh vực được gợi ý trên trang công khai.</p>,
}

function saveAction(publicId, action, reason) {
  if (action === 'require') return setAdminCompanyContentReview(publicId, { action: 'require', reason })
  if (action === 'release_review') return setAdminCompanyContentReview(publicId, { action: 'release', reason })
  return setAdminCompanyPolicyHold(publicId, { action, reason })
}

function holdSummary(hold) {
  const by = hold.actor_name ? `, tạm ẩn bởi ${hold.actor_name}` : ''
  return `Trang trả 404 từ ${formatDateTime(hold.at, { dateStyle: 'medium', fallback: '' })}${by}. Lý do: ${hold.reason}`
}

/** Tab "Trang công khai": xem trước đúng nội dung ứng viên thấy, tạm ẩn và bật/tắt duyệt trước. */
export default function CompanyPublicPage({ company }) {
  const queryClient = useQueryClient()
  const form = useAppForm({ defaultValues: { reason: '' } })
  // Giữ `action` khi đóng để tiêu đề và nút không đổi chữ trong lúc hộp thoại đang khép.
  const [dialog, setDialog] = useState({ action: 'apply', open: false })
  const copy = ACTION_COPY[dialog.action]
  const queryKey = adminCompanyKeys.publicPage(company.public_id)
  const pageQuery = useQuery({ queryKey, queryFn: ({ signal }) => getAdminCompanyPublicPage(company.public_id, { signal }) })
  const openDialog = (action) => {
    form.reset({ reason: '' })
    setDialog({ action, open: true })
  }
  const closeDialog = () => setDialog((current) => ({ ...current, open: false }))
  const mutation = useMutation({
    mutationFn: ({ reason }) => saveAction(company.public_id, dialog.action, reason.trim()),
    onSuccess: (page) => {
      queryClient.setQueryData(queryKey, page)
      message.success(copy.success)
      closeDialog()
    },
    onError: (error) => message.error(getApiErrorMessage(error, 'Không thể cập nhật trạng thái trang công ty.')),
  })

  return (
    <Panel title="Trang công khai" description="Bản xem trước dùng đúng nội dung ứng viên nhìn thấy trên trang công ty.">
      <QueryState query={pageQuery} skeleton={<SkeletonBlock rows={4} />} errorTitle="Không thể tải trang công khai của công ty.">
        {(page) => (
          <div className="grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={page.policy_hold.active ? 'danger' : 'success'}>{page.policy_hold.active ? 'Đang tạm ẩn' : 'Đang hiển thị'}</Badge>
                <Badge tone={page.is_indexable ? 'info' : 'neutral'}>{page.is_indexable ? 'Được index' : 'Không index'}</Badge>
                <Badge tone={page.content_review_required ? 'warning' : 'neutral'}>
                  {page.content_review_required ? 'Nội dung: duyệt trước' : 'Nội dung: đăng ngay, hậu kiểm'}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                {!page.policy_hold.active && (
                  <LinkButton size="sm" variant="ghost" icon={<ExternalLinkIcon aria-hidden />} href={`${MAIN_PORTAL_URL.replace(/\/$/, '')}${page.public_path}`}>
                    Mở trang công khai
                  </LinkButton>
                )}
                <Button size="sm" onClick={() => openDialog(page.content_review_required ? 'release_review' : 'require')}>
                  {page.content_review_required ? 'Tắt duyệt trước' : 'Bật duyệt trước'}
                </Button>
                <Button size="sm" danger={!page.policy_hold.active} onClick={() => openDialog(page.policy_hold.active ? 'release' : 'apply')}>
                  {page.policy_hold.active ? 'Khôi phục hiển thị' : 'Tạm ẩn trang'}
                </Button>
              </div>
            </div>
            {page.policy_hold.active && <Alert tone="warning" title={holdSummary(page.policy_hold)} />}
            <div className="rounded-xl border border-line bg-subtle p-4">
              <Suspense fallback={<SkeletonBlock rows={4} />}>
                <CompanyProfileView profile={page.profile} slots={PREVIEW_SLOTS} preview />
              </Suspense>
            </div>
          </div>
        )}
      </QueryState>
      <ActionDialog
        open={dialog.open}
        form={form}
        title={copy.title}
        submitLabel={copy.confirm}
        tone={dialog.action === 'apply' || dialog.action === 'require' ? 'danger' : 'default'}
        loading={mutation.isPending}
        onCancel={closeDialog}
        onSubmit={mutation.mutate}
      >
        <p className="action-dialog__lead">{ACTION_DESCRIPTIONS[dialog.action](company.company_name)}</p>
        <ReasonField label={copy.reasonLabel} minLength={10} maxLength={500} rows={4} />
      </ActionDialog>
    </Panel>
  )
}
