import { ArrowLeft } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { Button } from '@/shared/ui/core'

const STATUS_TONES = { muted: 'text-fg-subtle', warning: 'text-warning', success: 'text-success' }

/**
 * Hàng nút chung cho mọi bước của wizard, dính đáy khung bước: trạng thái bên trái, Quay lại,
 * nút chính (Tiếp tục / Lưu và tiếp tục / Kích hoạt). `primary`: `{ label, onClick?, type?,
 * loading, disabled }`. Dưới 640px các nút xếp dọc, nút chính ở trên.
 */
export default function WizardFooter({ status, statusTone = 'muted', onBack, primary }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-2 flex flex-col-reverse gap-2 rounded-b-xl border-t border-line bg-surface/95 px-4 py-3 backdrop-blur sm:flex-row sm:items-center">
      {status && <p aria-live="polite" className={`text-center text-[13px] sm:mr-auto sm:text-left ${STATUS_TONES[statusTone]}`}>{status}</p>}
      <div className="flex flex-col-reverse gap-2 sm:ml-auto sm:flex-row">
        {onBack && (
          <Button icon={<ArrowLeft aria-hidden />} disabled={primary.loading} className="w-full sm:w-auto" onClick={onBack}>
            {m.employer_campaign_setup_back()}
          </Button>
        )}
        <Button
          type={primary.type || 'button'}
          variant="primary"
          loading={primary.loading}
          disabled={primary.disabled}
          className="w-full sm:w-auto"
          onClick={primary.onClick}
        >
          {primary.label}
        </Button>
      </div>
    </div>
  )
}
