import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { adminBlogKeys, createAdminBlogTag } from '@/entities/content/blog'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { message } from '@/shared/lib/toast'
import { Combobox } from '@/shared/ui/core'
import { findMatchingTags, hasExactTag, normalizeTagName } from '../model/tag-options'

const CREATE_VALUE = '__create_new_tag__'

/**
 * Chọn nhiều thẻ, gợi ý theo từ đồng nghĩa (sales ↔ kinh doanh) và tạo nhanh thẻ mới từ chữ đang gõ
 * mà không rời trang. Thẻ đã ẩn vẫn giữ trên bài nhưng không chọn thêm được.
 */
export default function BlogTagPicker({ value, onChange, tags = [], loading = false, error = false, ...props }) {
  const queryClient = useQueryClient()
  const selected = Array.isArray(value) ? value : []
  const [search, setSearch] = useState('')
  const createName = normalizeTagName(search)
  const canCreate = createName.length >= 2 && !hasExactTag(tags, search)
  const matches = findMatchingTags(tags.filter((tag) => tag.is_active), search)
  // Thẻ đã chọn luôn có trong danh sách để chip hiện đúng tên khi đang lọc.
  const shown = [...matches, ...tags.filter((tag) => selected.includes(tag.public_id) && !matches.includes(tag))]
  const options = [
    ...shown.map((tag) => ({ value: tag.public_id, label: tag.is_active ? tag.name : `${tag.name} (đã ẩn)`, disabled: !tag.is_active })),
    ...(canCreate ? [{ value: CREATE_VALUE, label: `Tạo thẻ mới “${createName}”` }] : []),
  ]

  const create = useMutation({
    mutationFn: (name) => createAdminBlogTag({ name }),
    onSuccess: (created) => {
      queryClient.setQueryData(adminBlogKeys.tags(), (current = []) => [...current, created])
      onChange?.([...selected, created.public_id])
      message.success(`Đã tạo thẻ “${created.name}”.`)
    },
    onError: (failure) => message.error(getApiErrorMessage(failure, 'Không thể tạo thẻ. Hãy chọn thẻ hiện có hoặc thử tên khác.')),
  })

  const handleChange = (next) => {
    setSearch('')
    if (!next.includes(CREATE_VALUE)) return onChange?.(next)
    if (!create.isPending) create.mutate(createName)
  }

  return (
    <Combobox
      {...props}
      multiple
      value={selected}
      options={options}
      onSearch={setSearch}
      onChange={handleChange}
      loading={loading || create.isPending}
      placeholder="Tìm kiếm hoặc nhập tên thẻ…"
      emptyText={error ? 'Không thể tải danh sách thẻ. Hãy tải lại trang.' : 'Không tìm thấy thẻ phù hợp'}
    />
  )
}
