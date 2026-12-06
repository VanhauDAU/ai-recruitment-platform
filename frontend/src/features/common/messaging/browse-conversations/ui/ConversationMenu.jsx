import { BanIcon, EllipsisIcon, LockOpenIcon, TagIcon, Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { connectPath, useConversationOptions } from '@/entities/messaging/conversation'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import ConfirmActionModal from '@/shared/ui/confirm-action/ConfirmActionModal'
import { IconButton, Menu } from '@/shared/ui/core'
import LabelsDialog from './LabelsDialog'

export default function ConversationMenu({ portal, conversation, active }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [confirm, setConfirm] = useState(null)
  const [labeling, setLabeling] = useState(false)
  const { clear, block } = useConversationOptions(portal, conversation.public_id)
  const name = conversation.counterpart?.name || ''
  const blocked = Boolean(conversation.blocked_by_me)
  const fail = (error) => toast.error(getApiErrorMessage(error, m.connect_action_failed()))

  const items = [
    { key: 'labels', icon: <TagIcon aria-hidden />, label: m.connect_menu_labels(), onSelect: () => setLabeling(true) },
    blocked
      ? {
        key: 'unblock',
        icon: <LockOpenIcon aria-hidden />,
        label: m.connect_menu_unblock(),
        onSelect: () => block.mutate(false, { onSuccess: () => toast.success(m.connect_unblocked_done()), onError: fail }),
      }
      : { key: 'block', icon: <BanIcon aria-hidden />, label: m.connect_menu_block(), onSelect: () => setConfirm('block') },
    { key: 'delete', icon: <Trash2Icon aria-hidden />, label: m.connect_menu_delete(), danger: true, onSelect: () => setConfirm('delete') },
  ]
  const run = () => {
    if (confirm === 'delete') {
      clear.mutate(undefined, {
        onSuccess: () => {
          setConfirm(null)
          toast.success(m.connect_deleted())
          if (active) navigate(connectPath(portal))
        },
        onError: fail,
      })
    } else {
      block.mutate(true, {
        onSuccess: () => {
          setConfirm(null)
          toast.success(m.connect_blocked_done())
        },
        onError: fail,
      })
    }
  }

  return (
    <div className={`pc-conv-item__menu${open || confirm || labeling ? ' pc-conv-item__menu--open' : ''}`}>
      <Menu
        open={open}
        onOpenChange={setOpen}
        items={items}
        trigger={<IconButton label={m.connect_menu_label()} size="sm"><EllipsisIcon aria-hidden /></IconButton>}
      />
      <ConfirmActionModal
        open={Boolean(confirm)}
        danger={confirm === 'delete'}
        title={confirm === 'delete' ? m.connect_delete_title() : m.connect_block_title({ name })}
        description={confirm === 'delete' ? m.connect_delete_text({ name }) : m.connect_block_text()}
        cancelText={m.connect_cancel()}
        confirmText={confirm === 'delete' ? m.connect_menu_delete() : m.connect_menu_block()}
        confirmLoading={clear.isPending || block.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={run}
      />
      {labeling && <LabelsDialog open portal={portal} conversation={conversation} onClose={() => setLabeling(false)} />}
    </div>
  )
}
