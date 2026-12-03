import { EmailVerificationPanel } from '@/features/common/account/auth'

// Trang /tai-khoan/xac-thuc-email (ứng viên) và /tuyendung/app/xac-thuc-email (NTD).
export default function VerifyEmail(props) {
  return <div className="ds-native"><EmailVerificationPanel {...props} /></div>
}
