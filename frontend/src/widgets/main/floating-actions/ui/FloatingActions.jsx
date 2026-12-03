import { ChevronRightIcon, ChevronUpIcon, CircleHelpIcon, HeadphonesIcon, HeartIcon, MailIcon, MessageCircleIcon, MessageSquareIcon, PhoneIcon, ShieldIcon, XIcon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useLoginPrompt } from '@/features/common/account/auth'
import { useSession } from '@/entities/account/session'
import { useSavedJobs } from '@/features/main/job/saved-jobs'
import { useSiteSettings } from '@/entities/system/site-settings'
import { FeedbackModal } from '@/features/main/account/submit-feedback'
import { useVisualViewportBottomInset } from '@/shared/hooks/use-visual-viewport-bottom-inset'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { knowledgebaseSupportLinks } from '../model/knowledgebase-support-links'
import { CountBadge, Dialog, Tooltip } from '@/shared/ui/core'

const MENU_ID = 'floating-actions-menu'

// Số đếm đỏ ở góc trên phải nút tròn (như Badge nhỏ của antd trước đây).
function WithCount({ count, className = '', children }) {
  return (
    <span className={`relative inline-flex ${className}`}>
      {children}
      <CountBadge
        count={count}
        className="pointer-events-none absolute right-1 top-1 h-[14px] min-w-[14px] translate-x-1/2 -translate-y-1/2 !px-1 text-xs shadow-[0_0_0_1px_#fff]"
      />
    </span>
  )
}

