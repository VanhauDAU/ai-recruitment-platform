import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { GalleryHorizontalIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import {
  BANNER_KIND_LABELS,
  BANNER_PLACEMENTS,
  HOME_HERO_PLACEMENT,
  bannerKeys,
  deleteAdminBanner,
  getAdminBanners,
  reorderAdminBanners,
  updateAdminBanner,
} from '@/entities/content/banner'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { Button, EmptyState, QueryState, Select } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import { Panel, Toolbar } from '@/shared/ui/layout'
import { PLACEMENT_LABELS, PLACEMENT_TIPS, SCHEDULE_TAGS, bannerName } from '../model/banner-form'
import BannerFormSheet from './BannerFormSheet'
import BannerRow from './BannerRow'

const EXPORT_COLUMNS = [
  { label: m.admin_banner_name(), value: bannerName },
  { label: m.admin_banner_kind(), value: (banner) => BANNER_KIND_LABELS[banner.kind]?.() || banner.kind },
  { label: m.admin_banner_company(), value: (banner) => banner.company?.company_name },
  { label: m.admin_banner_col_state(), value: (banner) => (SCHEDULE_TAGS[banner.schedule_state] || SCHEDULE_TAGS.off).label() },
  { key: 'is_active', label: m.admin_banner_active() },
  { key: 'starts_at', label: m.admin_banner_schedule_start() },
  { key: 'ends_at', label: m.admin_banner_schedule_end() },
]

/** Danh sách banner theo vị trí: bật/tắt, kéo thả hoặc nút lên/xuống để sắp thứ tự, sửa trong sheet. */
export default function BannerManager({ renderPreview }) {
  const queryClient = useQueryClient()
  const [placement, setPlacement] = useState(HOME_HERO_PLACEMENT)
  const [editing, setEditing] = useState(null)
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const key = bannerKeys.admin(placement)
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => getAdminBanners(placement, { signal }),
  })
  const banners = query.data || []
  const refresh = () => queryClient.invalidateQueries({ queryKey: bannerKeys.adminRoot })
  const onError = (error) => {
    refresh()
    toast.error(getApiErrorMessage(error, m.admin_banner_action_failed()))
  }

  const reorder = useMutation({
    mutationFn: (ids) => reorderAdminBanners(placement, ids),
    onMutate: (ids) => queryClient.setQueryData(key, (current = []) => ids.map((id) => current.find((item) => item.id === id))),
    onSuccess: refresh,
    onError,
  })
  const toggle = useMutation({
    mutationFn: ({ banner, active }) => updateAdminBanner(banner.id, { is_active: active }),
    onSuccess: refresh,
    onError,
  })

  const ids = banners.map((banner) => banner.id)
  const move = (index, direction) => reorder.mutate(arrayMove(ids, index, index + direction))
  const onDragEnd = ({ active, over }) => {
    if (over && active.id !== over.id) reorder.mutate(arrayMove(ids, ids.indexOf(active.id), ids.indexOf(over.id)))
  }
  const askDelete = (banner) => requestConfirmation({
    title: m.admin_banner_delete_title(),
    description: m.admin_banner_delete_description({ name: banner.title || banner.company?.company_name || '' }),
    confirmText: m.admin_banner_delete(),
    danger: true,
    onConfirm: () => deleteAdminBanner(banner.id).then(() => {
      toast.success(m.admin_banner_deleted())
      refresh()
    }),
    onConfirmError: onError,
  })
  const addButton = (label) => (
    <Button variant="primary" icon={<PlusIcon aria-hidden />} onClick={() => setEditing({ placement })}>{label}</Button>
  )

  return (
    <Panel flush>
      <Toolbar
        start={(
          <Select
            className="w-full sm:w-72"
            value={placement}
            onChange={setPlacement}
            aria-label={m.admin_banner_placement()}
            options={BANNER_PLACEMENTS.map((value) => ({ value, label: PLACEMENT_LABELS[value]() }))}
          />
        )}
        end={(
          <>
            <DataActions
              rows={banners}
              columns={EXPORT_COLUMNS}
              filename={`banner-${placement.replaceAll('_', '-')}`}
              exportLabel={m.admin_banner_export({ count: banners.length })}
              onRefresh={() => query.refetch()}
              refreshing={query.isFetching}
            />
            {addButton(m.admin_banner_add())}
          </>
        )}
      />
      <p className="border-b border-line px-3 py-2 text-xs text-fg-subtle">
        {PLACEMENT_TIPS[placement]?.() ?? m.admin_banner_placement_tip()}
      </p>
      <QueryState
        query={query}
        errorTitle={m.admin_banner_load_failed()}
        empty={<EmptyState icon={<GalleryHorizontalIcon />} title={m.admin_banner_empty()} action={addButton(m.admin_banner_add_first())} />}
      >
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            <ol aria-label={m.admin_banner_list()}>
              {banners.map((banner, index) => (
                <BannerRow
                  key={banner.id}
                  banner={banner}
                  index={index}
                  total={banners.length}
                  busy={reorder.isPending || toggle.isPending}
                  onEdit={setEditing}
                  onDelete={askDelete}
                  onMove={move}
                  onToggle={(row, active) => toggle.mutate({ banner: row, active })}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      </QueryState>
      <BannerFormSheet
        banner={editing}
        renderPreview={renderPreview}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null)
          refresh()
        }}
      />
      {confirmationModal}
    </Panel>
  )
}
