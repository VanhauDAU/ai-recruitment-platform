// Luồng bấm "Lưu CV" của trình sửa: kiểm tra thông tin bắt buộc và tính hợp lệ, xin tên
// cho CV chưa đặt tên, nhắc mục còn trống, rồi lưu phiên bản.
import { validateCvDocument } from '@/entities/cv/cv'
import { toast } from '@/shared/lib/toast'
import { Input } from '@/shared/ui/core'

const REQUIRED_PERSONAL_FIELDS = [
  ['email', 'Email'],
  ['address', 'Địa chỉ'],
  ['phone', 'Số điện thoại'],
]

function hasCvValue(value) {
  if (typeof value === 'string') return Boolean(value.trim())
  if (!value || typeof value !== 'object') return Boolean(value)
  if (Array.isArray(value)) return value.some(hasCvValue)
  if (Array.isArray(value.content)) return value.content.some((block) => hasCvValue(block.text) || hasCvValue(block.runs))
  return Object.entries(value).some(([key, entry]) => key !== 'item_id' && hasCvValue(entry))
}

function incompleteCvSections(document) {
  const content = document?.content_json || {}
  const personal = content.personal_info || {}
  const sectionHasContent = (sectionKey, fields) => {
    const section = content.sections?.find((candidate) => candidate.section_key === sectionKey && candidate.enabled !== false)
    return Boolean(section?.items?.some((item) => fields.some((field) => hasCvValue(item[field]))))
  }
  return [
    !hasCvValue(personal.headline) && 'Vị trí ứng tuyển',
    !sectionHasContent('summary', ['value', 'description']) && 'Mục tiêu nghề nghiệp',
    !sectionHasContent('education', ['degree', 'institution', 'name', 'title', 'value', 'description']) && 'Học vấn',
    !sectionHasContent('experience', ['role', 'company', 'name', 'title', 'value', 'description']) && 'Kinh nghiệm việc làm',
  ].filter(Boolean)
}

// Tạo hàm xử lý nút "Lưu CV" cho lần render hiện tại (đọc editor mới nhất).
export function createSaveCvHandler({ editor, onSaved, requestConfirmation }) {
  const persistCv = async () => {
    const version = await editor.saveVersion()
    if (version) {
      if (onSaved) onSaved({ cv: editor.cv, document: editor.document, version })
      else toast.success('Lưu CV thành công')
    } else toast.error('Không thể lưu phiên bản CV. Vui lòng thử lại.')
    return version
  }
  const confirmIncompleteCv = (snapshot) => {
    const incompleteSections = incompleteCvSections(snapshot)
    if (!incompleteSections.length) {
      persistCv()
      return
    }
    requestConfirmation({
      title: 'Lưu CV chưa hoàn thiện',
      description: <p>Một số mục trong CV của bạn chưa có nội dung: <strong>{incompleteSections.join(', ')}</strong>. Các mục trống sẽ tự động được ẩn khi xem hoặc tải CV.</p>,
      cancelText: 'Hoàn thiện tiếp',
      confirmText: 'Lưu CV, tôi sẽ hoàn thiện sau',
      onConfirm: async () => {
        const version = await persistCv()
        if (!version) throw new Error('cv_save_failed')
        return version
      },
    })
  }
  const hasUntitledCv = () => {
    const title = editor.cv?.title?.trim().toLocaleLowerCase('vi')
    return !title || title === 'cv chưa đặt tên'
  }
  const requestCvTitle = (snapshot) => {
    let title = ''
    const incompleteSections = incompleteCvSections(snapshot)
    requestConfirmation({
      title: 'Đặt tên cho CV',
      description: <div><p className="mb-3 text-slate-600">Tên CV giúp bạn dễ nhận biết khi quản lý và ứng tuyển.</p><Input autoFocus aria-label="Tên CV mới" placeholder="Ví dụ: CV Marketing - Nguyễn An" maxLength={120} onChange={(event) => { title = event.target.value }} />{incompleteSections.length > 0 && <p className="mt-4 text-amber-700">Một số mục chưa có nội dung: <strong>{incompleteSections.join(', ')}</strong>. Các mục trống sẽ tự động được ẩn khi xem hoặc tải CV.</p>}</div>,
      cancelText: 'Quay lại',
      confirmText: 'Lưu và tiếp tục',
      onConfirm: async () => {
        const normalizedTitle = title.trim()
        if (!normalizedTitle) {
          toast.warning('Vui lòng nhập tên CV.')
          throw new Error('cv_title_required')
        }
        try {
          await editor.rename(normalizedTitle)
          await persistCv()
        } catch (renameError) {
          if (renameError?.message === 'cv_title_required') throw renameError
          toast.error('Không thể cập nhật tên CV. Vui lòng thử lại.')
          throw renameError
        }
      },
    })
  }

  return function saveCv() {
    const snapshot = editor.flushPendingEdits() || editor.document
    const personal = snapshot.content_json.personal_info || {}
    const missingRequired = REQUIRED_PERSONAL_FIELDS.filter(([field]) => !hasCvValue(personal[field])).map(([, label]) => label)
    if (missingRequired.length) {
      requestConfirmation({
        title: 'Chưa thể lưu CV',
        description: <>Vui lòng nhập đầy đủ <strong>{missingRequired.join(', ')}</strong> trước khi lưu.</>,
        confirmText: 'Đã hiểu',
        cancelText: null,
      })
      return
    }
    const validationErrors = validateCvDocument(snapshot)
    if (validationErrors.length) {
      requestConfirmation({
        title: 'Thông tin CV chưa hợp lệ',
        description: <ul className="list-disc pl-5">{validationErrors.map((validationError) => <li key={validationError}>{validationError}</li>)}</ul>,
        confirmText: 'Kiểm tra lại',
        cancelText: null,
      })
      return
    }
    if (hasUntitledCv()) {
      requestCvTitle(snapshot)
      return
    }
    confirmIncompleteCv(snapshot)
  }
}
