import { useQuery, useQueryClient } from '@tanstack/react-query'
import { DownloadIcon, ExternalLinkIcon, FileLockIcon, RefreshCwIcon } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import {
  adminEmployerVerificationKeys,
  downloadAdminEmployerDocument,
  getAdminEmployerDocumentContent,
} from '@/entities/company/admin-employer-verification'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { message } from '@/shared/lib/toast'
import { Alert, Button, EmptyState, IconButton, LinkButton, LoadingState, SkeletonBlock } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { documentPreviewKind, resolveDocumentMimeType } from '../model/document-preview'
import DocumentImageViewer from './DocumentImageViewer'

const TEXT_LIMIT = 1_000_000
const skeleton = <LoadingState delay={600} fallback={<SkeletonBlock rows={8} />} />

/** Bản xem trước giấy tờ hiện hành: ảnh (phóng/xoay), PDF, văn bản; định dạng khác chỉ tải xuống. */
export default function DocumentPreviewPanel({ verificationCase, document }) {
  const caseId = verificationCase.public_id
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: adminEmployerVerificationKeys.document(caseId, document?.public_id),
    queryFn: ({ signal }) => getAdminEmployerDocumentContent(caseId, document.public_id, { signal }),
    enabled: Boolean(document),
    staleTime: 60_000,
    gcTime: 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  const blob = query.data?.blob
  const [objectUrl, setObjectUrl] = useState('')
  const [brokenImageUrl, setBrokenImageUrl] = useState('')
  const [downloading, setDownloading] = useState(false)
  const contentType = resolveDocumentMimeType({
    responseMimeType: query.data?.contentType,
    storedMimeType: document?.mime_type,
    fileName: document?.file_name,
  })
  const kind = documentPreviewKind(contentType)
  const imageError = Boolean(objectUrl) && brokenImageUrl === objectUrl
  const text = useQuery({
    queryKey: [...adminEmployerVerificationKeys.document(caseId, document?.public_id), 'text', query.dataUpdatedAt],
    queryFn: async () => (await blob.text()).slice(0, TEXT_LIMIT),
    enabled: kind === 'text' && Boolean(blob),
    staleTime: Infinity,
    gcTime: 60_000,
  })
  const refreshCase = useCallback(() => queryClient.invalidateQueries({
    queryKey: adminEmployerVerificationKeys.detail(caseId),
    exact: true,
  }), [queryClient, caseId])

  useEffect(() => {
    if (!blob) return undefined
    const url = URL.createObjectURL(blob)
    setObjectUrl(url)
    return () => {
      URL.revokeObjectURL(url)
      setObjectUrl('')
    }
  }, [blob])

  // Mỗi lần mở giấy tờ backend ghi một sự kiện kiểm toán; tải lại hồ sơ để lịch sử có ngay.
  useEffect(() => {
    if (blob) refreshCase()
  }, [blob, refreshCase])

  const download = async () => {
    setDownloading(true)
    try {
      const result = await downloadAdminEmployerDocument(caseId, document.public_id)
      const url = URL.createObjectURL(result.blob)
      const link = window.document.createElement('a')
      link.href = url
      link.download = document.file_name
      link.click()
      URL.revokeObjectURL(url)
      await refreshCase()
    } catch (error) {
      message.error(getApiErrorMessage(error))
    } finally {
      setDownloading(false)
    }
  }

  const actions = document && (
    <>
      <IconButton
        size="sm"
        label="Tải lại"
        onClick={() => queryClient.invalidateQueries({
          queryKey: adminEmployerVerificationKeys.document(caseId, document.public_id),
        })}
      >
        <RefreshCwIcon aria-hidden />
      </IconButton>
      {objectUrl && kind !== 'download' && (
        <LinkButton size="sm" href={objectUrl} icon={<ExternalLinkIcon aria-hidden />}>Mở bản gốc</LinkButton>
      )}
      {objectUrl && (
        <Button size="sm" icon={<DownloadIcon aria-hidden />} loading={downloading} onClick={download}>Tải xuống</Button>
      )}
    </>
  )

  let body
  if (!document) body = <EmptyState compact title="Chọn giấy tờ để xem" />
  else if (query.isError) body = <Alert tone="danger" title={`Không thể mở giấy tờ · ${getApiErrorMessage(query.error)}`} />
  else if (!objectUrl) body = skeleton
  else if (kind === 'image' && !imageError) {
    body = (
      <DocumentImageViewer
        key={objectUrl}
        src={objectUrl}
        alt={`Bản xem trước ${document.doc_type_label}: ${document.file_name}`}
        onError={() => setBrokenImageUrl(objectUrl)}
      />
    )
  } else if (kind === 'pdf') {
    body = <iframe className="h-[min(720px,68vh)] min-h-[360px] w-full rounded-lg border border-line" src={objectUrl} title={`Xem trước ${document.file_name}`} />
  } else if (kind === 'text' && text.isPending) body = skeleton
  else if (kind === 'text' && !text.isError) {
    body = (
      <pre tabIndex={0} className="m-0 max-h-[540px] min-h-[360px] overflow-auto rounded-lg border border-line bg-subtle p-4 font-mono text-[13px] leading-relaxed break-words whitespace-pre-wrap text-fg">
        {text.data || 'Tệp không có nội dung văn bản.'}
      </pre>
    )
  } else {
    body = (
      <EmptyState
        compact
        icon={<FileLockIcon />}
        title={imageError
          ? `Trình duyệt không giải mã được ảnh ${contentType}.`
          : 'Định dạng này cần mở bằng ứng dụng chuyên dụng.'}
      />
    )
  }

  return (
    <Panel title={document ? `Đối chiếu: ${document.doc_type_label}` : 'Bản xem trước'} actions={actions}>
      {body}
    </Panel>
  )
}
