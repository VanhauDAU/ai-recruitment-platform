import { SendIcon } from 'lucide-react'
import InterviewStepFields from './InterviewStepFields'
import { Button } from '@/shared/ui/core'

/**
 * Ô soạn câu trả lời. Dùng cả ở đáy hội thoại (lượt đang hỏi) lẫn ngay tại chỗ
 * khi ứng viên bấm "Sửa" một đáp án cũ — lúc đó có thêm nút "Huỷ".
 */
export default function ChatComposer({
  busy,
  catalog,
  onCancel,
  onQuickAnswer,
  onSend,
  sendLabel = 'Gửi',
  setField,
  step,
  values,
}) {
  return (
    <div className="space-y-3">
      <InterviewStepFields
        catalog={catalog}
        onQuickAnswer={onQuickAnswer}
        onSend={onSend}
        setField={setField}
        stepId={step.id}
        values={values}
      />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-5 text-slate-500">{step.hint}</p>
        <div className="flex shrink-0 items-center justify-end gap-2">
          {onCancel && (
            <Button
              onClick={onCancel}
              className="!h-10 !rounded-full !px-4 !font-medium !text-slate-500"
              variant="ghost"
            >
              Huỷ
            </Button>
          )}
          <Button
            variant="primary"
            // Icon chỉ trang trí: ẩn khỏi cây a11y để tên nút là "Gửi" chứ
            // không phải "send Gửi".
            icon={<SendIcon aria-hidden="true" />}
            loading={busy}
            disabled={catalog.loading && step.needsCatalog}
            onClick={() => onSend()}
            className="!h-10 !rounded-full !border-[var(--brand-primary)] !bg-[var(--brand-primary)] !px-6 !font-semibold hover:!bg-[var(--brand-primary-hover)]"
          >
            {sendLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
