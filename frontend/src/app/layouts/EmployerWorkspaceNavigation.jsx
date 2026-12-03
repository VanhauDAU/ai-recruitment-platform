import {
  Building2Icon,
  CalendarClockIcon,
  FileTextIcon,
  InboxIcon,
  LayoutDashboardIcon,
  MegaphoneIcon,
  UserCogIcon,
  UsersIcon,
} from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'

const link = (path, label, icon) => ({ key: employerAppPath(path), to: employerAppPath(path), label, icon })
/** Nhóm có trang riêng: bấm tên vào `path`, mũi tên mới mở mục con. */
const group = (key, path, label, icon, children) => ({
  key, to: employerAppPath(path), activeKey: employerAppPath(path), label, icon, children,
})

/**
 * Mục của sidebar NTD. Trang dùng hằng ngày luôn hiện; công cụ tìm nguồn ứng viên và các trang
 * tài khoản gom thành nhóm mở/thu. "Quản lý CV" và "Tài khoản" là nhóm có trang riêng (danh sách
 * CV, cài đặt tài khoản). `unreadApplications` đánh số ở mục "Quản lý CV".
 */
export function employerNavItems({ unreadApplications = 0 } = {}) {
  return [
    link('/tong-quan', m.employer_workspace_title_dashboard(), <LayoutDashboardIcon />),
    { type: 'divider', key: 'divider-work' },
    link('/chien-dich', m.employer_workspace_title_campaigns(), <MegaphoneIcon />),
    link('/tin-tuyen-dung', m.employer_workspace_title_jobs(), <FileTextIcon />),
    {
      ...group('cv', '/ho-so-ung-tuyen', m.employer_workspace_nav_group_cv(), <InboxIcon />, [
        link('/yeu-cau-ket-noi-cv', m.employer_workspace_title_connection_requests()),
      ]),
      count: unreadApplications,
      countLabel: m.employer_workspace_nav_unread_cv_count({ count: unreadApplications }),
    },
    link('/lich-phong-van', m.interview_page_title(), <CalendarClockIcon />),
    {
      key: 'sourcing',
      label: m.employer_workspace_nav_group_sourcing(),
      icon: <UsersIcon />,
      children: [
        link('/tim-ung-vien', m.employer_workspace_title_candidate_search()),
        link('/kho-ung-vien', m.employer_workspace_title_talent_pool()),
        link('/ung-vien-bi-chan', m.employer_workspace_title_candidate_blocks()),
      ],
    },
    { type: 'divider', key: 'divider-company' },
    link('/trang-cong-ty', m.employer_workspace_title_company_page(), <Building2Icon />),
    group('account', '/cai-dat/thong-tin-tai-khoan', m.employer_workspace_nav_group_account(), <UserCogIcon />, [
      link('/thong-bao', m.employer_workspace_title_notifications()),
      link('/lich-su-hoat-dong', m.employer_workspace_title_activities()),
    ]),
  ]
}

const SECTION_PATHS = [
  '/tong-quan', '/chien-dich', '/tin-tuyen-dung', '/trang-cong-ty', '/ho-so-ung-tuyen', '/yeu-cau-ket-noi-cv', '/lich-phong-van',
  '/kho-ung-vien', '/tim-ung-vien', '/ung-vien-bi-chan', '/thong-bao', '/lich-su-hoat-dong',
].map((path) => employerAppPath(path))

/** Trang chi tiết/form giữ sáng mục cha (form sửa tin sáng "Tin tuyển dụng"). */
export function employerSelectedMenuKey(pathname) {
  if (pathname.startsWith(employerAppPath('/cai-dat')) || pathname === employerAppPath('/xac-thuc-so-dien-thoai')) {
    return employerAppPath('/cai-dat/thong-tin-tai-khoan')
  }
  return SECTION_PATHS.find((path) => pathname === path || pathname.startsWith(`${path}/`)) || pathname
}
