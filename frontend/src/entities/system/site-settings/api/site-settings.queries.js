import { queryOptions } from '@tanstack/react-query'
import { getLinkGroups, getSiteSettings } from './site-settings.api'
import { siteSettingsKeys } from './site-settings.keys'

// Cấu hình công khai và nhóm liên kết đổi ít: giữ tươi 5 phút cho cả phiên.
const PUBLIC_STALE_TIME = 5 * 60 * 1000
// Lần tải cấu hình lúc khởi động thử lại nhanh hai lần (mạng chập chờn khi vừa mở trang).
const SETTINGS_RETRY_DELAYS_MS = [250, 750]

export const siteSettingsQueries = {
  public: () => queryOptions({
    queryKey: siteSettingsKeys.public(),
    queryFn: getSiteSettings,
    staleTime: PUBLIC_STALE_TIME,
    retry: SETTINGS_RETRY_DELAYS_MS.length,
    retryDelay: (failureCount) => SETTINGS_RETRY_DELAYS_MS[failureCount],
  }),
  linkGroups: (placement) => queryOptions({
    queryKey: siteSettingsKeys.linkGroups(placement),
    queryFn: () => getLinkGroups(placement),
    staleTime: PUBLIC_STALE_TIME,
  }),
}
