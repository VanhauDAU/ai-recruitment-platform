import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowRightIcon } from 'lucide-react'
import { useState } from 'react'
import {
  adminCatalogKeys,
  getAdminSkillMergePreview,
  getAdminSkills,
  mergeAdminSkill,
} from '@/entities/system/admin-catalog'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import useDebouncedValue from '@/shared/hooks/use-debounced-value'
import { message } from '@/shared/lib/toast'
import { Alert, Button, Combobox, Dialog, LoadingState, SkeletonText } from '@/shared/ui/core'
import { usageText } from '../model/catalog'

/** Gộp `source` vào kỹ năng khác; xem trước số dòng sẽ chuyển rồi mới xác nhận. */
export default function SkillMergeModal({ source, onClose, onMerged }) {
  const [target, setTarget] = useState(null)
  const [search, setSearch] = useState('')
  const term = useDebouncedValue(search, 300)
  const candidates = useQuery({
    queryKey: adminCatalogKeys.skills({ search: term, page_size: 20, merge: true }),
    queryFn: ({ signal }) => getAdminSkills({ search: term, page_size: 20 }, { signal }),
    enabled: Boolean(source),
  })
  const preview = useQuery({
    queryKey: adminCatalogKeys.mergePreview(source?.id, target?.id),
    queryFn: ({ signal }) => getAdminSkillMergePreview(source.id, target.id, { signal }),
    enabled: Boolean(source && target),
  })
  const reset = () => {
    setTarget(null)
    setSearch('')
  }
  const merge = useMutation({
    mutationFn: () => mergeAdminSkill(source.id, target.id),
    onSuccess: (merged) => {
      reset()
      onMerged(merged)
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.admin_catalog_action_failed())),
  })
  const skills = (candidates.data?.results ?? []).filter((skill) => skill.id !== source?.id)
  const dropped = preview.data ? Object.values(preview.data.dropped).reduce((sum, count) => sum + count, 0) : 0
  const close = () => {
    reset()
    onClose()
  }

  return (
    <Dialog
      open={Boolean(source)}
      onClose={close}
      dismissible={!merge.isPending}
      title={m.admin_catalog_merge_title({ name: source?.name ?? '' })}
      footer={(
        <>
          <Button disabled={merge.isPending} onClick={close}>{m.admin_catalog_merge_cancel()}</Button>
          <Button variant="primary" danger disabled={!preview.isSuccess} loading={merge.isPending} onClick={() => merge.mutate()}>
            {target ? m.admin_catalog_merge_into({ name: target.name }) : m.admin_catalog_merge_action()}
          </Button>
        </>
      )}
    >
      <div className="grid gap-3">
        <Combobox
          autoFocus
          aria-label={m.admin_catalog_merge_target()}
          placeholder={m.admin_catalog_merge_target()}
          emptyText={m.admin_catalog_merge_no_match()}
          loading={candidates.isFetching}
          onSearch={setSearch}
          options={skills.map((skill) => ({ value: skill.id, label: skill.name }))}
          value={target?.id ?? ''}
          onChange={(id) => setTarget(skills.find((skill) => skill.id === id) ?? null)}
        />
        {target && (
          <p className="flex items-center gap-2 font-semibold">
            <span className="text-fg-subtle line-through">{source.name}</span>
            <ArrowRightIcon aria-hidden className="size-4" />
            <span>{target.name}</span>
          </p>
        )}
        {preview.isFetching && <LoadingState delay={600} fallback={<SkeletonText lines={2} />} />}
        {preview.isSuccess && !preview.isFetching && (
          <>
            <p>{m.admin_catalog_merge_moved({ usage: usageText(preview.data.moved) })}</p>
            {dropped > 0 && <p className="text-[13px] text-fg-subtle">{m.admin_catalog_merge_dropped({ usage: usageText(preview.data.dropped) })}</p>}
            <Alert tone="warning" title={m.admin_catalog_merge_warning({ source: source.name, target: target.name })} />
          </>
        )}
      </div>
    </Dialog>
  )
}
