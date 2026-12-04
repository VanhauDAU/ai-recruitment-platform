import { ZapIcon } from 'lucide-react'
import { useState } from 'react'
import { m } from '@/shared/config/i18n'
import { useAiRecommendation } from '../model/use-ai-recommendation'
import AiRecommendationConfirmModal from './AiRecommendationConfirmModal'
import { Button } from '@/shared/ui/core'

export default function EnableAiRecommendationButton({ source = 'account_settings' }) {
  const { saving, setEnabled } = useAiRecommendation({ source })
  const [open, setOpen] = useState(false)

  async function confirm() {
    try {
      await setEnabled(true)
      setOpen(false)
    } catch {
    }
  }

  return (
    <>
      <Button variant="primary" shape="round" icon={<ZapIcon />} onClick={() => setOpen(true)} className="!font-bold">
        {m.candidate_reco_enable_action()}
      </Button>
      <AiRecommendationConfirmModal mode={open ? 'enable' : null} saving={saving} onCancel={() => setOpen(false)} onConfirm={confirm} />
    </>
  )
}
