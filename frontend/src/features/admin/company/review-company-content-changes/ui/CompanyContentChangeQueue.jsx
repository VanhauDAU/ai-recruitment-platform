import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FilePenLineIcon } from 'lucide-react'
import { useState } from 'react'
import {
  adminCompanyKeys,
  getAdminCompanyContentChanges,
  markAdminCompanyContentChangesReviewed,
  revertAdminCompanyContentChange,
} from '@/entities/company/admin-company'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { formatDateTime } from '@/shared/lib/date-time'
import { toast } from '@/shared/lib/toast'
import { Badge, Button, EmptyState, Pagination, QueryState, SearchInput, Segmented, TextLink } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Toolbar } from '@/shared/ui/layout'
import ContentChangeDiff from './ContentChangeDiff'
import RevertContentChangeDialog from './RevertContentChangeDialog'

const PAGE_SIZE = 20
const SECTION_LABELS = {
  hero: 'Đầu trang',
  about: 'Giới thiệu',
  benefits: 'Phúc lợi',
  culture: 'Văn hoá',
  gallery: 'Thư viện ảnh',
  video: 'Video',
  social_links: 'Mạng xã hội',
  offices: 'Văn phòng',
}
const STATUS_OPTIONS = [
  { value: 'unreviewed', label: 'Chưa xem', tone: 'warning' },
  { value: 'reverted', label: 'Đã hoàn tác', tone: 'danger' },
  { value: 'reviewed', label: 'Đã xem', tone: 'success' },
  { value: 'all', label: 'Tất cả' },
]
const EXPORT_COLUMNS = [
  { label: m.admin_content_change_csv_company(), value: (row) => row.company?.name },
  { label: m.admin_content_change_csv_sections(), value: (row) => row.sections.map((section) => SECTION_LABELS[section] || section) },
  { key: 'actor_email', label: m.admin_content_change_csv_actor() },
  { key: 'created_at', label: m.admin_content_change_csv_created() },
  { label: m.admin_content_change_csv_status(), value: (row) => STATUS_OPTIONS.find((item) => item.value === row.status)?.label || row.status_label },
  { key: 'review_note', label: m.admin_content_change_csv_note() },
]

/**
 * Hậu kiểm nội dung trang công ty: nhà tuyển dụng đăng ngay, quản trị viên xem
 * lại theo lô, đánh dấu đã xem hoặc hoàn tác kèm lý do. `companyPublicId` lọc
 * theo một công ty. Máy chủ không nhận `ordering`: mới nhất trước.
 */
