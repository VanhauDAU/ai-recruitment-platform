import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { MegaphoneIcon, PlusIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  announcementKeys,
  getAdminAnnouncement,
  getAdminAnnouncements,
} from '@/entities/content/announcement'
import {
  getAnnouncementStaleConflict,
  useAnnouncementActions,
} from '@/features/admin/content/manage-announcement'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { useListParams } from '@/shared/hooks/use-list-params'
import { message } from '@/shared/lib/toast'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { Button, EmptyState, Pagination, QueryState, SearchInput, Select } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import { Panel, Toolbar } from '@/shared/ui/layout'
import { KIND_OPTIONS, STATUS_OPTIONS, SURFACE_OPTIONS } from '../model/announcement-options'
import AnnouncementDetailSheet from './AnnouncementDetailSheet'
import AnnouncementEditor from './AnnouncementEditor'
import AnnouncementNameModal from './AnnouncementNameModal'
import AnnouncementTable from './AnnouncementTable'

const PAGE_SIZE = 20
const DEFAULT_ORDERING = '-updated_at'
const CSV_COLUMNS = [
  { key: 'public_id', label: 'Mã thông báo' },
  { key: 'internal_name', label: 'Tên vận hành' },
  { label: 'Surface', value: (row) => row.surfaces },
  { key: 'presentation_status', label: 'Trạng thái' },
  { key: 'kind', label: 'Loại' },
  { key: 'priority', label: 'Ưu tiên' },
  { key: 'impressions', label: 'Hiển thị' },
  { key: 'clicks', label: 'Click' },
  { key: 'ctr', label: 'CTR (%)' },
  { key: 'updated_at', label: 'Cập nhật lúc' },
]
const SUCCESS_MESSAGES = {
  publish: 'Đã phát hành thông báo.',
  pause: 'Đã tạm dừng thông báo.',
  resume: 'Đã tiếp tục thông báo.',
  archive: 'Đã lưu trữ thông báo.',
  'reset-dismissals': 'Đã hiện lại thông báo cho người đã đóng.',
}

