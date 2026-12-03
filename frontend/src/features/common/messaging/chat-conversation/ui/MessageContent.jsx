import { FileImageIcon, FileTextIcon, PaperclipIcon } from 'lucide-react'
import { Fragment } from 'react'
import { Link } from 'react-router'
import { jobDetailPath } from '@/entities/job/job'
import { InterviewStub } from '@/entities/messaging/interview'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { linkifyParts } from '@/shared/lib/linkify'
import { Button } from '@/shared/ui/core'
import { downloadMessageFile, useMessageImageUrl } from '../model/use-message-file'

function formatSize(bytes) {
  if (!bytes) return ''
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function ExternalLink({ href, children }) {
  return <a href={href} target="_blank" rel="noopener nofollow" className="pc-link">{children}</a>
}

// Các đoạn của một chuỗi bất biến: chỉ số là key ổn định.
function MessageText({ text }) {
  return linkifyParts(text).map((part, index) => (
    part.type === 'link'
      ? <ExternalLink key={index} href={part.href}>{part.value}</ExternalLink>
      : <Fragment key={index}>{part.value}</Fragment>
  ))
}

function JobCard({ portal, job }) {
  const to = portal === 'employer' ? employerAppPath(`/tin-tuyen-dung/${job.public_id}`) : jobDetailPath(job)
  return (
    <Link to={to} className="pc-card pc-card--link">
      <span className="pc-card__title">{job.title}</span>
      {job.company_name && <span className="pc-card__text">{job.company_name}</span>}
      {job.salary_text && <span className="pc-card__text">{job.salary_text}</span>}
      {job.location_text && <span className="pc-card__text">{job.location_text}</span>}
      {job.stopped && <span className="pc-card__meta">{m.connect_card_job_stopped()}</span>}
    </Link>
  )
}

function DocumentCard({ icon, title, meta, action }) {
  return (
    <div className="pc-card pc-card--doc">
      <span className="pc-card__glyph" aria-hidden>{icon}</span>
      <span className="pc-card__main">
        <span className="pc-card__title">{title}</span>
        {meta && <span className="pc-card__meta">{meta}</span>}
        {action}
      </span>
    </div>
  )
}

function CvCard({ portal, conversationId, message, renderCvActions }) {
  const { cv } = message
  const delivered = Boolean(message.public_id)
  const action = delivered && cv.has_file
    ? <Button variant="link" className="pc-card__action" onClick={() => downloadMessageFile(portal, conversationId, message, `${cv.title}.pdf`)}>{m.connect_card_cv_open()}</Button>
    : delivered ? renderCvActions?.(message) : null
  return (
    <DocumentCard
      icon={<FileTextIcon />}
      title={cv.title}
      meta={cv.cv_type === 'builder' ? m.connect_card_cv_builder() : m.connect_card_cv_uploaded()}
      action={action}
    />
  )
}

function FileCard({ portal, conversationId, message }) {
  const { file } = message
  return (
    <DocumentCard
      icon={<PaperclipIcon />}
      title={file.name}
      meta={formatSize(file.size)}
      action={message.public_id && (
        <Button
          variant="link"
          className="pc-card__action"
          aria-label={m.connect_card_file_download({ name: file.name })}
          onClick={() => downloadMessageFile(portal, conversationId, message, file.name)}
        >
          {m.connect_card_download()}
        </Button>
      )}
    />
  )
}

function ImageMessage({ portal, conversationId, message, onLoad }) {
  const { url, failed } = useMessageImageUrl(portal, conversationId, message)
  if (failed) return <DocumentCard icon={<FileImageIcon />} title={m.connect_card_image_failed()} />
  if (!url) return <span className="pc-image pc-image--loading" aria-hidden />
  return (
    <a href={url} target="_blank" rel="noopener" className="pc-image">
      <img src={url} alt={message.file?.name || m.connect_preview_image()} onLoad={onLoad} />
    </a>
  )
}

/** Interview as a calendar stub; the portal adds its action row. */
function InterviewCard({ portal, message, renderInterviewActions }) {
  const { interview } = message
  return (
    <InterviewStub
      compact
      interview={interview}
      title={interview.round_name}
      viewer={portal === 'candidate' ? 'candidate' : 'recruiter'}
      actions={renderInterviewActions?.(message)}
    />
  )
}

export const CARD_KINDS = new Set(['job', 'cv', 'file', 'image', 'interview'])

/** Body of one message by `kind`; text is plain (links become anchors, never HTML). */
export default function MessageContent({ portal, conversationId, message, renderCvActions, renderInterviewActions, onMediaLoad }) {
  if (message.recalled) return message.mine ? m.connect_message_recalled_mine() : m.connect_message_recalled()
  if (message.erased) return m.connect_message_erased()
  if (message.kind === 'job' && message.job) return <JobCard portal={portal} job={message.job} />
  if (message.kind === 'cv' && message.cv) {
    return <CvCard portal={portal} conversationId={conversationId} message={message} renderCvActions={renderCvActions} />
  }
  if (message.kind === 'file' && message.file) return <FileCard portal={portal} conversationId={conversationId} message={message} />
  if (message.kind === 'image') {
    return <ImageMessage portal={portal} conversationId={conversationId} message={message} onLoad={onMediaLoad} />
  }
  if (message.kind === 'interview' && message.interview) {
    return <InterviewCard portal={portal} message={message} renderInterviewActions={renderInterviewActions} />
  }
  return <MessageText text={message.body || ''} />
}
