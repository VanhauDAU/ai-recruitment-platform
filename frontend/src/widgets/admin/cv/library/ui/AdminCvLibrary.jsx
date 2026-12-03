import { useSearchParams } from 'react-router'
import { m } from '@/shared/config/i18n'
import { Alert, Tabs } from '@/shared/ui/core'
import BackgroundsTab from './BackgroundsTab'
import CollectionTab from './CollectionTab'

const TABS = [
  { value: 'colors', label: m.admin_cv_library_colors, hint: m.admin_cv_library_colors_hint, content: <CollectionTab kind="colors" /> },
  { value: 'categories', label: m.admin_cv_categories, hint: m.admin_cv_library_categories_hint, content: <CollectionTab kind="categories" /> },
  { value: 'backgrounds', label: m.admin_cv_library_backgrounds, hint: m.admin_cv_library_backgrounds_hint, content: <BackgroundsTab /> },
]

/** Thư viện dùng chung của các mẫu: màu, danh mục, hình nền; tab đang mở nằm trên URL (`?tab=`). */
export default function AdminCvLibrary() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.some((item) => item.value === params.get('tab')) ? params.get('tab') : 'colors'
  return (
    <Tabs
      variant="pill"
      ariaLabel={m.admin_cv_tab_library()}
      value={tab}
      onChange={(next) => setParams({ tab: next }, { replace: true })}
      items={TABS.map(({ value, label, hint, content }) => ({
        value,
        label: label(),
        content: (
          <div className="grid gap-3">
            <Alert tone="info" title={hint()} />
            {content}
          </div>
        ),
      }))}
      panelClassName="pt-3"
    />
  )
}
