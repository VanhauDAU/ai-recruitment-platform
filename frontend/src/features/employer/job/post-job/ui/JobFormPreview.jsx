import { Maximize2Icon } from 'lucide-react'
import { memo, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { Button, Dialog, Segmented } from '@/shared/ui/core'
import { buildPreviewData } from '../model/job-preview-data'
import JobDetailPreview from './preview/JobDetailPreview'
import JobListPreview from './preview/JobListPreview'

function JobFormPreview({ values, ...names }) {
  const [page, setPage] = useState('job-list')
  const [fullOpen, setFullOpen] = useState(false)
  const data = buildPreviewData(values, names)
  const Preview = page === 'job-list' ? JobListPreview : JobDetailPreview

  return (
    <section aria-label={m.employer_job_preview_aria()} className="flex max-h-full min-h-0 flex-col overflow-hidden rounded-xl border border-line bg-surface">
      <div className="flex shrink-0 flex-col gap-2 border-b border-line p-3">
        <h2 className="m-0 text-sm font-semibold">{m.employer_job_preview_heading()}</h2>
        <Segmented
          size="sm"
          block
          aria-label={m.employer_job_preview_placement_aria()}
          value={page}
          onChange={setPage}
          options={[
            { value: 'job-list', label: m.employer_job_preview_job_list_page() },
            { value: 'job-detail', label: m.employer_job_preview_job_details() },
          ]}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto bg-subtle p-3">
        <Preview data={data} />
      </div>
      <div className="shrink-0 border-t border-line p-3">
        <Button block size="sm" icon={<Maximize2Icon aria-hidden />} onClick={() => setFullOpen(true)}>{m.employer_job_preview_open_full()}</Button>
      </div>
      <Dialog
        open={fullOpen}
        onClose={() => setFullOpen(false)}
        size="xl"
        bodyClassName="p-0"
        title={page === 'job-list' ? m.employer_job_preview_modal_list() : m.employer_job_preview_modal_detail()}
      >
        <Preview data={data} full />
      </Dialog>
    </section>
  )
}

export default memo(JobFormPreview)
