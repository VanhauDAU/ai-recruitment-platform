import { InboxIcon, PaperclipIcon, Trash2Icon } from 'lucide-react'
import { Link } from 'react-router'
import { useSiteSettings } from '@/entities/system/site-settings'
import { getUploadStatePresentation } from '@/shared/api/upload-session'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { Combobox, FileDrop, IconButton } from '@/shared/ui/core'

function SourceOption({ value, current, onSelect, title, note, disabled, children }) {
  const active = current === value
  return (
    <div
      className={[
        'rounded-xl border bg-white transition-all duration-200',
        active ? 'border-[var(--brand-primary)] shadow-sm' : 'border-slate-200 hover:border-[var(--brand-primary)]',
        disabled ? 'opacity-55' : 'cursor-pointer',
      ].join(' ')}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={() => onSelect(value)}
        className="flex w-full items-start gap-3 px-4 py-3 text-left disabled:cursor-not-allowed cursor-pointer"
      >
        <span
          aria-hidden
          className={[
            'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-200',
            active ? 'border-[var(--brand-primary)]' : 'border-slate-300',
          ].join(' ')}
        >
          {active && <span className="h-2 w-2 rounded-full bg-[var(--brand-primary)]" />}
        </span>
        <span className="min-w-0">
          <span className={`block text-sm font-semibold transition-colors duration-200 ${active ? 'text-[var(--brand-primary)]' : 'text-slate-800'}`}>{title}</span>
          {note && <span className="mt-0.5 block text-xs leading-5 text-slate-500">{note}</span>}
        </span>
      </button>
      {active && children && <div className="px-4 pb-4">{children}</div>}
    </div>
  )
}