export default function CompanyContentChangeQueue({ companyPublicId }) {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState('unreviewed')
  const [input, setInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState([])
  const [reverting, setReverting] = useState(null)
  const params = {
    page,
    status,
    ...(search && { q: search }),
    ...(companyPublicId && { company: companyPublicId }),
  }
  const query = useQuery({
    queryKey: adminCompanyKeys.contentChanges(params),
    queryFn: ({ signal }) => getAdminCompanyContentChanges(params, { signal }),
    placeholderData: keepPreviousData,
  })
  const refresh = () => queryClient.invalidateQueries({ queryKey: adminCompanyKeys.all })
  const markReviewed = useMutation({
    mutationFn: markAdminCompanyContentChangesReviewed,
    onSuccess: ({ count }) => {
      setSelected([])
      toast.success(`Đã đánh dấu ${count} thay đổi là đã xem.`)
      refresh()
    },
    onError: (error) => toast.error(getApiErrorMessage(error, 'Không thể đánh dấu đã xem.')),
  })
  const revert = useMutation({
    mutationFn: (values) => revertAdminCompanyContentChange(reverting.public_id, values),
    onSuccess: () => {
      toast.success('Đã hoàn tác và thông báo cho nhà tuyển dụng.')
      setReverting(null)
      setSelected((ids) => ids.filter((id) => id !== reverting.public_id))
      refresh()
    },
    onError: (error) => toast.error(getApiErrorMessage(error, 'Không thể hoàn tác thay đổi.')),
  })
  const unreviewed = status === 'unreviewed'
  const applySearch = (value) => {
    setSearch(value.trim())
    setPage(1)
  }

  const columns = [
    !companyPublicId && {
      key: 'company',
      title: 'Công ty',
      card: 'title',
      render: (row) => (
        <span className="flex flex-wrap items-center gap-1.5 font-semibold">
          <TextLink to={adminPath(`/cong-ty/${row.company.public_id}?tab=public-page`)}>{row.company.name}</TextLink>
          {row.company.content_review_required && <Badge tone="warning">Duyệt trước</Badge>}
        </span>
      ),
    },
    {
      key: 'sections',
      title: 'Khối đã sửa',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {row.sections.map((section) => <Badge key={section}>{SECTION_LABELS[section] || section}</Badge>)}
        </div>
      ),
    },
    {
      key: 'actor',
      title: 'Người sửa',
      render: (row) => (
        <div className="grid min-w-0">
          <span className="truncate">{row.actor_email}</span>
          <span className="text-xs text-fg-muted">{formatDateTime(row.created_at, { dateStyle: 'medium' })}</span>
        </div>
      ),
    },
    {
      key: 'status',
      title: 'Trạng thái',
      render: (row) => {
        const option = STATUS_OPTIONS.find((item) => item.value === row.status)
        return (
          <div className="grid justify-items-start gap-1">
            <Badge tone={option?.tone}>{option?.label || row.status_label}</Badge>
            {row.review_note && <span className="text-xs text-fg-muted">{row.review_note}</span>}
          </div>
        )
      },
    },
    {
      key: 'actions',
      title: '',
      align: 'right',
      card: 'plain',
      render: (row) => row.status === 'unreviewed' && (
        <div className="flex justify-end gap-2">
          <Button size="sm" loading={markReviewed.isPending && markReviewed.variables?.includes(row.public_id)} onClick={() => markReviewed.mutate([row.public_id])}>
            Đã xem
          </Button>
          <Button size="sm" danger onClick={() => setReverting(row)}>Hoàn tác</Button>
        </div>
      ),
    },
  ].filter(Boolean)
  const table = (rows) => (
    <DataTable
      columns={columns}
      rows={rows}
      loading={query.isPending}
      selectedKeys={unreviewed ? selected : undefined}
      onSelectionChange={unreviewed ? setSelected : undefined}
      bulkActions={(
        <Button size="sm" variant="primary" loading={markReviewed.isPending && markReviewed.variables?.length > 1} onClick={() => markReviewed.mutate(selected)}>
          {`Đánh dấu đã xem (${selected.length})`}
        </Button>
      )}
      renderExpanded={(row) => <ContentChangeDiff fields={row.changed_fields} />}
      className={query.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
    />
  )

  return (
    <>
      <Toolbar
        start={(
          <SearchInput
            value={input}
            onChange={(value) => {
              setInput(value)
              if (!value) applySearch('')
            }}
            onKeyDown={(event) => event.key === 'Enter' && applySearch(input)}
            placeholder="Tên công ty hoặc email người sửa"
            aria-label="Tìm thay đổi nội dung"
          />
        )}
        // Bộ lọc giữ trong state cục bộ nên không có liên kết chia sẻ.
        end={(
          <DataActions
            rows={query.data?.results || []}
            columns={EXPORT_COLUMNS}
            filename={`thay-doi-noi-dung-cong-ty-trang-${page}`}
            onRefresh={() => query.refetch()}
            refreshing={query.isFetching}
          />
        )}
      >
        <Segmented
          size="sm"
          value={status}
          options={STATUS_OPTIONS}
          onChange={(value) => { setStatus(value); setPage(1); setSelected([]) }}
        />
      </Toolbar>
      <QueryState
        query={query}
        skeleton={table([])}
        errorTitle="Không tải được thay đổi nội dung"
        empty={<EmptyState icon={<FilePenLineIcon />} title={unreviewed ? 'Không còn thay đổi nào chờ xem' : 'Không có thay đổi nào'} compact />}
      >
        {(data) => table(data.results)}
      </QueryState>
      {query.data?.count > PAGE_SIZE && (
        <div className="border-t border-line px-4 py-3">
          <Pagination page={page} pageSize={PAGE_SIZE} total={query.data.count} onChange={setPage} />
        </div>
      )}
      <RevertContentChangeDialog
        key={reverting?.public_id}
        change={reverting}
        loading={revert.isPending}
        onCancel={() => { if (!revert.isPending) setReverting(null) }}
        // Lỗi đã báo bằng toast; hộp thoại giữ nguyên để sửa lý do hoặc đóng.
        onSubmit={(values) => revert.mutateAsync(values).catch(() => {})}
      />
    </>
  )
}