export default function FloatingActions() {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated } = useSession()
  const { promptLogin } = useLoginPrompt()
  const { settings, siteName } = useSiteSettings()
  const { items, saveSuccess } = useSavedJobs()
  const viewportBottomInset = useVisualViewportBottomInset()

  // Khách bấm "Việc làm đã lưu" -> popup đăng nhập rồi mới vào trang, thay vì bị đá về /login.
  function openSavedJobs() {
    setSupportOpen(false)
    setMenuOpen(false)
    if (isAuthenticated) navigate('/viec-lam-da-luu')
    else promptLogin(() => navigate('/viec-lam-da-luu'))
  }
  const [supportOpen, setSupportOpen] = useState(false)
  const [wantOpen, setWantOpen] = useState(false)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const closeFeedback = useCallback(() => setFeedbackOpen(false), [setFeedbackOpen])
  const [saveNoticeOpen, setSaveNoticeOpen] = useState(false)
  const [heartPulseKey, setHeartPulseKey] = useState(0)
  const [showScrollTop, setShowScrollTop] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const rootRef = useRef(null)
  // Chỉ có tác dụng dưới md: mục ẩn/hiện bằng max-md:*, bung lần lượt từ dưới lên.
  const itemMotion = `transition duration-200 ease-out ${menuOpen ? '' : 'max-md:pointer-events-none max-md:invisible max-md:translate-y-3 max-md:scale-90 max-md:opacity-0'}`
  const itemDelay = (order) => ({ transitionDelay: menuOpen ? `${order * 45}ms` : '0ms' })

  // Sang trang khác: gập menu và hộp hỗ trợ ngay trong lần vẽ này.
  const [menuPath, setMenuPath] = useState(location.pathname)
  if (menuPath !== location.pathname) {
    setMenuPath(location.pathname)
    setMenuOpen(false)
    setSupportOpen(false)
  }

  useEffect(() => {
    if (!menuOpen && !supportOpen) return undefined
    const close = () => { setMenuOpen(false); setSupportOpen(false) }
    const onPointerDown = (event) => { if (!rootRef.current?.contains(event.target)) close() }
    const onKeyDown = (event) => { if (event.key === 'Escape') close() }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen, supportOpen])

  // Vừa lưu việc: hiện lời nhắc và nảy tim ngay; effect chỉ hẹn giờ tự ẩn.
  const [noticeFor, setNoticeFor] = useState(saveSuccess)
  if (noticeFor !== saveSuccess) {
    setNoticeFor(saveSuccess)
    if (saveSuccess) {
      setSaveNoticeOpen(true)
      setHeartPulseKey((key) => key + 1)
    }
  }
  useEffect(() => {
    if (!saveSuccess) return undefined
    const timer = window.setTimeout(() => setSaveNoticeOpen(false), 9000)
    return () => window.clearTimeout(timer)
  }, [saveSuccess])

  // Nút lên đầu trang chỉ có ở blog, theo vị trí cuộn.
  const onBlog = location.pathname.startsWith('/blog')
  useEffect(() => {
    if (!onBlog) return undefined
    const update = () => setShowScrollTop(window.scrollY > 420)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [onBlog])

  const zaloUrl = settings.contact_zalo_url
  const hotline = settings.hotline
  const knowledgebaseEnabled = settings.knowledgebase_public_enabled === true

  function openKnowledgebase(path) {
    setSupportOpen(false)
    navigate(path)
  }

  function openZalo() {
    if (!zaloUrl) {
      toast.info('Kênh Zalo chưa được cấu hình.')
      return
    }
    window.open(zaloUrl, '_blank', 'noreferrer')
  }

  const supportItems = [
    ...knowledgebaseSupportLinks(knowledgebaseEnabled).map((item) => ({
      ...item,
      icon: item.key === 'safety' ? <ShieldIcon /> : <CircleHelpIcon />,
      onClick: () => openKnowledgebase(item.path),
    })),
    { key: 'zalo', icon: <MessageCircleIcon />, label: 'Hỗ trợ qua Zalo', onClick: openZalo },
    {
      key: 'contact',
      icon: <PhoneIcon />,
      label: `Liên hệ ${siteName}`,
      onClick: () => (hotline ? (window.location.href = `tel:${String(hotline).replace(/\s/g, '')}`) : toast.info('Hotline chưa được cấu hình.')),
    },
  ]

  return (
    <>
      <div
        ref={rootRef}
        data-testid="floating-actions"
        className="fixed left-4 z-30 flex flex-col items-start gap-2.5 md:left-6"
        style={{
          bottom: `calc(clamp(1.25rem, 3vw, 2rem) + ${viewportBottomInset}px + var(--page-bottom-bar-height, 0px) + env(safe-area-inset-bottom, 0px))`,
        }}
      >
        {onBlog && showScrollTop && (
          <Tooltip content="Lên đầu trang" side="right">
            <button
              type="button"
              aria-label="Lên đầu trang"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-base text-slate-600 shadow-lg shadow-gray-500/15 transition hover:-translate-y-0.5 hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)]"
            >
              <ChevronUpIcon />
            </button>
          </Tooltip>
        )}
        {saveNoticeOpen && (
          <div
            role="status"
            className="absolute bottom-[calc(100%+12px)] left-0 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-[var(--brand-primary)]/20 bg-[#053a2c] p-3.5 text-xs leading-relaxed text-emerald-50 shadow-xl shadow-[var(--brand-primary)]/20"
            style={{ animation: 'savedNoticeIn 0.25s ease both' }}
          >
            <p className="font-bold text-white">Lưu tin thành công!</p>
            <p className="mt-0.5">
              Để xem <button type="button" onClick={openSavedJobs} className="cursor-pointer font-bold text-white underline underline-offset-2">Danh sách việc làm đã lưu</button>, click vào đây:
            </p>
          </div>
        )}
        <style>{`
          @keyframes savedHeartButton{0%{transform:scale(.72);box-shadow:0 0 0 0 color-mix(in srgb, var(--brand-primary) 45%, transparent)}45%{transform:scale(1.16);box-shadow:0 0 0 12px color-mix(in srgb, var(--brand-primary) 0%, transparent)}75%{transform:scale(.96)}100%{transform:scale(1);box-shadow:0 0 0 0 color-mix(in srgb, var(--brand-primary) 0%, transparent)}}
          @keyframes savedNoticeIn{from{opacity:0;transform:translateY(8px) scale(.96)}to{opacity:1;transform:translateY(0) scale(1)}}
        `}</style>

        {/* Màn hẹp: cả cụm gom vào một nút tròn, bấm mới bung lên lần lượt
            (speed dial). Desktop luôn hiện cả cụm, không có nút gom. */}
        <div id={MENU_ID} className="flex flex-col items-start gap-2.5 max-md:absolute max-md:bottom-[calc(100%+10px)] max-md:left-0 max-md:w-max">
        <div className={itemMotion} style={itemDelay(2)}>
          <Tooltip content="Việc làm đã lưu" side="right">
            <WithCount count={items.length}>
              <button
                key={heartPulseKey}
                type="button"
                aria-label="Việc làm đã lưu"
                onClick={openSavedJobs}
                className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-gray-200 bg-white text-lg text-rose-500 shadow-lg shadow-gray-500/15 transition hover:-translate-y-0.5 hover:border-rose-300"
                style={{ animation: heartPulseKey ? 'savedHeartButton 0.9s cubic-bezier(.2,.8,.2,1) both' : undefined }}
              >
                <HeartIcon fill="currentColor" />
              </button>
            </WithCount>
          </Tooltip>
        </div>

        <button
          type="button"
          onClick={() => { setMenuOpen(false); setWantOpen(true) }}
          className={`${itemMotion} flex cursor-pointer items-center gap-2 rounded-full border border-gray-200 bg-white py-2.5 pl-3 pr-4 text-sm font-semibold text-gray-700 shadow-lg shadow-gray-500/15 hover:-translate-y-0.5 hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)]`}
          style={itemDelay(1)}
        >
          <MessageSquareIcon className="text-base" />
          Góp ý
        </button>

        {/* Bọc riêng nút Hỗ trợ trong 1 khối `relative` để panel neo `absolute`
            đúng ngay phía trên nút này (mép trái trùng mép trái nút), thay vì
            xếp chung hàng với cả cụm 3 nút — nếu không panel (rộng 300px) sẽ
            mở ra phía trên toàn bộ cụm nút hẹp hơn, trông như lệch/nổi lệch bên. */}
        <div className={`relative ${itemMotion}`} style={itemDelay(0)}>
          {supportOpen && (
            <div
              className="absolute bottom-[calc(100%+12px)] left-0 w-[300px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-xl shadow-gray-500/15"
              style={{ animation: 'supportPanelIn 0.18s ease both' }}
            >
              <style>{`
                @keyframes supportPanelIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
              `}</style>
              <div className="flex items-start gap-3 bg-gradient-to-br from-[#053a2c] to-[var(--brand-primary)] p-4 text-white">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/20 text-xl">
                  <HeadphonesIcon />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold">Trung tâm hỗ trợ ứng viên</p>
                  <p className="mt-0.5 text-xs text-emerald-50">{siteName} thường phản hồi trong vòng 24h</p>
                </div>
                <button type="button" aria-label="Đóng" onClick={() => setSupportOpen(false)} className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-white/80 hover:bg-white/15">
                  <XIcon className="text-xs" />
                </button>
              </div>

              <div className="p-2">
                {supportItems.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={item.onClick}
                    className="group flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-[var(--brand-primary-soft)]"
                  >
                    <span className="text-base text-[var(--brand-primary)]">{item.icon}</span>
                    <span className="flex-1 text-sm font-medium text-gray-700">
                      {item.label}
                      {item.required && <span className="text-red-500"> *</span>}
                    </span>
                    <ChevronRightIcon className="text-[10px] transition" />
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setSupportOpen((open) => !open)}
            className={`flex cursor-pointer items-center gap-2 rounded-full py-2.5 pl-3 pr-4 text-sm font-semibold text-white shadow-lg shadow-[var(--brand-primary)]/30 transition hover:-translate-y-0.5 ${
              supportOpen ? 'bg-[var(--brand-primary-hover)]' : 'bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)]'
            }`}
          >
            <HeadphonesIcon className="text-base" />
            Hỗ trợ
          </button>
        </div>
        </div>

        <WithCount count={menuOpen ? 0 : items.length} className="md:!hidden">
          <button
            key={heartPulseKey}
            type="button"
            aria-expanded={menuOpen}
            aria-controls={MENU_ID}
            aria-label={menuOpen ? m.candidate_fab_close() : m.candidate_fab_open()}
            onClick={() => setMenuOpen((open) => !open)}
            className={`relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border text-lg shadow-lg transition active:scale-95 ${menuOpen ? 'border-transparent bg-slate-800 text-white shadow-slate-900/25' : 'border-gray-200 bg-white text-[var(--brand-primary)] shadow-gray-500/20'}`}
            style={{ animation: heartPulseKey && !menuOpen ? 'savedHeartButton 0.9s cubic-bezier(.2,.8,.2,1) both' : undefined }}
          >
            <HeadphonesIcon aria-hidden className={`absolute transition duration-300 ${menuOpen ? 'rotate-90 scale-50 opacity-0' : ''}`} />
            <XIcon aria-hidden className={`absolute text-base transition duration-300 ${menuOpen ? '' : '-rotate-90 scale-50 opacity-0'}`} />
          </button>
        </WithCount>
      </div>

      {/* ── Modal giữa màn hình "Bạn muốn?" (từ nút Góp ý) ── */}
      <Dialog open={wantOpen} onClose={() => setWantOpen(false)} centered label={m.candidate_fab_contact_dialog_label()} className="[--ds-dialog-width:560px]">
        <div className="pt-2">
          <h3 className="text-center text-xl font-extrabold text-gray-900">Bạn muốn?</h3>
          <p className="mt-1 text-center text-sm text-gray-500">Chọn cách bạn muốn kết nối với {siteName}</p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => { setWantOpen(false); setFeedbackOpen(true) }}
              className="group flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-gray-100 p-6 text-center transition hover:-translate-y-0.5 hover:border-[var(--brand-primary)] hover:bg-[var(--brand-primary-soft)] hover:shadow-lg hover:shadow-[var(--brand-primary)]/10"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--brand-primary-soft)] text-3xl text-[var(--brand-primary)] transition group-hover:scale-105">
                <MailIcon />
              </span>
              <span className="text-base font-bold text-gray-900">Góp ý sản phẩm</span>
              <span className="text-sm leading-snug text-gray-500">Chia sẻ ý kiến, đề xuất và nhận xét về sản phẩm</span>
            </button>

            <button
              type="button"
              onClick={() => { setWantOpen(false); openZalo() }}
              className="group flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-gray-100 p-6 text-center transition hover:-translate-y-0.5 hover:border-[#0068ff] hover:bg-blue-50/40 hover:shadow-lg hover:shadow-blue-600/10"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-lg font-extrabold text-[#0068ff] transition group-hover:scale-105">
                Zalo
              </span>
              <span className="text-base font-bold text-gray-900">Chat Zalo để được hỗ trợ</span>
              <span className="text-sm leading-snug text-gray-500">Yêu cầu hỗ trợ liên quan đến sản phẩm hoặc dịch vụ</span>
            </button>
          </div>

          <p className="mt-5 flex items-start gap-2 rounded-xl bg-[var(--brand-primary-soft)] px-4 py-3 text-xs leading-snug text-[var(--brand-primary-hover)]">
            <span className="text-sm">ℹ️</span>
            <span>Bạn đang gửi góp ý/yêu cầu hỗ trợ tới {siteName} — Nền tảng kết nối Ứng viên và Nhà tuyển dụng. Nhà tuyển dụng sẽ không đọc được góp ý này.</span>
          </p>
        </div>
      </Dialog>

      <FeedbackModal open={feedbackOpen} onClose={closeFeedback} />
    </>
  )
}
