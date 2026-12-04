import {
  IconBell,
  IconBuilding,
  IconCalendarTime,
  IconFileCv,
  IconFileDescription,
  IconHistory,
  IconLayoutDashboard,
  IconSettings,
  IconSpeakerphone,
  IconUsersGroup,
} from '@tabler/icons-react'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'

const link = (path, label, icon) => ({ key: employerAppPath(path), to: employerAppPath(path), label, icon })
/** Nhóm có trang riêng: bấm tên vào `path`, mũi tên mới mở mục con. */
const group = (key, path, label, icon, children) => ({
  key, to: employerAppPath(path), activeKey: employerAppPath(path), label, icon, children,
})

/**
 * Mục của sidebar NTD, năm khối ngăn bằng gạch ngang: bảng tin · chiến dịch và tin tuyển dụng ·
 * CV, lịch phỏng vấn và nguồn ứng viên · trang công ty · thông báo, lịch sử và cài đặt tài khoản.
 * Chỉ hai nhóm mở/thu: "Quản lý CV" (có trang danh sách CV riêng, đánh số CV chưa xem) và "Nguồn
 * ứng viên", thu gọn mặc định (chỉ nhóm chứa trang đang xem tự mở); các trang tài khoản là mục phẳng có icon để thấy ngay.
 */
export function employerNavItems({ unreadApplications = 0 } = {}) {
  return [
    link('/tong-quan', m.employer_workspace_title_dashboard(), <IconLayoutDashboard />),
    { type: 'divider', key: 'divider-work' },
    link('/chien-dich', m.employer_workspace_title_campaigns(), <IconSpeakerphone />),
    link('/tin-tuyen-dung', m.employer_workspace_title_jobs(), <IconFileDescription />),
    { type: 'divider', key: 'divider-candidates' },
    {
      ...group('cv', '/ho-so-ung-tuyen', m.employer_workspace_nav_group_cv(), <IconFileCv />, [
        link('/yeu-cau-ket-noi-cv', m.employer_workspace_title_connection_requests()),
      ]),
      count: unreadApplications,
      countTone: 'brand',
      countLabel: m.employer_workspace_nav_unread_cv_count({ count: unreadApplications }),
    },
    link('/lich-phong-van', m.interview_page_title(), <IconCalendarTime />),
    {
      key: 'sourcing',
      label: m.employer_workspace_nav_group_sourcing(),
      icon: <IconUsersGroup />,
      children: [
        link('/tim-ung-vien', m.employer_workspace_title_candidate_search()),
        link('/kho-ung-vien', m.employer_workspace_title_talent_pool()),
        link('/ung-vien-bi-chan', m.employer_workspace_title_candidate_blocks()),
      ],
    },
    { type: 'divider', key: 'divider-company' },
    link('/trang-cong-ty', m.employer_workspace_title_company_page(), <IconBuilding />),
    { type: 'divider', key: 'divider-account' },
    link('/thong-bao', m.employer_workspace_title_notifications(), <IconBell />),
    link('/lich-su-hoat-dong', m.employer_workspace_title_activities(), <IconHistory />),
    link('/cai-dat/thong-tin-tai-khoan', m.employer_workspace_nav_account_settings(), <IconSettings />),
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
