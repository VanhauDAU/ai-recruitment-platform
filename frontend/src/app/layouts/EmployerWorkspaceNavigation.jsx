import {
  BellIcon,
  Building2Icon,
  CalendarClockIcon,
  FileTextIcon,
  HistoryIcon,
  InboxIcon,
  LayoutDashboardIcon,
  MegaphoneIcon,
  SearchIcon,
  SettingsIcon,
  UserStarIcon,
  UserXIcon,
} from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'

const link = (path, label, icon) => ({ key: employerAppPath(path), to: employerAppPath(path), label, icon })

/**
 * Mục của sidebar NTD, phẳng (không gập) và chia theo việc: xử lý tuyển dụng hằng ngày, tìm nguồn
 * ứng viên, rồi công ty & tài khoản. `unreadApplications` đánh số ở mục "CV ứng tuyển".
 */
export function employerNavItems({ unreadApplications = 0 } = {}) {
  return [
    link('/tong-quan', m.employer_workspace_title_dashboard(), <LayoutDashboardIcon />),
    {
      key: 'recruiting',
      label: m.employer_workspace_nav_group_recruiting(),
      items: [
        link('/chien-dich', m.employer_workspace_title_campaigns(), <MegaphoneIcon />),
        link('/tin-tuyen-dung', m.employer_workspace_title_jobs(), <FileTextIcon />),
        {
          ...link('/ho-so-ung-tuyen', m.employer_workspace_title_applications(), <InboxIcon />),
          count: unreadApplications,
          countLabel: m.employer_workspace_nav_unread_cv_count({ count: unreadApplications }),
        },
        link('/lich-phong-van', m.interview_page_title(), <CalendarClockIcon />),
      ],
    },
    {
      key: 'sourcing',
      label: m.employer_workspace_nav_group_sourcing(),
      items: [
        link('/tim-ung-vien', m.employer_workspace_title_candidate_search(), <SearchIcon />),
        link('/kho-ung-vien', m.employer_workspace_title_talent_pool(), <UserStarIcon />),
        link('/ung-vien-bi-chan', m.employer_workspace_title_candidate_blocks(), <UserXIcon />),
      ],
    },
    {
      key: 'company-account',
      label: m.employer_workspace_nav_group_company_account(),
      items: [
        link('/trang-cong-ty', m.employer_workspace_title_company_page(), <Building2Icon />),
        link('/thong-bao', m.employer_workspace_title_notifications(), <BellIcon />),
        link('/lich-su-hoat-dong', m.employer_workspace_title_activities(), <HistoryIcon />),
        link('/cai-dat/thong-tin-tai-khoan', m.employer_workspace_nav_account_settings(), <SettingsIcon />),
      ],
    },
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
