import { LeftOutlined, RightOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { Alert, Button, Drawer, Empty, Skeleton, Space, Tooltip } from 'antd'
import { dataRequestKeys, getAdminDataRequestDetail } from '@/entities/account/data-request'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'
import { LoadingState } from '@/shared/ui/core'
import DataRequestDetailAudit from './DataRequestDetailAudit'
import {
  AccountInfoSection,
  DetailHero,
  FootprintSection,
  RequestInfoSection,
} from './DataRequestDetailSections'

/** Drawer xem đầy đủ thông tin yêu cầu dữ liệu cá nhân, tác động và lịch sử kiểm toán. */
export default function DataRequestDetailDrawer({
  publicId,
  open,
  canStepPrev = false,
  canStepNext = false,
  onStep,
  onSelectRequest,
  onClose,
  onDecide,
  busy = false,
  origin,
}) {
  const detailQuery = useQuery({
    queryKey: dataRequestKeys.adminDetail(publicId),
    queryFn: ({ signal }) => getAdminDataRequestDetail(publicId, { signal }),
    enabled: open && Boolean(publicId),
  })

  const detail = detailQuery.data
  const account = detail?.account_detail || detail?.account
  const footprint = detail?.footprint || {}
  const blockers = detail?.blockers || []
  const isPending = detail?.status === 'pending'
  const isErasure = detail?.kind === 'erasure'
  const accountRoute = account?.public_id
    ? adminPath(`${account.role === 'employer' ? '/nha-tuyen-dung' : '/tai-khoan'}/${account.public_id}`)
    : null

  return (
    <Drawer
      destroyOnHidden
      extra={onStep ? (
        <Space size={4}>
          <Button
            aria-label={m.admin_privacy_detail_prev()}
            disabled={!canStepPrev}
            icon={<LeftOutlined />}
            onClick={() => onStep(-1)}
          />
          <Button
            aria-label={m.admin_privacy_detail_next()}
            disabled={!canStepNext}
            icon={<RightOutlined />}
            onClick={() => onStep(1)}
          />
        </Space>
      ) : null}
      footer={isPending ? (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button danger disabled={busy} onClick={() => onDecide(detail, 'reject')}>
            {m.admin_privacy_reject()}
          </Button>
          <Tooltip title={blockers[0] || undefined}>
            <span>
              <Button
                danger={isErasure}
                disabled={busy || blockers.length > 0}
                onClick={() => onDecide(detail, 'complete')}
                type="primary"
              >
                {m.admin_privacy_complete()}
              </Button>
            </span>
          </Tooltip>
        </div>
      ) : null}
      onClose={onClose}
      open={open}
      size={720}
      styles={{ wrapper: { maxWidth: '100vw' } }}
      title={(
        <div className="flex flex-wrap items-center gap-2">
          <span>{m.admin_privacy_detail_title()}</span>
          {publicId && <CodeBadge code={publicId} size="sm" />}
        </div>
      )}
    >
      {detailQuery.isLoading && <LoadingState delay={600} fallback={<Skeleton active paragraph={{ rows: 12 }} />} />}

      {detailQuery.isError && (
        <Alert
          action={<Button onClick={() => detailQuery.refetch()} size="small">{m.admin_privacy_retry()}</Button>}
          description={getApiErrorMessage(detailQuery.error)}
          showIcon
          title={m.admin_privacy_detail_load_failed()}
          type="error"
        />
      )}

      {!detailQuery.isLoading && !detailQuery.isError && !detail && (
        <Empty description={m.admin_privacy_detail_not_found()} />
      )}

      {detail && account && (
        <div className="space-y-4">
          <DetailHero account={account} detail={detail} />

          {blockers.length > 0 && (
            <Alert
              description={(
                <ul className="m-0 list-disc pl-4">
                  {blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}
                </ul>
              )}
              showIcon
              title={m.admin_privacy_detail_blocker_title()}
              type="error"
            />
          )}

          <RequestInfoSection detail={detail} />
          <AccountInfoSection account={account} accountRoute={accountRoute} origin={origin} />
          <FootprintSection account={account} footprint={footprint} isErasure={isErasure} />
          <DataRequestDetailAudit
            account={account}
            detail={detail}
            onSelectRequest={onSelectRequest}
          />
        </div>
      )}
    </Drawer>
  )
}
