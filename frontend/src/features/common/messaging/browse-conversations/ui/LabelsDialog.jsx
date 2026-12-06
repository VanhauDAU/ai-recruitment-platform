import { PlusIcon, Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import {
  LABEL_COLORS,
  LabelIcon,
  useAssignConversationLabels,
  useConversationLabels,
  useManageConversationLabels,
} from '@/entities/messaging/conversation'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import ConfirmActionModal from '@/shared/ui/confirm-action/ConfirmActionModal'
import { Button, Checkbox, Dialog, IconButton, Input, SkeletonText } from '@/shared/ui/core'

const MAX_NAME = 30
const COLOR_NAMES = {
  gray: m.connect_label_color_gray,
  red: m.connect_label_color_red,
  orange: m.connect_label_color_orange,
  yellow: m.connect_label_color_yellow,
  green: m.connect_label_color_green,
  teal: m.connect_label_color_teal,
  blue: m.connect_label_color_blue,
  purple: m.connect_label_color_purple,
  pink: m.connect_label_color_pink,
}

/** Gắn nhãn của tôi cho một hội thoại; tạo nhãn mới và xóa nhãn ngay trong hộp thoại. */
export default function LabelsDialog({ portal, conversation, open, onClose }) {
  const labels = useConversationLabels(portal, { enabled: open })
  const { create, remove } = useManageConversationLabels(portal)
  const assign = useAssignConversationLabels(portal, conversation.public_id)
  const [selected, setSelected] = useState(() => new Set((conversation.labels || []).map((label) => label.public_id)))
  const [name, setName] = useState('')
  const [color, setColor] = useState('blue')
  const [deleting, setDeleting] = useState(null)
  const fail = (error) => toast.error(getApiErrorMessage(error, m.connect_action_failed()))

  const toggle = (id, checked) => setSelected((current) => {
    const next = new Set(current)
    if (checked) next.add(id)
    else next.delete(id)
    return next
  })
  const add = (event) => {
    event.preventDefault()
    if (!name.trim()) return
    create.mutate({ name: name.trim(), color }, {
      onSuccess: (label) => {
        setName('')
        toggle(label.public_id, true)
      },
      onError: fail,
    })
  }
  const save = () => {
    const known = new Set((labels.data || []).map((label) => label.public_id))
    assign.mutate([...selected].filter((id) => known.has(id)), {
      onSuccess: () => {
        toast.success(m.connect_labels_saved())
        onClose()
      },
      onError: fail,
    })
  }
  const confirmDelete = () => remove.mutate(deleting.public_id, {
    onSuccess: () => {
      toggle(deleting.public_id, false)
      setDeleting(null)
    },
    onError: fail,
  })

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="sm"
      title={m.connect_labels_title()}
      description={m.connect_labels_hint()}
      footer={(
        <>
          <Button onClick={onClose}>{m.connect_cancel()}</Button>
          <Button variant="primary" loading={assign.isPending} disabled={!labels.isSuccess} onClick={save}>{m.connect_labels_save()}</Button>
        </>
      )}
    >
      {labels.isPending && <SkeletonText lines={3} />}
      {labels.isError && <p className="pc-note">{m.connect_labels_load_failed()}</p>}
      {labels.isSuccess && (
        labels.data.length ? (
          <ul className="pc-label-options">
            {labels.data.map((label) => (
              <li key={label.public_id} className="pc-label-option">
                <Checkbox checked={selected.has(label.public_id)} onChange={(checked) => toggle(label.public_id, checked)}>
                  <span className="pc-label-option__name"><LabelIcon color={label.color} />{label.name}</span>
                </Checkbox>
                <IconButton size="sm" label={m.connect_labels_delete({ name: label.name })} onClick={() => setDeleting(label)}>
                  <Trash2Icon aria-hidden />
                </IconButton>
              </li>
            ))}
          </ul>
        ) : <p className="pc-note pc-label-empty">{m.connect_labels_empty()}</p>
      )}
      <form className="pc-label-new" onSubmit={add}>
        <div className="pc-label-new__row">
          <Input
            size="sm"
            value={name}
            maxLength={MAX_NAME}
            onChange={(event) => setName(event.target.value)}
            placeholder={m.connect_labels_new_placeholder()}
            aria-label={m.connect_labels_new_label()}
          />
          <Button size="sm" type="submit" icon={<PlusIcon aria-hidden />} loading={create.isPending} disabled={!name.trim()}>
            {m.connect_labels_add()}
          </Button>
        </div>
        <div className="pc-label-colors" role="radiogroup" aria-label={m.connect_labels_color()}>
          {LABEL_COLORS.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={color === value}
              aria-label={COLOR_NAMES[value]()}
              className="pc-label-swatch"
              onClick={() => setColor(value)}
            >
              <LabelIcon color={value} />
            </button>
          ))}
        </div>
      </form>
      <ConfirmActionModal
        open={Boolean(deleting)}
        danger
        title={m.connect_labels_delete_title()}
        description={m.connect_labels_delete_text({ name: deleting?.name || '' })}
        cancelText={m.connect_cancel()}
        confirmText={m.connect_labels_delete_confirm()}
        confirmLoading={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </Dialog>
  )
}
