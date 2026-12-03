import { memo, useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { toast } from '@/shared/lib/toast'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { submitFeedback } from '../api/submit-feedback.api'
import { useSession } from '@/entities/account/session'
import { useSiteSettings } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion'
import { useAppForm } from '@/shared/lib/forms'
import AnimatedEmoji from '@/shared/ui/AnimatedEmoji'
import { Button, Dialog, FormField, Input, Textarea } from '@/shared/ui/core'

// Chủ đề góp ý — khớp Feedback.Category ở backend.
const FEEDBACK_TOPICS = [
  { value: 'bug', label: m.candidate_feedback_topic_bug() },
  { value: 'ui_ux', label: 'Giao diện, trải nghiệm' },
  { value: 'feature', label: 'Tính năng sản phẩm' },
  { value: 'job_quality', label: 'Chất lượng tin tuyển dụng' },
  { value: 'account', label: 'Tài khoản & bảo mật' },
  { value: 'performance', label: 'Tốc độ, hiệu năng' },
  { value: 'other', label: 'Khác' },
]

// Mức hài lòng — khớp Feedback.Satisfaction ở backend.
// Emoji động giống khối đánh giá tin ở trang chi tiết (shared/ui/AnimatedEmoji).
const SATISFACTIONS = [
  { value: 'very_unsatisfied', emoji: 'crying', label: 'Rất tệ' },
  { value: 'unsatisfied', emoji: 'sad', label: 'Tệ' },
  { value: 'neutral', emoji: 'neutral', label: 'Bình thường' },
  { value: 'satisfied', emoji: 'happy', label: 'Tốt' },
  { value: 'very_satisfied', emoji: 'star-struck', label: 'Tuyệt vời' },
]

// Ngữ cảnh gửi kèm để tái hiện lỗi (không chứa dữ liệu cá nhân ngoài trình duyệt).
function clientInfo() {
  const standalone = globalThis.matchMedia?.('(display-mode: standalone)').matches || globalThis.navigator?.standalone === true
  return {
    viewport: `${window.innerWidth}x${window.innerHeight}`,
    screen: `${window.screen?.width}x${window.screen?.height}`,
    dpr: window.devicePixelRatio,
    standalone: Boolean(standalone),
    touch: globalThis.matchMedia?.('(pointer: coarse)').matches ?? false,
    language: navigator.language,
    user_agent: navigator.userAgent,
  }
}

const EMPTY_VALUES = { content: '', phone: '', email: '' }
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Form góp ý sản phẩm (mở từ cụm nút nổi hoặc nút góp ý góc phải). Chủ đề + mức hài lòng là state
// ngoài form (UI dạng chip/emoji) nên validate chủ đề thủ công.
function FeedbackDialog({ open, onClose }) {
  const { isAuthenticated } = useSession()
  const { siteName } = useSiteSettings()
  const [topic, setTopic] = useState(null)
  const [topicError, setTopicError] = useState(false)
  const [satisfaction, setSatisfaction] = useState(null)
  const [hoveredSatisfaction, setHoveredSatisfaction] = useState(null)
  const reduceMotion = useReducedMotion()
  const [submitting, setSubmitting] = useState(false)
  const form = useAppForm({ defaultValues: EMPTY_VALUES })

  async function handleFeedback(values) {
    if (!topic) {
      setTopicError(true)
      return
    }
    setSubmitting(true)
    try {
      await submitFeedback({
        category: topic,
        content: values.content,
        satisfaction: satisfaction || '',
        phone: values.phone || '',
        email: values.email || '',
        page_url: `${window.location.pathname}${window.location.search}`.slice(0, 500),
        client_info: clientInfo(),
      })
      toast.success('Cảm ơn bạn đã góp ý! Chúng tôi sẽ xem xét sớm nhất.')
      onClose()
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Gửi góp ý thất bại, vui lòng thử lại.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} centered label={m.candidate_feedback_dialog_label()} className="[--ds-dialog-width:780px]">
      <div className="pt-1">
        <h3 className="text-xl font-extrabold text-gray-900">Góp ý sản phẩm</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-gray-500">
          Phản hồi của bạn rất quan trọng, {siteName} mong nhận được nhiều góp ý từ bạn để cải thiện sản phẩm tốt hơn.
        </p>
      </div>

      <FormProvider {...form}>
        <form noValidate onSubmit={form.handleSubmit(handleFeedback)} className="mt-5">
          {/* Chủ đề: pill chọn trực tiếp, không dropdown */}
          <div className="mb-5">
            <p className="mb-2.5 text-sm font-semibold text-gray-800">
              Chủ đề cần góp ý <span className="text-red-500">*</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {FEEDBACK_TOPICS.map((option) => {
                const active = topic === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => { setTopic(option.value); setTopicError(false) }}
                    className={`cursor-pointer rounded-full px-4 py-2 text-sm font-medium transition-all duration-200 ${
                      active
                        ? 'bg-[var(--brand-primary)] text-white shadow-sm shadow-[var(--brand-primary)]/30'
                        : 'bg-gray-100 text-gray-700 hover:bg-[var(--brand-primary-soft)] hover:text-[var(--brand-primary)]'
                    }`}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>
            {topicError && <p className="mt-1.5 text-xs text-red-500">Vui lòng chọn chủ đề góp ý.</p>}
          </div>

          <FormField
            name="content"
            required={false}
            className="mb-6"
            label={<span className="text-sm font-semibold text-gray-800">Mô tả góp ý <span className="text-red-500">*</span></span>}
            rules={{
              required: 'Vui lòng nhập mô tả góp ý.',
              minLength: { value: 10, message: 'Mô tả góp ý cần ít nhất 10 ký tự.' },
            }}
          >
            <Textarea
              rows={4}
              maxLength={2000}
              showCount
              placeholder={topic === 'bug'
                ? m.candidate_feedback_bug_placeholder()
                : `Mô tả góp ý của bạn giúp ${siteName} cải tiến sản phẩm, hỗ trợ bạn tốt hơn`}
            />
          </FormField>

          {/* Mức hài lòng: mặt cười tròn chọn 1 */}
          <div className="mb-6">
            <p className="mb-3 text-sm font-semibold text-gray-800">Bạn có hài lòng với {siteName} không?</p>
            <div className="flex items-start justify-between gap-1 sm:justify-around">
              {SATISFACTIONS.map((option) => {
                const active = satisfaction === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-label={option.label}
                    aria-pressed={active}
                    onClick={() => setSatisfaction(active ? null : option.value)}
                    onMouseEnter={() => setHoveredSatisfaction(option.value)}
                    onMouseLeave={() => setHoveredSatisfaction(null)}
                    className="group flex cursor-pointer flex-col items-center gap-1.5"
                  >
                    <span
                      className={`flex h-14 w-14 items-center justify-center rounded-full transition-all duration-200 group-hover:scale-110 ${
                        active
                          ? 'scale-110 bg-[var(--brand-primary-soft)] ring-2 ring-[var(--brand-primary)]'
                          : `bg-gray-50 ${satisfaction ? 'opacity-60 grayscale group-hover:opacity-100 group-hover:grayscale-0' : ''}`
                      }`}
                    >
                      <AnimatedEmoji name={option.emoji} size={40} animated={!reduceMotion && (active || hoveredSatisfaction === option.value)} />
                    </span>
                    <span className={`text-[11px] transition ${active ? 'font-semibold text-[var(--brand-primary)]' : 'text-gray-500'}`}>
                      {option.label}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {!isAuthenticated && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField name="phone" label={<span className="text-sm font-semibold text-gray-800">Số điện thoại</span>}>
                  <Input placeholder="Số điện thoại (không bắt buộc)" />
                </FormField>
                <FormField name="email" label={<span className="text-sm font-semibold text-gray-800">Email</span>} rules={{ pattern: { value: EMAIL_PATTERN, message: 'Email không hợp lệ.' } }}>
                  <Input type="email" placeholder="Email (không bắt buộc)" />
                </FormField>
              </div>
              <p className="mt-2 text-xs text-gray-500">
                {siteName} sẽ phản hồi tới số điện thoại hoặc email bạn nhập trong vòng 24h (không kể Thứ 7, Chủ nhật, ngày lễ).
              </p>
            </>
          )}

          <div className="mt-6 flex gap-3">
            <Button size="lg" className="!px-6" onClick={onClose}>Huỷ</Button>
            <Button size="lg" variant="primary" type="submit" loading={submitting} className="flex-1">Gửi phản hồi</Button>
          </div>
        </form>
      </FormProvider>
    </Dialog>
  )
}

// Mỗi lần mở lại là một lượt góp ý mới, không giữ nháp cũ: đổi `key` để form dựng lại từ đầu
// (đóng thì giữ nguyên để hộp thoại chạy hiệu ứng đóng).
function FeedbackModal({ open, onClose }) {
  const [round, setRound] = useState({ open, count: 0 })
  if (round.open !== open) setRound({ open, count: open ? round.count + 1 : round.count })
  return <FeedbackDialog key={round.count} open={open} onClose={onClose} />
}

// Nơi mở (cụm nút nổi) vẽ lại theo cuộn/khung nhìn; memo để ô đang gõ không bị vẽ lại theo.
export default memo(FeedbackModal)
