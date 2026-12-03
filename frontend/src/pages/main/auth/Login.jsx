import { CandidateLoginContent } from '@/features/common/account/auth'

export default function Login() {
  // Form vốn dùng design system trước khi bỏ antd: `ds-native` giữ dáng cũ, không theo skin ứng viên.
  return <div className="ds-native"><CandidateLoginContent /></div>
}
