import { useMutation } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { acceptEmployerDpa, uploadEmployerDataProcessingAgreement } from '@/entities/account/employer-profile'
import { settingText, useSiteSettings } from '@/entities/system/site-settings'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { EMPLOYER_DATA_PROTECTION_URL } from '@/shared/config/portals'
import { message } from '@/shared/lib/toast'
import { QueryState, SkeletonText } from '@/shared/ui/core'
import { useEmployerDocument } from '../model/use-employer-document'
import CandidateAgreementSection from './CandidateAgreementSection'
import EmployerVerificationLifecycleAlert from './EmployerVerificationLifecycleAlert'
import PlatformDpaSection from './PlatformDpaSection'

// Giờ Việt Nam dạng "hh:mm:ss dd/mm/yyyy" như văn bản pháp lý.
function formatAgreementTime(value) {
  if (!value || Number.isNaN(new Date(value).getTime())) return null
  const parts = Object.fromEntries(new Intl.DateTimeFormat(getIntlLocale(), {
    timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', second: '2-digit',
    day: '2-digit', month: '2-digit', year: 'numeric', hour12: false,
  }).formatToParts(new Date(value)).map((part) => [part.type, part.value]))
  return `${parts.hour}:${parts.minute}:${parts.second} ${parts.day}/${parts.month}/${parts.year}`
}

const isPlatformAccepted = (profile) => (profile.dpa_status ? profile.dpa_status === 'current' : Boolean(profile.onboarding?.dpa_accepted))
const currentAgreements = (documents) => documents.filter((item) => item.doc_type === 'data_processing_agreement' && item.is_current !== false)

/** Bảo vệ dữ liệu cá nhân: văn bản DLCN ứng viên (tải lên) và DPA với nền tảng (đồng ý). */
export default function EmployerDataProtectionForm() {
  const doc = useEmployerDocument({ stepKey: 'candidate_dpa_submitted', route: EMPLOYER_DATA_PROTECTION_URL })
  const { settings } = useSiteSettings()
  const candidateRef = useRef(null)
  const platformRef = useRef(null)
  const [files, setFiles] = useState([])
  const [committed, setCommitted] = useState(false)
  const [editing, setEditing] = useState(false)
  const [platformAgreed, setPlatformAgreed] = useState(false)
  const [uploadState, setUploadState] = useState(null)

  const resetAgreement = () => {
    setFiles([])
    setCommitted(false)
    setEditing(false)
  }
  const upload = useMutation({
    mutationFn: ({ file, replaces }) => uploadEmployerDataProcessingAgreement(file, {
      ...(replaces ? { replaceDocument: replaces } : {}),
      onUploadStateChange: setUploadState,
    }),
    onSuccess: async () => {
      message.success(m.employer_account_docs_modal_title(), { description: m.employer_account_dpa_upload_success({ siteName: doc.siteName }) })
      resetAgreement()
      setUploadState(null)
      const { profile } = await doc.refresh()
      if (!isPlatformAccepted(profile)) {
        platformRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
        message.info(m.employer_account_dpa_scroll_to_platform({ siteName: doc.siteName }))
        return
      }
      doc.continueFlow(profile, 'candidate_dpa_submitted')
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.employer_account_dpa_upload_failed())),
  })
  const accept = useMutation({
    mutationFn: (policy) => acceptEmployerDpa(policy),
    onSuccess: async () => {
      message.success(m.employer_account_dpa_accept_success({ siteName: doc.siteName }))
      setPlatformAgreed(false)
      const { profile, documents } = await doc.refresh()
      if (!profile.onboarding?.candidate_dpa_submitted && !currentAgreements(documents).length) {
        candidateRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
        message.info(m.employer_account_dpa_scroll_to_candidate())
        return
      }
      doc.continueFlow(profile, 'dpa_accepted')
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.employer_account_dpa_accept_failed())),
  })

  const profile = doc.profile
  const verification = profile.onboarding || {}
  const policy = profile.dpa_policy
  const policyAvailable = Boolean(policy?.available && policy.policy_version && /^[0-9a-f]{64}$/.test(policy.document_sha256 || ''))
  const agreement = currentAgreements(doc.documents)[0]
  const agreementSubmitted = Boolean(verification.candidate_dpa_submitted || agreement)
  const agreementStatus = agreement?.status
    || (verification.candidate_dpa_approved ? 'approved' : agreementSubmitted ? 'pending' : null)

  return (
    <QueryState query={doc.profileQuery} skeleton={<SkeletonText lines={12} />} isEmpty={() => false}>
      <div className="flex flex-col gap-4">
        <EmployerVerificationLifecycleAlert verificationCase={profile.verification_case || {}} />
        <CandidateAgreementSection
          sectionRef={candidateRef}
          document={agreement}
          status={agreementStatus}
          editing={editing}
          onEdit={() => setEditing(true)}
          onCancel={resetAgreement}
          files={files}
          onFilesChange={setFiles}
          accepted={committed}
          onAcceptedChange={setCommitted}
          onSave={() => upload.mutate({ file: files[0], replaces: agreement?.public_id })}
          submitting={upload.isPending}
          uploadState={uploadState}
          onOpenDocument={doc.openDocument}
          openingDocument={doc.openingDocument}
          siteName={doc.siteName}
          guideUrl={settingText(settings.employer_dpa_guide_url)}
        />
        <PlatformDpaSection
          sectionRef={platformRef}
          siteName={doc.siteName}
          currentDpaAccepted={isPlatformAccepted(profile)}
          // DPA chính thức do máy chủ cấp (khớp mã băm); chưa cấu hình thì không có liên kết.
          platformDpaUrl={policyAvailable ? policy.document_url : ''}
          dpaStatus={profile.dpa_status}
          graceExpiresAt={formatAgreementTime(profile.dpa_grace_expires_at)}
          agreementAcceptedAt={formatAgreementTime(profile.dpa_accepted_at)}
          dpaPolicyAvailable={policyAvailable}
          platformAgreementAccepted={platformAgreed}
          onAgreementChange={setPlatformAgreed}
          submitting={accept.isPending}
          onConfirm={() => accept.mutate(policy)}
        />
      </div>
    </QueryState>
  )
}
