import { App as AntApp, ConfigProvider } from 'antd'
import { useMemo } from 'react'
import { Outlet } from 'react-router'
import { DEFAULT_SITE_SETTINGS, settingText, useSiteSettings } from '@/entities/system/site-settings'
import BrandLoader from '@/shared/ui/BrandLoader'
import { antdLocale } from '../providers/ui-locale'

// Mọi <Spin> trong cổng quản trị dùng linh vật ProCV. `em` bám token size của Spin.
const spinConfig = {
  indicator: <BrandLoader style={{ width: '2em', height: '2em', maxWidth: '2em' }} />,
}

/**
 * Phạm vi antd tạm thời của cổng quản trị (đợt 3 kế hoạch bỏ antd sẽ xóa file này). Trước đây
 * ConfigProvider + App của antd nằm ở provider gốc nên mọi trang tải antd; giờ chỉ route quản
 * trị (tải lười) bọc nó, cổng ứng viên và NTD không còn kéo antd vào bundle.
 */
export default function AdminAntdScope() {
  const { settings } = useSiteSettings()
  const primaryColor = settingText(settings.brand_primary_color, DEFAULT_SITE_SETTINGS.brand_primary_color)
  const theme = useMemo(() => ({
    token: { colorPrimary: primaryColor, borderRadius: 8, fontFamily: 'Inter, system-ui, sans-serif' },
  }), [primaryColor])

  return (
    <ConfigProvider theme={theme} spin={spinConfig} locale={antdLocale}>
      <AntApp>
        <Outlet />
      </AntApp>
    </ConfigProvider>
  )
}