// Chỉ hiển thị: trạng thái và hành động đến từ `useCvSource` (cha giữ lựa chọn).
// `showActions=false` khi cha tự đặt nút Tạo CV (thanh dưới cùng trên mobile).
export default function CvSourcePanel({ cv, onBack, showActions = true }) {
  const { siteName } = useSiteSettings()
  const {
    languages,
    source,
    myCvs,
    selectedCvId,
    setSelectedCvId,
    sampleLocale,
    positions,
    position,
    loadingPositions,
    preview,
    experienceBands,
    experienceBand,
    select,
    submitting,
    uploadFile,
    setUploadFile,
    clearUpload,
    importCvId,
    importError,
    uploadState,
    setImportError,
    canSubmit,
    retryUpload,
    submit,
  } = cv
  const setSource = (next) => select({ source: next })
  const uploadStateMeta = getUploadStatePresentation(uploadState)

  return (
    <>
      <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
        <SourceOption value="sample" current={source} onSelect={setSource} title={`Nội dung CV mẫu ${siteName} gợi ý`}>
          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-700">Chọn ngôn ngữ</p>
            <div className="flex flex-wrap gap-1.5">
              {languages.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => select({ sampleLocale: item.code })}
                  className={[
                    'rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer',
                    sampleLocale === item.code
                      ? 'bg-[var(--brand-primary)] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                  ].join(' ')}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <p className="mb-1.5 mt-3 text-xs font-semibold text-slate-700">Chọn vị trí</p>
            <Combobox
              className="w-full"
              placeholder="Nhập để tìm kiếm vị trí"
              loading={loadingPositions || preview.updating}
              value={position?.slug}
              onChange={(slug) => select({ positionSlug: slug })}
              emptyText={loadingPositions ? 'Đang tải vị trí…' : 'Không tìm thấy vị trí chuyên môn'}
              options={positions.map((item) => ({
                value: item.slug,
                label: item.display_name || item.name_vi,
              }))}
            />
            <p className="mb-1.5 mt-3 text-xs font-semibold text-slate-700">Số năm kinh nghiệm</p>
            <div role="radiogroup" aria-label="Số năm kinh nghiệm" className="flex flex-wrap gap-1.5">
              {experienceBands.map((band) => (
                <button
                  key={band.value}
                  type="button"
                  role="radio"
                  aria-checked={experienceBand === band.value}
                  title={band.who}
                  onClick={() => select({ experienceBand: band.value })}
                  className={[
                    'rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer',
                    experienceBand === band.value
                      ? 'bg-[var(--brand-primary)] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                  ].join(' ')}
                >
                  {band.label}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[11px] leading-4 text-slate-500">Nội dung gợi ý được viết theo mức kinh nghiệm bạn chọn.</p>
            {preview.empty && <p className="mt-1.5 text-xs leading-5 text-amber-600">Chưa có nội dung CV mẫu cho ngôn ngữ này.</p>}
            {preview.error && <p className="mt-1.5 text-xs leading-5 text-amber-600">Không thể tải bản xem trước. Vui lòng chọn lại nội dung.</p>}
          </div>
        </SourceOption>

        {myCvs.length > 0 && (
          <SourceOption value="previous" current={source} onSelect={setSource} title="Nội dung CV đã tạo trước đó">
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {myCvs.map((cv) => (
                <button
                  key={cv.public_id}
                  type="button"
                  onClick={() => setSelectedCvId(cv.public_id)}
                  className={[
                    'flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left cursor-pointer transition-all duration-200',
                    selectedCvId === cv.public_id
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]'
                      : 'border-slate-200 hover:border-[var(--brand-primary)] bg-white',
                  ].join(' ')}
                >
                  <span
                    aria-hidden
                    className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border-2 ${selectedCvId === cv.public_id ? 'border-[var(--brand-primary)]' : 'border-slate-300'}`}
                  >
                    {selectedCvId === cv.public_id && <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand-primary)]" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-800">{cv.title}</span>
                    <span className="block text-xs text-slate-500">{cv.updated_at ? new Date(cv.updated_at).toLocaleDateString(getIntlLocale()) : ''}</span>
                  </span>
                  <Link to={`/cv/${cv.public_id}/xem`} target="_blank" className="shrink-0 text-xs font-medium text-[var(--brand-primary)] hover:text-[var(--brand-primary-hover)] cursor-pointer" onClick={(event) => event.stopPropagation()}>
                    (Xem CV)
                  </Link>
                </button>
              ))}
            </div>
          </SourceOption>
        )}

        <SourceOption
          value="upload"
          current={source}
          onSelect={setSource}
          title={(
            <>Nội dung CV từ máy tính của bạn</>
          )}
        >
          <div>
            <FileDrop
              accept=".pdf,.docx"
              onFiles={([file]) => { setUploadFile(file); setImportError('') }}
              aria-label={m.candidate_cv_source_file_label()}
            >
              <p className="mb-4 text-5xl text-[var(--brand-primary)]"><InboxIcon className="mx-auto" /></p>
              <p className="px-2 text-sm">Chọn hoặc kéo thả tệp CV vào đây</p>
              <p className="px-2 text-xs text-slate-500">Hỗ trợ .pdf hoặc .docx, tối đa 5MB và 20 trang</p>
            </FileDrop>
            {uploadFile && (
              <div className="mt-2 flex items-center gap-2 rounded px-1 py-0.5 text-sm text-slate-700 hover:bg-slate-50">
                <PaperclipIcon aria-hidden className="shrink-0 text-slate-400" />
                <span className="min-w-0 flex-1 truncate">{uploadFile.name}</span>
                <IconButton label={m.candidate_cv_source_remove_file()} size="xs" onClick={clearUpload}><Trash2Icon aria-hidden /></IconButton>
              </div>
            )}
            {submitting && <p className="mt-2 text-xs leading-5 text-slate-500">Đang trích xuất và chuẩn hóa nội dung CV…</p>}
            {uploadStateMeta && <p role="status" className={`mt-2 text-xs leading-5 ${uploadStateMeta.tone}`}>{uploadStateMeta.text}</p>}
            {importError && <p className="mt-2 text-xs leading-5 text-amber-600">{importError}</p>}
            {importCvId && importError && (
              <div className="mt-2 flex gap-3">
                <button type="button" className="text-xs font-semibold text-[var(--brand-primary)]" onClick={retryUpload}>Thử phân tích lại</button>
                <button type="button" className="text-xs font-semibold text-slate-600" onClick={() => setSource('blank')}>Tạo CV trống</button>
              </div>
            )}
          </div>
        </SourceOption>

        <SourceOption
          value="blank"
          current={source}
          onSelect={setSource}
          title="Tạo CV từ đầu"
          note="Bắt đầu từ một khung CV trắng không có nội dung gợi ý"
        />
      </div>

      {showActions && <div className="mt-4 border-t border-slate-200 pt-4">
        <button
          type="button"
          disabled={!canSubmit || submitting}
          onClick={submit}
          className="w-full rounded-lg bg-[var(--brand-primary)] py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 cursor-pointer"
        >
          {submitting ? 'Đang xử lý…' : (source === 'upload' ? 'Phân tích và tạo CV' : 'Tạo CV')}
        </button>

        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="w-full rounded-lg border border-[var(--brand-primary)] bg-white py-2 text-sm font-semibold text-[var(--brand-primary)] transition hover:bg-slate-50 cursor-pointer mt-3 flex items-center justify-center gap-1.5"
          >
            ← Quay lại danh sách mẫu CV
          </button>
        )}
      </div>}
    </>
  )
}
