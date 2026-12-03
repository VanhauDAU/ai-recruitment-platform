import { Undo2Icon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { recallTimeLeft } from '@/entities/messaging/conversation'
import { m } from '@/shared/config/i18n'
import { Button, Popover, PopoverClose } from '@/shared/ui/core'

/**
 * Undo button beside my bubble while it can still be recalled; asks once before
 * unsending and disappears by itself when the 60-second window closes.
 */
export default function RecallButton({ message, onRecall }) {
  const [, expire] = useState(0)
  const [open, setOpen] = useState(false)
  const left = recallTimeLeft(message)

  useEffect(() => {
    if (!left) return undefined
    const timer = window.setTimeout(() => expire((tick) => tick + 1), left)
    return () => window.clearTimeout(timer)
  }, [left])

  if (!left) return null
  const trigger = (
    <button type="button" className="pc-react__trigger" aria-label={m.connect_recall()} title={m.connect_recall()}>
      <Undo2Icon aria-hidden />
    </button>
  )
  return (
    <Popover trigger={trigger} open={open} onOpenChange={setOpen} side="top" align="end" width={260}>
      <p className="pc-recall__text">{m.connect_recall_confirm()}</p>
      <div className="pc-recall__actions">
        <PopoverClose render={<Button size="sm" />}>{m.common_action_cancel()}</PopoverClose>
        <Button
          size="sm"
          variant="primary"
          danger
          onClick={() => {
            setOpen(false)
            onRecall(message)
          }}
        >
          {m.connect_recall()}
        </Button>
      </div>
    </Popover>
  )
}
