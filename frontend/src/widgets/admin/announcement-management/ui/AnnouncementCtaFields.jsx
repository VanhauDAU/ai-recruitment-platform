import { useFormContext, useWatch } from 'react-hook-form'
import { ANNOUNCEMENT_AUDIENCES } from '@/entities/content/announcement'
import { Alert, Autocomplete, FormField, Input, RadioGroup } from '@/shared/ui/core'
import {
  ANNOUNCEMENT_ROUTE_ACCESS,
  announcementCtaRouteGroups,
  announcementCtaRouteInfo,
  inferAnnouncementCtaMode,
} from '../model/route-catalog'

const WIDE = 'sm:col-span-2'
const CTA_MODES = [
  { value: 'none', label: 'Không có CTA' },
  { value: 'internal', label: 'Trang trong hệ thống' },
  { value: 'external', label: 'Website bên ngoài' },
]
const CTA_ROUTES = announcementCtaRouteGroups().flatMap((group) => group.options)

function matchingRoutes(query) {
  const text = query?.trim().toLocaleLowerCase('vi')
  return text ? CTA_ROUTES.filter((route) => route.search.includes(text)) : CTA_ROUTES
}

const INTERNAL_RULES = {
  required: 'Chọn trang đích cho CTA.',
  validate: (value) => !value || inferAnnouncementCtaMode(value) === 'internal'
    || 'Chọn một trang trong danh mục hoặc nhập đường dẫn bắt đầu bằng /.',
}
const EXTERNAL_RULES = {
  required: 'Nhập URL website bên ngoài.',
  validate: (value) => {
    if (!URL.canParse(value)) return 'URL chưa đúng định dạng.'
    return /^https:\/\//i.test(value) || 'Website bên ngoài bắt buộc dùng HTTPS.'
  },
}

function RouteNotice({ ctaUrl }) {
  const [surfaces, audiences] = useWatch({ name: ['surfaces', 'auth_audiences'] })
  const route = announcementCtaRouteInfo(ctaUrl)
  if (!route) return null
  const loginWall = route.access === ANNOUNCEMENT_ROUTE_ACCESS.AUTHENTICATED
    && audiences?.includes(ANNOUNCEMENT_AUDIENCES.GUEST)
  const title = [
    loginWall ? 'Một phần người xem sẽ phải đăng nhập' : `${route.surfaceLabel} · ${route.access === ANNOUNCEMENT_ROUTE_ACCESS.AUTHENTICATED ? 'Cần đăng nhập' : 'Công khai'}`,
    !surfaces?.includes(route.surface) && 'CTA sẽ mở sang cổng khác.',
    loginWall && 'Thông báo đang cho phép khách chưa đăng nhập, nhưng trang CTA được bảo vệ và sẽ chuyển họ tới đăng nhập.',
  ].filter(Boolean).join(' · ')
  return <Alert className={WIDE} tone={loginWall ? 'warning' : 'info'} title={title} />
}

/** Chế độ CTA (không có / trang nội bộ / web ngoài), nhãn hai ngôn ngữ và đích đến. */
export default function AnnouncementCtaFields() {
  const { setValue } = useFormContext()
  const [ctaMode, ctaUrl] = useWatch({ name: ['cta_mode', 'cta_url'] })
  const resetTarget = (event) => {
    setValue('cta_url', '')
    if (event.target.value === 'none') {
      setValue('cta_label_vi', '')
      setValue('cta_label_en', '')
    }
  }

  return (
    <>
      <FormField group className={WIDE} name="cta_mode" label="Điều hướng khi người dùng bấm CTA" rules={{ onChange: resetTarget }}>
        <RadioGroup direction="row" options={CTA_MODES} />
      </FormField>
      {ctaMode !== 'none' && (
        <>
          <FormField name="cta_label_vi" label="Nhãn CTA tiếng Việt" rules={{ validate: (value) => Boolean(value?.trim()) || 'Nhập nhãn CTA tiếng Việt.' }} required>
            <Input maxLength={100} placeholder="Xem chi tiết" />
          </FormField>
          <FormField name="cta_label_en" label="Nhãn CTA tiếng Anh">
            <Input maxLength={100} placeholder="Fallback về tiếng Việt khi để trống" />
          </FormField>
          {ctaMode === 'internal' ? (
            <FormField
              key="internal"
              className={WIDE}
              name="cta_url"
              label="Trang đích trong hệ thống"
              description="Tìm theo tên trang hoặc đường dẫn. URL được tự điều chỉnh cho local và domain triển khai."
              rules={INTERNAL_RULES}
            >
              <Autocomplete suggestions={matchingRoutes(ctaUrl)} placeholder="Nhập để tìm, ví dụ: việc làm, công ty, cài đặt…" />
            </FormField>
          ) : (
            <FormField
              key="external"
              className={WIDE}
              name="cta_url"
              label="URL website bên ngoài"
              description="Bắt buộc dùng HTTPS; không chấp nhận URL chứa tài khoản hoặc mật khẩu."
              rules={EXTERNAL_RULES}
            >
              <Input maxLength={1000} placeholder="https://status.example.com/thong-bao" />
            </FormField>
          )}
          {ctaMode === 'internal' && <RouteNotice ctaUrl={ctaUrl} />}
        </>
      )}
    </>
  )
}
