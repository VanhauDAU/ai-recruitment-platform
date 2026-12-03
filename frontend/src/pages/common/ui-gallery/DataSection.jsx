import { CircleCheck, Clock, Copy, Eye, FileText, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge, Button, Pagination, SearchInput, Select, Tabs, TextLink } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import RowActions from '@/shared/ui/data-table/RowActions'
import { FilterChips, PageHeader, Panel, StatTiles, Toolbar } from '@/shared/ui/layout'
import { JOBS, STATUS } from './gallery-data'
import GallerySection from './GallerySection'

const COLUMNS = [
  {
    key: 'title',
    title: 'Tin tuyển dụng',
    sortField: 'title',
    card: 'title',
    minWidth: 260,
    render: (job) => (
      <div className="min-w-0">
        <TextLink href="#data" quiet className="font-semibold">{job.title}</TextLink>
        <div className="mt-0.5 text-[12.5px] font-normal text-fg-subtle">{job.code} · {job.city}</div>
      </div>
    ),
  },
  { key: 'status', title: 'Trạng thái', render: (job) => <Badge tone={STATUS[job.status].tone}>{STATUS[job.status].label}</Badge> },
  {
    key: 'applications',
    title: 'Hồ sơ',
    sortField: 'applications',
    align: 'right',
    render: (job) => (
      <span>
        {job.applications}
        {job.new > 0 && <Badge tone="brand" className="ml-1.5">+{job.new} mới</Badge>}
      </span>
    ),
  },
  { key: 'views', title: 'Lượt xem', sortField: 'views', align: 'right', render: (job) => job.views.toLocaleString('vi-VN') },
  { key: 'deadline', title: 'Hạn nộp', sortField: 'deadline', render: (job) => (job.deadline ? job.deadline.split('-').reverse().join('/') : '—') },
  {
    key: 'actions',
    align: 'right',
    card: 'plain',
    render: (job) => (
      <RowActions
        label={`Hành động với ${job.title}`}
        items={[
          { key: 'view', label: 'Xem', icon: <Eye aria-hidden /> },
          { key: 'edit', label: 'Sửa', icon: <Pencil aria-hidden /> },
          { key: 'copy', label: 'Nhân bản', icon: <Copy aria-hidden /> },
          { key: 'delete', label: 'Xóa', icon: <Trash2 aria-hidden />, danger: true },
        ]}
      />
    ),
  },
]

function JobsTable({ narrow = false }) {
  const [ordering, setOrdering] = useState('')
  const [selected, setSelected] = useState([])
  const [status, setStatus] = useState('')
  const [attention, setAttention] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const rows = useMemo(() => {
    const field = ordering.replace('-', '')
    const list = JOBS.filter((job) => (!status || job.status === status) && job.title.toLowerCase().includes(search.toLowerCase()))
    if (!field) return list
    return [...list].sort((a, b) => (a[field] > b[field] ? 1 : -1) * (ordering.startsWith('-') ? -1 : 1))
  }, [ordering, search, status])
  return (
    <div className="flex flex-col gap-4">
      {!narrow && (
        <StatTiles
          ariaLabel="Lọc theo trạng thái"
          value={status}
          onChange={setStatus}
          items={[
            { key: 'active', value: 'active', label: 'Đang hiển thị', count: 2, icon: <CircleCheck aria-hidden /> },
            { key: 'draft', value: 'draft', label: 'Bản nháp', count: 1, icon: <FileText aria-hidden /> },
            { key: 'expired', value: 'expired', label: 'Hết hạn', count: 1, icon: <Clock aria-hidden /> },
            { key: 'views', value: 'views', label: 'Lượt xem 30 ngày', count: '5.680', icon: <Eye aria-hidden /> },
          ]}
        />
      )}
      <Panel flush>
        <Toolbar
          start={<SearchInput value={search} onChange={setSearch} placeholder="Tìm theo tên, mã tin" />}
          end={<div className="w-44"><Select size="md" value="" onChange={() => {}} options={[{ value: '', label: 'Mọi chiến dịch' }, { value: 'q4', label: 'Tuyển dụng Q4' }]} /></div>}
        />
        {!narrow && (
          <div className="border-b border-line px-3 py-2.5">
            <FilterChips
              label="Cần xử lý:"
              value={attention}
              onChange={setAttention}
              items={[{ value: 'new', label: 'Có hồ sơ mới', count: 6 }, { value: 'expiring', label: 'Sắp hết hạn', count: 1 }]}
            />
          </div>
        )}
        <DataTable
          columns={COLUMNS}
          rows={rows}
          ordering={ordering}
          onOrderingChange={setOrdering}
          selectedKeys={selected}
          onSelectionChange={setSelected}
          bulkActions={<Button size="sm" danger>Đóng tin</Button>}
          onRowClick={() => {}}
          empty={<p className="py-6 text-center text-fg-subtle">Không có tin phù hợp</p>}
        />
        <div className="border-t border-line px-4 py-3">
          <Pagination page={page} pageSize={20} total={86} onChange={setPage} />
        </div>
      </Panel>
    </div>
  )
}

export default function DataSection() {
  const [tab, setTab] = useState('cv')
  return (
    <>
      <GallerySection id="data" title="Trang danh sách (ghép thử)" description="PageHeader + StatTiles + Panel(Toolbar, FilterChips, DataTable, Pagination). Bấm tiêu đề cột để sắp xếp; tích ô để thấy thanh thao tác hàng loạt.">
        <div className="rounded-xl bg-canvas p-4 md:p-6">
          <div className="flex flex-col gap-4">
            <PageHeader
              title="Tin tuyển dụng"
              description="Quản lý tin đang đăng, bản nháp và tin đã đóng."
              actions={<><Button>Xuất Excel</Button><Button variant="primary" icon={<Plus aria-hidden />}>Đăng tin</Button></>}
            />
            <JobsTable />
          </div>
        </div>
      </GallerySection>
      <GallerySection id="cards" title="Bảng ở vùng hẹp" description="Cùng một DataTable; khi vùng chứa hẹp hơn 640px, mỗi dòng thành thẻ (không vẽ hai lần).">
        <div className="max-w-[420px] rounded-xl bg-canvas p-3"><JobsTable narrow /></div>
      </GallerySection>
      <GallerySection id="tabs" title="Tab">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: 'cv', label: 'Hồ sơ ứng tuyển', count: 48 },
            { value: 'stats', label: 'Hiệu quả tin' },
            { value: 'info', label: 'Thông tin tin' },
          ]}
        />
        <Tabs variant="pill" value={tab} onChange={setTab} items={[{ value: 'cv', label: 'Tất cả' }, { value: 'stats', label: 'Chưa xem', count: 6 }, { value: 'info', label: 'Phỏng vấn', count: 3 }]} />
      </GallerySection>
    </>
  )
}
