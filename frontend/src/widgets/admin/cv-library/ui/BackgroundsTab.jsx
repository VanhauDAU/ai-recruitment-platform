import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Trash2Icon, UploadIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { adminCvKeys, adminCvBackgrounds } from '@/entities/cv/cv-template'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { sortRows } from '@/shared/lib/sort-rows'
import { toast } from '@/shared/lib/toast'
import { Button, EmptyState, IconButton, Switch } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel } from '@/shared/ui/layout'

const ACCEPT = 'image/png,image/jpeg,image/webp'
const SORT_VALUES = { size: (row) => row.width * row.height }

/** Hình nền ứng viên chọn trong editor: tải lên, bật/tắt hiển thị, xóa. */
export default function BackgroundsTab() {
  const queryClient = useQueryClient()
  const fileInput = useRef(null)
  const [ordering, setOrdering] = useState('')
  const queryKey = adminCvKeys.library('backgrounds')
  const query = useQuery({ queryKey, queryFn: () => adminCvBackgrounds.list() })
  const run = useMutation({
    mutationFn: ({ action, row, values, file }) => {
      if (action === 'upload') return adminCvBackgrounds.create(file)
      if (action === 'remove') return adminCvBackgrounds.remove(row.public_id)
      return adminCvBackgrounds.update(row.public_id, values)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey })
      toast.success(m.admin_cv_saved())
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.admin_cv_background_failed())),
  })
  const nameOf = (row) => row.title || row.public_id
  const columns = [
    {
      key: 'url',
      title: m.admin_cv_col_image(),
      card: 'plain',
      render: (row) => row.url && <img src={row.url} alt={row.title || m.admin_cv_library_backgrounds()} loading="lazy" className="h-14 w-10 rounded border border-line object-cover" />,
    },
    { key: 'title', title: m.admin_cv_col_name(), sortField: 'title', card: 'title', render: (row) => row.title || m.admin_cv_untitled() },
    { key: 'size', title: m.admin_cv_col_size(), sortField: 'size', render: (row) => `${row.width}×${row.height}` },
    {
      key: 'is_active',
      title: m.admin_cv_col_visible(),
      sortField: 'is_active',
      render: (row) => (
        <Switch size="sm" checked={row.is_active} aria-label={m.admin_cv_visible_named({ name: nameOf(row) })} onChange={(isActive) => run.mutate({ action: 'update', row, values: { is_active: isActive } })} />
      ),
    },
    {
      key: 'actions',
      title: '',
      align: 'right',
      card: 'plain',
      render: (row) => (
        <IconButton size="sm" danger label={m.admin_cv_delete_named({ name: nameOf(row) })} onClick={() => run.mutate({ action: 'remove', row })}>
          <Trash2Icon aria-hidden />
        </IconButton>
      ),
    },
  ]

  return (
    <Panel
      flush
      title={m.admin_cv_library_backgrounds()}
      actions={(
        <>
          <Button size="sm" variant="primary" icon={<UploadIcon aria-hidden />} loading={run.isPending && run.variables?.action === 'upload'} onClick={() => fileInput.current?.click()}>
            {m.admin_cv_upload()}
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept={ACCEPT}
            hidden
            onChange={(event) => {
              const file = event.target.files[0]
              if (file) run.mutate({ action: 'upload', file })
              event.target.value = ''
            }}
          />
        </>
      )}
    >
      <DataTable
        columns={columns}
        rows={sortRows(query.data || [], ordering, SORT_VALUES)}
        loading={query.isPending}
        ordering={ordering}
        onOrderingChange={setOrdering}
        empty={<EmptyState compact title={query.isError ? m.ui_load_failed() : m.ui_empty()} />}
        caption={m.admin_cv_library_backgrounds()}
      />
    </Panel>
  )
}
