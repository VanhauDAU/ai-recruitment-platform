import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { ACCOUNT_ROOT } from '@/entities/account/account'
import { conversationKeys, getShareableCvs, useSendMessage } from '@/entities/messaging/conversation'
import { m } from '@/shared/config/i18n'
import { Alert, Button, Dialog, EmptyState, RadioGroup, SkeletonText, TextLink } from '@/shared/ui/core'

/** Pick one saved CV and send it into the conversation (`kind=cv`). */
export default function ShareCvModal({ conversation, onClose }) {
  const { send } = useSendMessage('candidate', conversation.public_id)
  const query = useQuery({ queryKey: conversationKeys.shareableCvs(), queryFn: getShareableCvs })
  const [selectedId, setSelectedId] = useState('')
  const cvs = query.data || []
  const selected = cvs.find((cv) => cv.public_id === selectedId)

  const share = () => {
    if (!selected) return
    send({ kind: 'cv', cv: selected.public_id }, { cv: { title: selected.title, cv_type: selected.cv_type, has_file: false } })
    onClose()
  }

  return (
    <Dialog
      open
      size="lg"
      title={m.connect_share_cv_title()}
      description={m.connect_share_cv_hint()}
      onClose={onClose}
      footer={(
        <>
          <Button onClick={onClose}>{m.connect_cancel()}</Button>
          <Button variant="primary" disabled={!selected} onClick={share}>{m.connect_share_send()}</Button>
        </>
      )}
    >
      <div className="flex flex-col gap-3">
        {query.isPending && <SkeletonText lines={3} />}
        {query.isError && <Alert tone="danger" title={m.connect_share_cv_load_failed()} />}
        {query.isSuccess && cvs.length === 0 && (
          <EmptyState
            compact
            title={m.connect_share_cv_empty()}
            action={<TextLink to={`${ACCOUNT_ROOT}/cv-cua-toi`}>{m.connect_share_cv_manage()}</TextLink>}
          />
        )}
        <RadioGroup
          variant="card"
          aria-label={m.connect_share_cv_title()}
          value={selectedId}
          onChange={setSelectedId}
          options={cvs.map((cv) => ({
            value: cv.public_id,
            label: cv.title,
            description: cv.cv_type === 'builder' ? m.connect_card_cv_builder() : m.connect_card_cv_uploaded(),
          }))}
        />
      </div>
    </Dialog>
  )
}
