import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PinIcon } from 'lucide-react'
import { useState } from 'react'
import {
  adminBlogKeys,
  createAdminBlogPin,
  deleteAdminBlogPin,
  getAdminBlogPins,
  getAdminBlogPosts,
  invalidatePublicBlogCache,
  reorderAdminBlogPins,
  updateAdminBlogPin,
} from '@/entities/content/blog'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { Button, Combobox, EmptyState, QueryState, Switch } from '@/shared/ui/core'
import { Panel, Toolbar } from '@/shared/ui/layout'
import { useSortableReorder } from '../model/use-sortable-reorder'
import SortableList from './SortableList'

const PUBLISHED = { status: 'published', page_size: 60 }

/** Bài ghim ở mục "Tài liệu hỗ trợ tìm việc": chọn bài đã xuất bản để ghim, kéo thả thứ tự, bật/tắt, bỏ ghim. */
export default function PinManager() {
  const queryClient = useQueryClient()
  const pins = useQuery({ queryKey: adminBlogKeys.pins, queryFn: getAdminBlogPins })
  const posts = useQuery({ queryKey: adminBlogKeys.posts(PUBLISHED), queryFn: () => getAdminBlogPosts(PUBLISHED) })
  const [selected, setSelected] = useState('')
  const rows = pins.data || []
  const { reorder, saving } = useSortableReorder({
    queryKey: adminBlogKeys.pins,
    rows,
    save: reorderAdminBlogPins,
    successMessage: 'Đã cập nhật thứ tự bài ghim.',
    errorMessage: 'Không thể đổi thứ tự bài ghim. Thứ tự cũ đã được khôi phục.',
  })
  // Mỗi thao tác một khóa (`toggle:<id>`, `delete:<id>`, `add`) để chỉ nút đang chạy hiện vòng xoay.
  const operation = useMutation({
    mutationFn: ({ request }) => request(),
    onSuccess: async (_, { success }) => {
      invalidatePublicBlogCache(queryClient)
      await queryClient.invalidateQueries({ queryKey: adminBlogKeys.root })
      toast.success(success)
    },
    onError: (error) => toast.error(getApiErrorMessage(error, 'Không thể cập nhật bài ghim. Vui lòng thử lại.')),
  })
  const busy = operation.isPending || saving
  const runningKey = operation.isPending ? operation.variables.key : null
  const run = (key, request, success, options) => operation.mutate({ key, request, success }, options)

  const availablePosts = (posts.data?.results || []).filter((post) => !rows.some((pin) => pin.post_public_id === post.public_id))
  const addPin = () => run(
    'add',
    () => createAdminBlogPin({ post_public_id: selected, order: rows.length + 1, is_active: true }),
    'Đã ghim bài viết.',
    { onSuccess: () => setSelected('') },
  )

  return (
    <Panel flush title="Tài liệu hỗ trợ tìm việc" description="Giữ và kéo tay nắm để đổi thứ tự hiển thị.">
      <Toolbar
        start={(
          <Combobox
            aria-label={m.admin_blog_pin_pick()}
            placeholder="Chọn bài đã xuất bản"
            loading={posts.isPending}
            value={selected}
            options={availablePosts.map((post) => ({ value: post.public_id, label: post.title }))}
            onChange={setSelected}
          />
        )}
        end={<Button variant="primary" disabled={!selected} loading={runningKey === 'add'} onClick={addPin}>Ghim bài</Button>}
      />
      <QueryState
        query={pins}
        errorTitle="Không thể tải dữ liệu bài ghim"
        empty={<EmptyState compact icon={<PinIcon />} title={m.admin_blog_pin_empty()} />}
      >
        <SortableList
          rows={rows}
          ariaLabel="Tài liệu hỗ trợ tìm việc"
          disabled={busy}
          handleLabel={(pin) => `Kéo để sắp xếp bài ghim ${pin.title}`}
          overlayTestId="pin-drag-overlay"
          overlay={(pin) => (
            <>
              <p className="truncate font-medium">{pin.title}</p>
              <p className="truncate text-xs text-fg-subtle">/{pin.slug}</p>
            </>
          )}
          onReorder={reorder}
          renderRow={(pin) => (
            <>
              <span className="w-6 shrink-0 text-center text-sm tabular-nums text-fg-subtle">{pin.order}</span>
              <p className="min-w-0 flex-1 truncate font-medium">{pin.title}</p>
              <Switch
                size="sm"
                checked={pin.is_active}
                loading={runningKey === `toggle:${pin.public_id}`}
                disabled={busy}
                aria-label={m.admin_blog_pin_toggle({ title: pin.title })}
                onChange={(active) => run(`toggle:${pin.public_id}`, () => updateAdminBlogPin(pin.public_id, { is_active: active }), active ? 'Đã hiển thị bài ghim.' : 'Đã ẩn bài ghim.')}
              />
              <Button
                size="sm"
                variant="ghost"
                danger
                loading={runningKey === `delete:${pin.public_id}`}
                disabled={busy}
                onClick={() => run(`delete:${pin.public_id}`, () => deleteAdminBlogPin(pin.public_id), 'Đã bỏ ghim bài viết.')}
              >
                Bỏ ghim
              </Button>
            </>
          )}
        />
      </QueryState>
    </Panel>
  )
}
