import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { conversationKeys, getShareableJobs, useSendMessage } from '@/entities/messaging/conversation'
import { m } from '@/shared/config/i18n'
import { matchesQuery } from '@/shared/lib/text'
import { Alert, Button, Dialog, EmptyState, RadioGroup, SearchInput, SkeletonText } from '@/shared/ui/core'

/** Pick one of the company's public jobs and send it as a job card (`kind=job`). */
export default function ShareJobModal({ conversation, onClose }) {
  const { send } = useSendMessage('employer', conversation.public_id)
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const query = useQuery({ queryKey: conversationKeys.shareableJobs(), queryFn: getShareableJobs })
  const allJobs = query.data || []
  const jobs = allJobs.filter((job) => matchesQuery(job.title, search))
  const selected = allJobs.find((job) => job.public_id === selectedId)

  const share = () => {
    if (!selected) return
    send({ kind: 'job', job: selected.public_id }, { job: { public_id: selected.public_id, title: selected.title, slug: selected.slug } })
    onClose()
  }

  return (
    <Dialog
      open
      size="lg"
      title={m.connect_share_job_title()}
      onClose={onClose}
      footer={(
        <>
          <Button onClick={onClose}>{m.connect_cancel()}</Button>
          <Button variant="primary" disabled={!selected} onClick={share}>{m.connect_share_send()}</Button>
        </>
      )}
    >
      <div className="flex flex-col gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder={m.connect_share_job_search()} aria-label={m.connect_share_job_search()} />
        {query.isPending && <SkeletonText lines={3} />}
        {query.isError && <Alert tone="danger" title={m.connect_share_job_load_failed()} />}
        {query.isSuccess && jobs.length === 0 && <EmptyState compact title={m.connect_share_job_empty()} />}
        <RadioGroup
          variant="card"
          aria-label={m.connect_share_job_title()}
          value={selectedId}
          onChange={setSelectedId}
          options={jobs.map((job) => ({ value: job.public_id, label: job.title }))}
        />
      </div>
    </Dialog>
  )
}
