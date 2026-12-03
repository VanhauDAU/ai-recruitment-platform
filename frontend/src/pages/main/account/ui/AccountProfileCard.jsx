import { CameraIcon, CircleCheckIcon, CircleHelpIcon, TriangleAlertIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { AiPolicyLink, AiRecommendationSwitch } from '@/features/main/job/toggle-ai-recommendation'
import { m } from '@/shared/config/i18n'
import { useSession } from '@/entities/account/session'
import { AvatarEditorModal } from '@/features/common/account/edit-profile'
import { useSiteSettings } from '@/entities/system/site-settings'
import { Avatar, Popover } from '@/shared/ui/core'

// Thẻ tài khoản gọn ở đầu cột trái: ảnh đại diện, tên, trạng thái xác thực email
// và công tắc gợi ý việc làm bằng AI.
export default function AccountProfileCard() {
  const { user } = useSession()
  // "Tài khoản đã xác thực" = đã chứng minh sở hữu email (link/OTP xác thực,
  // đăng nhập Google, đặt lại mật khẩu hoặc đổi email qua mã).
  const verified = user?.email_verified
  const [avatarOpen, setAvatarOpen] = useState(false)

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-3 px-3 py-3 sm:px-4">
        <div className="relative shrink-0">
          <Avatar size={48} src={user?.avatar_url || undefined} icon={<CameraIcon />} />
          <button
            type="button"
            aria-label="Đổi ảnh đại diện"
            onClick={() => setAvatarOpen(true)}
            className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-[var(--brand-primary)] text-[10px] text-white ring-2 ring-white transition hover:bg-[var(--brand-primary-hover)]"
          >
            <CameraIcon />
          </button>
          <AvatarEditorModal open={avatarOpen} onClose={() => setAvatarOpen(false)} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-slate-500">Chào bạn trở lại,</p>
          <p className="truncate text-sm font-bold text-slate-900">{user?.full_name || 'Ứng viên'}</p>
          {verified ? (
            <span className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
              <CircleCheckIcon fill="currentColor" stroke="#fff" className="text-[10px]" /> Tài khoản đã xác thực
            </span>
          ) : (
            <Link
              to="/tai-khoan/xac-thuc-email"
              className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-amber-600 hover:underline"
            >
              <TriangleAlertIcon fill="currentColor" stroke="#fff" /> Tài khoản chưa xác thực
            </Link>
          )}
        </div>
      </div>

      <SuggestionToggleRow />
    </section>
  )
}

// Công tắc đồng ý gợi ý việc làm bằng AI (AI_RECOMMENDATION). Độc lập với nhu cầu
// công việc; bật hay tắt đều hỏi lại bằng popup.
function SuggestionToggleRow() {
  const { siteName } = useSiteSettings()
  const help = (
    <p className="max-w-64 text-xs leading-5 text-slate-600">
      {m.candidate_reco_toggle_help({ site: siteName })} <AiPolicyLink />.
    </p>
  )

  return (
    <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-3 py-2.5 sm:px-4">
      <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-700">
        {m.candidate_reco_toggle_label()}
        <Popover
          openOnHover
          align="center"
          width="auto"
          trigger={(
            <button type="button" aria-label={m.candidate_reco_toggle_help_label()} className="cursor-pointer text-xs text-slate-400 hover:text-slate-600">
              <CircleHelpIcon />
            </button>
          )}
        >
          {help}
        </Popover>
      </span>
      <AiRecommendationSwitch />
    </div>
  )
}
