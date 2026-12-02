import { useMutation, useQuery } from '@tanstack/react-query'
import { ImageIcon, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { campaignKeys, getChannelPostImageChoices, uploadChannelPostImage } from '@/entities/campaign/campaign'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import { Button, FileDrop } from '@/shared/ui/core'

const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif'

/**
 * Ảnh đính kèm bài tự đăng: tải từ máy hoặc dùng ảnh bìa, logo công ty. `value` =
 * `[{ path, url }]`; `max` là số ảnh tối đa mỗi bài của mạng.
 */
export default function PostImagePicker({ campaignId, channelId, max, value = [], onChange, id }) {
  const choicesQuery = useQuery({
    queryKey: campaignKeys.postImageChoices(campaignId, channelId),
    queryFn: () => getChannelPostImageChoices(campaignId, channelId),
  })
  const upload = useMutation({
    mutationFn: (file) => uploadChannelPostImage(campaignId, channelId, file),
    onError: (error) => message.error(getApiErrorMessage(error, m.employer_campaign_images_upload_error())),
  })
  // Nhiều ảnh tải song song: mỗi ảnh xong phải nối vào danh sách mới nhất, không phải bản lúc bắt đầu.
  const latest = useRef(value)
  useEffect(() => {
    latest.current = value
  }, [value])
  const full = value.length >= max
  const add = (image) => {
    const current = latest.current
    if (current.length >= max || current.some((item) => item.path === image.path)) return
    latest.current = [...current, { path: image.path, url: image.url }]
    onChange(latest.current)
  }
  const companyImages = (choicesQuery.data?.company_images || []).filter((item) => !value.some((image) => image.path === item.path))

  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={m.employer_campaign_images_attached_aria()}>
          {value.map((image, index) => (
            <li key={image.path} className="relative size-20 overflow-hidden rounded-lg border border-line">
              <img src={image.url} alt={m.employer_campaign_images_alt({ index: index + 1 })} className="size-full object-cover" />
              <button
                type="button"
                aria-label={m.employer_campaign_images_remove_aria({ index: index + 1 })}
                className="absolute top-1 right-1 flex size-6 items-center justify-center rounded-full bg-fg/70 text-surface focus-visible:outline-2 focus-visible:outline-brand"
                onClick={() => onChange(value.filter((item) => item.path !== image.path))}
              >
                <X aria-hidden className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <FileDrop
        id={id}
        compact
        multiple
        accept={ACCEPT}
        maxSizeMb={5}
        disabled={full || upload.isPending}
        title={upload.isPending ? m.employer_campaign_images_uploading() : m.employer_campaign_images_upload()}
        hint={m.employer_campaign_images_note({ max })}
        onReject={(messages) => messages.forEach((text) => message.error(text))}
        onFiles={(files) => files.slice(0, max - value.length).forEach((file) => upload.mutateAsync(file).then(add, () => {}))}
      />
      {companyImages.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {companyImages.map((item) => (
            <Button key={item.path} size="sm" variant="ghost" icon={<ImageIcon aria-hidden />} disabled={full} onClick={() => add(item)}>
              {m.employer_campaign_images_use({ label: item.label.toLowerCase() })}
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}
