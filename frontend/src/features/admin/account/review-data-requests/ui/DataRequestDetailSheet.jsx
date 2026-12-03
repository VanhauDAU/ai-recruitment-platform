import { useQuery } from '@tanstack/react-query'
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { dataRequestKeys, getAdminDataRequestDetail } from '@/entities/account/data-request'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'
import { Alert, Button, EmptyState, IconButton, QueryState, Sheet, SkeletonText } from '@/shared/ui/core'
import DataRequestDetailAudit from './DataRequestDetailAudit'
import { AccountInfoSection, DetailSummary, FootprintSection, RequestInfoSection } from './DataRequestDetailSections'

function DetailBody({ detail, origin, onSelect }) {
  const account = detail.account_detail || detail.account
  const blockers = detail.blockers || []
  const accountRoute = account.public_id
    ? adminPath(`${account.role === 'employer' ? '/nha-tuyen-dung' : '/tai-khoan'}/${account.public_id}`)
    : null
  return (
    <div className="grid gap-6">
      <DetailSummary detail={detail} account={account} />
      {blockers.length > 0 && <Alert tone="danger" title={m.admin_privacy_detail_blocker_title()}>{blockers.join(' · ')}</Alert>}
      <RequestInfoSection detail={detail} />
      <AccountInfoSection account={account} accountRoute={accountRoute} origin={origin} />
      <FootprintSection account={account} footprint={detail.footprint || {}} isErasure={detail.kind === 'erasure'} />
      <DataRequestDetailAudit detail={detail} account={account} onSelect={onSelect} />
    </div>
  )
}

/** Xem đầy đủ một yêu cầu (chủ thể, phạm vi dữ liệu, kiểm toán) mà không rời hàng chờ; chuyển qua lại giữa các dòng. */
export default function DataRequestDetailSheet({
  publicId,
  onClose,
  onSelect,
  onStep,
  canStepPrev = false,
  canStepNext = false,
  onDecide,
  busy = false,
  origin,
}) {
  const open = Boolean(publicId)
  const query = useQuery({
    queryKey: dataRequestKeys.adminDetail(publicId),
    queryFn: ({ signal }) => getAdminDataRequestDetail(publicId, { signal }),
    enabled: open,
  })
  const detail = query.data
  const blocked = (detail?.blockers || []).length > 0

  return (
    <Sheet
      open={open}
      onClose={onClose}
      size="md"
      title={m.admin_privacy_detail_title()}
      description={publicId && <CodeBadge code={publicId} />}
      actions={onStep && (
        <div className="flex gap-1">
          <IconButton size="sm" label={m.admin_privacy_detail_prev()} disabled={!canStepPrev} onClick={() => onStep(-1)}>
            <ChevronLeftIcon aria-hidden />
          </IconButton>
          <IconButton size="sm" label={m.admin_privacy_detail_next()} disabled={!canStepNext} onClick={() => onStep(1)}>
            <ChevronRightIcon aria-hidden />
          </IconButton>
        </div>
      )}
      footer={detail?.status === 'pending' && (
        <div className="flex flex-wrap justify-end gap-2">
          <Button danger disabled={busy} onClick={() => onDecide(detail, 'reject')}>{m.admin_privacy_reject()}</Button>
          <Button
            variant="primary"
            danger={detail.kind === 'erasure'}
            disabled={busy || blocked}
            title={blocked ? detail.blockers[0] : undefined}
            onClick={() => onDecide(detail, 'complete')}
          >
            {m.admin_privacy_complete()}
          </Button>
        </div>
      )}
    >
      <QueryState
        query={query}
        skeleton={<SkeletonText lines={12} />}
        errorTitle={m.admin_privacy_detail_load_failed()}
        empty={<EmptyState compact title={m.admin_privacy_detail_not_found()} />}
      >
        {(data) => <DetailBody detail={data} origin={origin} onSelect={onSelect} />}
      </QueryState>
    </Sheet>
  )
}
