import { HistoryIcon, LayoutDashboardIcon, LayoutTemplateIcon, MegaphoneIcon, SettingsIcon, BellIcon, FileTextIcon, UsersIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'

const link = (path, label, icon) => ({ key: employerAppPath(path), to: employerAppPath(path), label, icon })

export const CV_MANAGEMENT_MENU_KEY = 'cv-management'

/**
 * Mục của sidebar NTD: chỉ trang đang hoạt động, theo thứ tự công việc. Công cụ CV gom một
 * nhóm; `unreadApplications` đánh số ở mục hồ sơ và chấm đỏ ở nhóm khi nhóm đang đóng.
 */
export function employerNavItems({ unreadApplications = 0 } = {}) {
  const applications = {
    ...link('/ho-so-ung-tuyen', m.employer_workspace_title_applications()),
    count: unreadApplications,
    countLabel: m.employer_workspace_nav_unread_cv_count({ count: unreadApplications }),
  }
  return [
    link('/tong-quan', m.employer_workspace_title_dashboard(), <LayoutDashboardIcon />),
    { type: 'divider', key: 'divider-work' },
    link('/chien-dich', m.employer_workspace_title_campaigns(), <MegaphoneIcon />),
    link('/tin-tuyen-dung', m.employer_workspace_title_jobs(), <FileTextIcon />),
    link('/trang-cong-ty', m.employer_workspace_title_company_page(), <LayoutTemplateIcon />),
    {
      key: CV_MANAGEMENT_MENU_KEY,
      label: m.employer_workspace_nav_cv_management(),
      icon: <UsersIcon />,
      dot: unreadApplications > 0,
      dotLabel: m.employer_workspace_nav_has_unread_cv(),
      children: [
        applications,
        link('/lich-phong-van', m.interview_page_title()),
        link('/tim-ung-vien', m.employer_workspace_title_candidate_search()),
        link('/kho-ung-vien', m.employer_workspace_title_talent_pool()),
        link('/ung-vien-bi-chan', m.employer_workspace_title_candidate_blocks()),
      ],
    },
    { type: 'divider', key: 'divider-account' },
    link('/thong-bao', m.employer_workspace_title_notifications(), <BellIcon />),
    link('/lich-su-hoat-dong', m.employer_workspace_title_activities(), <HistoryIcon />),
    link('/cai-dat/thong-tin-tai-khoan', m.employer_workspace_nav_account_settings(), <SettingsIcon />),
  ]
}

const SECTION_PATHS = [
  '/tong-quan', '/chien-dich', '/tin-tuyen-dung', '/trang-cong-ty', '/ho-so-ung-tuyen', '/lich-phong-van',
  '/kho-ung-vien', '/tim-ung-vien', '/ung-vien-bi-chan', '/thong-bao', '/lich-su-hoat-dong',
].map((path) => employerAppPath(path))

/** Trang chi tiết/form giữ sáng mục cha (form sửa tin sáng "Tin tuyển dụng"). */
export function employerSelectedMenuKey(pathname) {
  if (pathname.startsWith(employerAppPath('/cai-dat')) || pathname === employerAppPath('/xac-thuc-so-dien-thoai')) {
    return employerAppPath('/cai-dat/thong-tin-tai-khoan')
  }
  return SECTION_PATHS.find((path) => pathname === path || pathname.startsWith(`${path}/`)) || pathname
}
