import { useWatch } from 'react-hook-form'
import { Alert, Combobox, FormField } from '@/shared/ui/core'
import {
  announcementPrefixRouteGroups,
  isValidAnnouncementPathPrefix,
} from '../model/route-catalog'

// Khi chạy theo domain riêng, hai cổng có thể chung một prefix: giữ lựa chọn đầu tiên.
function prefixOptions(surfaces) {
  const seen = new Set()
  return announcementPrefixRouteGroups(surfaces)
    .flatMap((group) => group.options)
    .filter((option) => !seen.has(option.value) && seen.add(option.value))
}

function prefixRules(label) {
  return {
    validate: (values = []) => {
      const invalid = values.find((value) => !isValidAnnouncementPathPrefix(value))
      return !invalid || `${label} "${invalid}" không hợp lệ.`
    },
  }
}

export default function AnnouncementRouteTargetFields() {
  const surfaces = useWatch({ name: 'surfaces' })
  const options = prefixOptions(surfaces)

  return (
    <>
      <FormField
        name="include_path_prefixes"
        label="Chỉ hiển thị tại các nhóm trang"
        description="Để trống = mọi trang thuộc surface đã chọn. Có thể tìm, chọn nhiều hoặc gõ prefix tùy chỉnh rồi nhấn Enter."
        rules={prefixRules('Prefix chỉ hiển thị')}
      >
        <Combobox multiple creatable options={options} placeholder="Ví dụ: Danh sách việc làm, Cài đặt tài khoản…" />
      </FormField>
      <FormField
        name="exclude_path_prefixes"
        label="Không hiển thị tại các nhóm trang"
        description="Danh sách loại trừ luôn được ưu tiên sau danh sách phía trên. Có thể gõ prefix tùy chỉnh rồi nhấn Enter."
        rules={prefixRules('Prefix loại trừ')}
      >
        <Combobox multiple creatable options={options} placeholder="Ví dụ: Đăng nhập, Xác thực email…" />
      </FormField>
      <Alert tone="info" title="Surface giới hạn đúng cổng. Route “chỉ hiển thị” thu hẹp phạm vi trong cổng đó; route “không hiển thị” luôn thắng nếu cùng khớp." />
    </>
  )
}
