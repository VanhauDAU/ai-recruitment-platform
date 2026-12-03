// Modal ứng tuyển: compose UI từ model hook + các section component.
// Nghiệp vụ (load CV, upload, validate, submit) nằm ở ../model/use-apply-form.
import { ChevronDownIcon, CircleAlertIcon, FolderIcon, ShieldCheckIcon } from 'lucide-react'
import { CvChoice } from '@/entities/cv/cv'
import { DEFAULT_SITE_SETTINGS, settingText, useSiteSettings } from '@/entities/system/site-settings'
import { INITIAL_VISIBLE_CVS, UPLOAD_CHOICE_ID, useApplyForm } from '../model/use-apply-form'
import ContactFields from './ContactFields'
import CoverLetterField from './CoverLetterField'
import UploadChoice from './UploadChoice'
import './apply-form.css'
import { Alert, Button, Checkbox, Combobox, Dialog } from '@/shared/ui/core'
import BrandLoader from '@/shared/ui/BrandLoader'

/** Trang đổi `key` mỗi lần mở để form bắt đầu lại từ đầu (xem use-apply-form). */
export default function ApplyForJobModal({
  open,
  onClose,
  onSubmitted,
  jobPublicId,
  jobTitle,
  workplaceGroups = [],
  candidateName = '',
  candidateEmail = '',
  candidatePhone = '',
  isReapplication = false,
  retriesRemaining = null,
}) {
  const { settings } = useSiteSettings()
  const supportEmail = settingText(settings.support_email, DEFAULT_SITE_SETTINGS.support_email)
  const siteName = settingText(settings.site_name, 'ProCV')
  const form = useApplyForm({
    open,
    onClose,
    onSubmitted,
    jobPublicId,
    workplaceGroups,
    candidateName,
    candidateEmail,
    candidatePhone,
  })
  // Một form liên hệ duy nhất, hiện ngay trong lựa chọn CV dạng tệp đang được chọn.
  const contactFields = (
    <ContactFields
      valuesRef={form.contactRef}
      onCompleteChange={form.setContactComplete}
    />
  )

  return (
    <Dialog
      title={(
        <span className="af-head">
          <span className="af-head__title">Ứng tuyển</span>
          {jobTitle && <span className="af-head__job">{jobTitle}</span>}
        </span>
      )}
      open={open}
      onClose={onClose}
      centered
      className="af-modal [--ds-dialog-width:620px]"
    >
      <div className="af-scroll">
        {isReapplication && (
          <p role="alert" className="af-reapply">
            <CircleAlertIcon fill="currentColor" stroke="#fff" className="af-reapply__icon" />
            <span>{retriesRemaining != null && <>Bạn còn <strong>{retriesRemaining} lượt</strong> ứng tuyển lại cho công việc này. </>}Hãy cân nhắc kỹ trước khi nộp lại.</span>
          </p>
        )}
        {form.error && (
          <Alert tone="error" title={form.error} onClose={() => form.setError('')} className="af-alert" />
        )}

        <section aria-labelledby="application-cv-heading">
          <h3 id="application-cv-heading" className="af-heading">
            <FolderIcon fill="currentColor" className="af-heading__icon" /> Chọn CV để ứng tuyển
          </h3>

          <div className="af-list" role="radiogroup" aria-label="CV ứng tuyển">
            {form.loadingCvs ? (
              <div className="af-loading"><BrandLoader size={40} /></div>
            ) : (
              form.visibleCvs.map((cv) => (
                <CvChoice
                  key={cv.public_id}
                  cv={cv}
                  selected={cv.public_id === form.selectedCvId}
                  onSelect={form.setSelectedCvId}
                  name="application-cv"
                  blockUnready
                  badge={cv.public_id === form.lastAppliedCvId ? 'CV ứng tuyển gần nhất' : null}
                >
                  {cv.cv_type === 'uploaded' && contactFields}
                </CvChoice>
              ))
            )}

            <input ref={form.fileInputRef} type="file" accept=".pdf,.docx" hidden onChange={form.handleUploadInput} />
            <UploadChoice
              selected={form.isUploadChoice}
              uploading={form.uploading}
              uploadState={form.uploadState}
              file={form.uploadFile}
              onSelect={() => form.setSelectedCvId(UPLOAD_CHOICE_ID)}
              onChooseFile={() => form.fileInputRef.current?.click()}
              onDeleteFile={() => {
                form.setUploadFile(null)
                form.setUploadedCv(null)
              }}
              onDrop={form.handleDrop}
            >
              {contactFields}
            </UploadChoice>
          </div>

          {form.cvs.length > INITIAL_VISIBLE_CVS && (
            <button type="button" onClick={() => form.setShowAllCvs((current) => !current)} className="af-more">
              {form.showAllCvs ? 'Thu gọn' : `Xem thêm ${form.cvs.length - INITIAL_VISIBLE_CVS} CV`}
              <ChevronDownIcon className={form.showAllCvs ? 'af-more__icon--open' : ''} />
            </button>
          )}
        </section>

        {form.needsLocation && (
          <section className="af-section" aria-labelledby="preferred-location-heading">
            <h3 id="preferred-location-heading" className="af-label">
              Địa điểm làm việc mong muốn <span className="af-required">*</span>
            </h3>
            <Combobox
              multiple
              aria-label="Địa điểm làm việc mong muốn"
              className="af-control"
              value={form.preferredLocationIds}
              onChange={form.setPreferredLocationIds}
              options={form.locationOptions}
              placeholder="Chọn địa điểm bạn muốn làm việc"
            />
          </section>
        )}

        <CoverLetterField valueRef={form.coverLetterRef} lastCoverLetter={form.lastCoverLetter} />

        <details className="af-notice">
          <summary className="af-notice__title">
            <ShieldCheckIcon className="af-notice__icon" /> Lưu ý an toàn khi tìm việc <ChevronDownIcon className="af-notice__toggle" />
          </summary>
          <p>
            1. {siteName} khuyên tất cả các bạn hãy luôn cẩn trọng trong quá trình tìm việc và chủ động nghiên cứu thông tin công ty, vị trí việc làm trước khi ứng tuyển.
          </p>
          <p>
            2. Ứng viên cần có trách nhiệm với hành vi ứng tuyển của mình. Nếu gặp tin tuyển dụng hoặc liên hệ đáng ngờ của Nhà tuyển dụng, hãy báo cáo ngay cho {siteName} qua email{' '}
            <a href={`mailto:${supportEmail}`}>{supportEmail}</a> để được hỗ trợ kịp thời.
          </p>
        </details>
      </div>

      <div className="af-footer">
        <div className="af-consents">
          <Checkbox checked={form.allowAiAnalysis} onChange={form.setAllowAiAnalysis}>
            Cho phép {siteName} sử dụng <span className="af-underline">công nghệ AI</span> để phân tích độ phù hợp CV của bạn với tin này và hiển thị kết quả cho nhà tuyển dụng
          </Checkbox>
          <Checkbox
            checked={form.dataProcessingConsent}
            onChange={form.setDataProcessingConsent}
          >
            Tôi đã đọc và đồng ý với <span className="af-underline">&quot;Thỏa thuận sử dụng dữ liệu cá nhân&quot;</span> của Nhà tuyển dụng
            <span className="af-required"> *</span>
          </Checkbox>
        </div>
        <Button
          block
          variant="primary"
          size="lg"
          loading={form.submitting}
          disabled={!form.selectionReady}
          onClick={form.submit}
        >
          Nộp hồ sơ ứng tuyển
        </Button>
      </div>
    </Dialog>
  )
}