export default function AdminAnnouncementManagement() {
  const list = useListParams({ keys: ['q', 'lifecycle_state', 'kind', 'surface', 'ordering'] })
  const ordering = list.filters.ordering || DEFAULT_ORDERING
  const params = { ...list.params, ordering }
  const [selectedId, setSelectedId] = useState(null)
  // Đóng chi tiết giữ `selectedId` để nội dung không nháy về trạng thái tải khi ngăn trượt ra.
  const [detailOpen, setDetailOpen] = useState(false)
  // `session` đổi mỗi lần mở trình soạn để form bắt đầu lại từ giá trị gốc.
  const [editor, setEditor] = useState({ mode: null, session: 0 })
  const [nameMode, setNameMode] = useState(null)
  const [conflict, setConflict] = useState(null)
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const listQuery = useQuery({
    queryKey: announcementKeys.adminList(params),
    queryFn: ({ signal }) => getAdminAnnouncements(params, { signal }),
    placeholderData: keepPreviousData,
  })
  const detailQuery = useQuery({
    queryKey: announcementKeys.adminDetail(selectedId),
    queryFn: ({ signal }) => getAdminAnnouncement(selectedId, { signal }),
    enabled: Boolean(selectedId),
  })
  const actions = useAnnouncementActions()
  const rows = useMemo(() => listQuery.data?.results ?? [], [listQuery.data])
  const detail = detailQuery.data

  const openDetail = (publicId) => {
    setConflict(null)
    setSelectedId(publicId)
    setDetailOpen(true)
  }
  const openEditor = (mode) => setEditor((current) => ({ mode, session: current.session + 1 }))
  const closeEditor = () => setEditor((current) => ({ ...current, mode: null }))

  const showConflict = (stale) => {
    setConflict(stale)
    closeEditor()
    setNameMode(null)
  }

  const handleError = (error) => {
    const stale = getAnnouncementStaleConflict(error)
    if (stale) showConflict(stale)
    else message.error(getApiErrorMessage(error))
  }

  // Lỗi khác xung đột phiên bản được ném lại để trình soạn gắn vào đúng ô.
  const submitEditor = async (payload) => {
    try {
      if (editor.mode === 'create') {
        const created = await actions.create(payload)
        message.success('Đã tạo bản nháp thông báo.')
        openDetail(created.public_id)
      } else {
        await actions.createRevision(selectedId, {
          revision_token: detail.revision_token,
          revision: payload.revision,
        })
        message.success('Đã tạo immutable revision mới.')
      }
      setConflict(null)
      closeEditor()
    } catch (error) {
      const stale = getAnnouncementStaleConflict(error)
      if (!stale) throw error
      showConflict(stale)
    }
  }

  const executeLifecycle = async (type, extra = {}, { throwOnError = false } = {}) => {
    if (!detail || actions.pending) return
    try {
      await actions[type](detail.public_id, { revision_token: detail.revision_token, ...extra })
      setConflict(null)
      message.success(SUCCESS_MESSAGES[type])
    } catch (error) {
      handleError(error)
      if (throwOnError) throw error
    }
  }

  const confirmations = {
    archive: {
      title: 'Lưu trữ thông báo',
      description: <>Bạn có chắc muốn lưu trữ <strong>{detail?.internal_name}</strong>? Thông báo đã lưu trữ là trạng thái cuối và không thể phát hành lại.</>,
      confirmText: 'Lưu trữ',
      danger: true,
    },
    'reset-dismissals': {
      title: 'Hiện lại thông báo',
      description: <>Bạn có chắc muốn hiện lại <strong>{detail?.internal_name}</strong>? Mọi người từng bấm đóng hoặc tạm ẩn sẽ thấy lại thông báo này. Chỉ dùng khi nội dung đã thay đổi đáng kể.</>,
      confirmText: 'Hiện lại',
    },
  }

  const onAction = (type, extra = {}) => {
    const confirmation = confirmations[type]
    if (!confirmation) {
      executeLifecycle(type, extra)
      return
    }
    requestConfirmation({
      cancelText: m.ui_cancel(),
      ...confirmation,
      onConfirm: () => executeLifecycle(type, extra, { throwOnError: true }),
    })
  }

  const submitName = async ({ internal_name: internalName }) => {
    const payload = { internal_name: internalName.trim(), revision_token: detail.revision_token }
    try {
      if (nameMode === 'rename') {
        await actions.rename(detail.public_id, payload)
        message.success('Đã đổi tên vận hành.')
      } else {
        const duplicate = await actions.duplicate(detail.public_id, payload)
        message.success('Đã tạo bản sao ở trạng thái draft.')
        setSelectedId(duplicate.public_id)
      }
      setNameMode(null)
      setConflict(null)
    } catch (error) {
      handleError(error)
    }
  }

  const revisingId = editor.mode === 'revision' ? selectedId : null
  const editorAnnouncements = useMemo(
    () => rows.filter((item) => item.public_id !== revisingId),
    [rows, revisingId],
  )
  const filterSelect = (key, allLabel, options, ariaLabel) => (
    <Select
      aria-label={ariaLabel}
      value={list.filters[key]}
      options={[{ value: '', label: allLabel }, ...options]}
      onChange={(value) => list.set({ [key]: value })}
    />
  )
  const table = (items) => (
    <AnnouncementTable
      rows={items}
      loading={listQuery.isPending}
      ordering={ordering}
      onOrderingChange={(next) => list.setOrdering(next || DEFAULT_ORDERING)}
      onOpen={openDetail}
    />
  )

  return (
    <>
      <Panel flush>
        <Toolbar
          start={<SearchInput value={list.search} onChange={list.setSearch} aria-label="Tìm thông báo" placeholder="Tìm theo tên hoặc mã thông báo" />}
          end={(
            <>
              <DataActions
                rows={rows}
                columns={CSV_COLUMNS}
                filename={`thong-bao-trang-${list.page}`}
                exportLabel={`Xuất ${rows.length} thông báo của trang ${list.page}`}
                onRefresh={() => listQuery.refetch()}
                refreshing={listQuery.isFetching}
              />
              <Button variant="primary" icon={<PlusIcon aria-hidden />} onClick={() => openEditor('create')}>Tạo thông báo</Button>
            </>
          )}
        >
          {filterSelect('lifecycle_state', m.admin_announcement_filter_all_states(), STATUS_OPTIONS, 'Lọc lifecycle')}
          {filterSelect('kind', m.admin_announcement_filter_all_kinds(), KIND_OPTIONS, 'Lọc loại thông tin')}
          {filterSelect('surface', m.admin_announcement_filter_all_surfaces(), SURFACE_OPTIONS, 'Lọc surface')}
          {list.hasFilters && <Button size="sm" variant="ghost" onClick={list.clear}>Xóa bộ lọc</Button>}
        </Toolbar>
        <QueryState
          query={listQuery}
          skeleton={table([])}
          errorTitle="Không thể tải danh sách thông báo"
          empty={<EmptyState icon={<MegaphoneIcon />} title="Không tìm thấy thông báo phù hợp" />}
        >
          {(data) => table(data.results)}
        </QueryState>
        {listQuery.data?.count > PAGE_SIZE && (
          <div className="border-t border-line px-4 py-3">
            <Pagination page={list.page} pageSize={PAGE_SIZE} total={listQuery.data.count} onChange={list.setPage} />
          </div>
        )}
      </Panel>

      <AnnouncementDetailSheet
        open={detailOpen && !editor.mode}
        query={detailQuery}
        conflict={conflict}
        pendingType={actions.pendingType}
        onClose={() => {
          setDetailOpen(false)
          setConflict(null)
        }}
        onReload={() => {
          setConflict(null)
          actions.reset()
          detailQuery.refetch()
        }}
        onAction={onAction}
        onEdit={() => openEditor('revision')}
        onRename={() => setNameMode('rename')}
        onDuplicate={() => setNameMode('duplicate')}
      />

      <AnnouncementEditor
        key={editor.session}
        open={Boolean(editor.mode)}
        detail={editor.mode === 'revision' ? detail : null}
        announcements={editorAnnouncements}
        pending={actions.pending}
        onClose={closeEditor}
        onSubmit={submitEditor}
      />

      <AnnouncementNameModal
        open={Boolean(nameMode)}
        mode={nameMode}
        initialValue={nameMode === 'rename' ? detail?.internal_name : `${detail?.internal_name ?? ''} — Bản sao`}
        pending={actions.pending}
        onClose={() => setNameMode(null)}
        onSubmit={submitName}
      />
      {confirmationModal}
    </>
  )
}
