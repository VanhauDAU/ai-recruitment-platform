import { CopyIcon, DownloadIcon, EllipsisIcon, PencilIcon, Share2Icon, StarIcon, Trash2Icon } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { CvDocumentPreview, getCvOwnerView } from '@/entities/cv/cv'
import { CvRecruiterSearchSwitch } from '@/features/main/cv/update-recruiter-visibility'
import { RecruiterProfileButton } from '@/features/main/cv/view-recruiter-profile'
import { usePreviewFitZoom } from '@/shared/hooks/use-preview-fit-zoom'
import BrandLoader from '@/shared/ui/BrandLoader'
import ConfirmActionModal from '@/shared/ui/confirm-action/ConfirmActionModal'
import { Button, Dialog, Input, Menu } from '@/shared/ui/core'
import { useCvCardActions } from '../model/use-cv-card-actions'
import UploadedCvThumbnail from './UploadedCvThumbnail'
import { getIntlLocale, m } from '@/shared/config/i18n'

export default function UserCvCard({ cv, onRefresh }) {
  const actions = useCvCardActions(cv, onRefresh)
  const { setIsMainCv } = actions
  const isUploaded = cv.cv_type === 'uploaded'

  // Quản lý trạng thái hover và mở menu của thẻ CV
  const [hovered, setHovered] = useState(false)
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  const { data: detail = null, isLoading: loading } = useQuery({
    queryKey: ['cv', 'owner-view', cv.public_id],
    queryFn: () => getCvOwnerView(cv.public_id),
    // CV tải lên hiển thị biểu tượng tệp, không cần dựng bản version.
    enabled: !isUploaded,
  })

  useEffect(() => {
    if (detail) setIsMainCv(detail.cv?.is_default || false)
  }, [detail, setIsMainCv])

  const { containerRef: previewWrapRef, zoom: previewZoom } = usePreviewFitZoom(!loading && Boolean(detail))

  const version = detail?.version
  const documentData = useMemo(() => {
    if (!version) return null
    return {
      schema_version: version.schema_version,
      content_json: version.content_json,
      layout_json: version.layout_json,
      style_json: version.style_json,
    }
  }, [version])

  const handleDownload = () => {
    window.open(`/cv/${cv.public_id}/xem`, '_blank', 'noopener,noreferrer')
  }

  const dropdownMenuItems = [
    {
      key: 'copy-link',
      label: 'Sao chép liên kết',
      icon: <CopyIcon />,
      onSelect: actions.copyLink,
    },
    {
      key: 'share-fb',
      label: 'Chia sẻ trên Facebook',
      icon: <Share2Icon />,
      onSelect: actions.shareFacebook,
    },
    {
      type: 'separator',
    },
    ...(cv.cv_type === 'builder' ? [{
      key: 'duplicate',
      label: 'Tạo bản sao',
      icon: <CopyIcon />,
      onSelect: actions.duplicate,
    }] : []),
    {
      key: 'rename',
      label: 'Đổi tên',
      icon: <PencilIcon />,
      onSelect: actions.rename.show,
    },
    {
      key: 'delete',
      label: 'Xoá',
      icon: <Trash2Icon />,
      danger: true,
      onSelect: actions.deleteConfirmation.show,
    },
  ]

  // Mở CV ở tab mới khi click vào card
  const handleCardClick = () => {
    if (isUploaded || (!loading && documentData)) {
      window.open(`/cv/${cv.public_id}/xem`, '_blank')
    }
  }

  const formattedDate = cv.updated_at
    ? new Date(cv.updated_at).toLocaleDateString(getIntlLocale(), {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).replace(/\//g, '-')
    : '15-07-2026'

  // Ngôi sao hiển thị khi là CV chính HOẶC khi đang hover thẻ HOẶC khi đang mở menu
  const showStar = actions.isMainCv || hovered || isMenuOpen

  return (
    <div className="flex flex-col space-y-3">
      {/* Viewport xem trước CV */}
      <div
        ref={previewWrapRef}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => {
          setHovered(false)
          setIsMenuOpen(false)
        }}
        onClick={handleCardClick}
        className={`group relative w-full overflow-hidden flex justify-center cursor-pointer ${isUploaded ? 'aspect-[4/3]' : 'aspect-[3/4]'}`}
      >
        {/* Ngôi sao CV chính ở góc trên bên phải - Ẩn mặc định, hiện khi hover hoặc khi là CV chính */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            actions.toggleMain()
          }}
          className={[
            'absolute top-3.5 right-3.5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-sm border border-slate-100 transition-all duration-200 cursor-pointer',
            showStar ? 'opacity-100 scale-100' : 'opacity-0 scale-75 pointer-events-none',
          ].join(' ')}
          style={{ backgroundColor: '#ffffff' }}
          title={actions.isMainCv ? 'CV chính' : 'Đặt làm CV chính'}
        >
          {actions.isMainCv ? (
            <StarIcon className="text-lg text-yellow-500" />
          ) : (
            <StarIcon className="text-lg text-slate-400 hover:text-yellow-500 transition-colors" />
          )}
        </button>

        {isUploaded ? (
          <UploadedCvThumbnail fileType={cv.file_type} />
        ) : loading ? (
          <div className="flex items-center justify-center h-full w-full">
            <BrandLoader size={28} />
          </div>
        ) : !documentData ? (
          <div className="flex flex-col items-center justify-center text-center p-4">
            <span className="text-xs font-semibold text-slate-400">Không có bản xem trước</span>
          </div>
        ) : (
          <div className="origin-top h-fit" style={{ zoom: previewZoom }}>
            <div className="shadow-[0_4px_16px_rgba(0,0,0,0.06)] rounded bg-white overflow-hidden pointer-events-none">
              <CvDocumentPreview document={documentData} rendererKey={version.template_renderer_key} />
            </div>
          </div>
        )}

        {/* Hover overlay với nút thao tác nằm ở GÓC DƯỚI GIỮA, giữ trạng thái hiển thị khi mở menu */}
        {!loading && (
          <div
            onClick={handleCardClick}
            className={[
              'absolute inset-0 bg-gradient-to-t from-black/45 via-black/15 to-transparent flex items-end justify-center pb-3 transition-opacity duration-200',
              (hovered || isMenuOpen) ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none',
            ].join(' ')}
          >
            <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  handleDownload()
                }}
                className="flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-bold text-black hover:text-[var(--brand-primary)] transition shadow-sm cursor-pointer border border-slate-100 hover:scale-105"
                style={{ backgroundColor: '#ffffff' }}
              >
                <DownloadIcon /> Xem
              </button>
              {!isUploaded && <Link
                to={`/cv/${cv.public_id}/chinh-sua`}
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-bold text-black hover:text-[var(--brand-primary)] transition shadow-sm cursor-pointer border border-slate-100 hover:scale-105"
                style={{ backgroundColor: '#ffffff' }}
              >
                <PencilIcon /> Sửa
              </Link>}
              <Menu
                items={dropdownMenuItems}
                open={isMenuOpen}
                onOpenChange={setIsMenuOpen}
                trigger={(
                  <button
                    type="button"
                    aria-label="Thao tác CV"
                    onClick={(e) => e.stopPropagation()}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-black hover:text-[var(--brand-primary)] transition shadow-sm cursor-pointer border border-slate-100 hover:scale-105"
                    style={{ backgroundColor: '#ffffff' }}
                  >
                    <EllipsisIcon className="text-base" />
                  </button>
                )}
              />
            </div>
          </div>
        )}
      </div>

      {/* Thông tin tiêu đề */}
      <div className="space-y-1 px-0.5">
        <h4 className="truncate text-sm font-bold text-slate-800">
          {actions.title}
        </h4>
        <p className="text-xs text-slate-400">
          Cập nhật {formattedDate}
        </p>
        <CvRecruiterSearchSwitch cv={cv} />
        {cv.recruiter_searchable && <RecruiterProfileButton cv={cv} className="mt-1" />}
      </div>

      {/* Modal Rename */}
      <Dialog
        title="Đổi tên CV"
        open={actions.rename.open}
        onClose={actions.rename.close}
        footer={(
          <>
            <Button onClick={actions.rename.close}>Hủy</Button>
            <Button variant="primary" onClick={actions.rename.submit}>Lưu lại</Button>
          </>
        )}
      >
        <div className="py-2.5">
          <p className="mb-2 text-xs font-semibold text-slate-500">Tên CV mới</p>
          <Input
            value={actions.rename.value}
            onChange={(e) => actions.rename.setValue(e.target.value)}
            placeholder="Nhập tên CV..."
            onKeyDown={(e) => { if (e.key === 'Enter') actions.rename.submit() }}
            maxLength={255}
            aria-label={m.candidate_cv_rename_input_label()}
          />
        </div>
      </Dialog>

      <ConfirmActionModal
        title="Xóa CV"
        open={actions.deleteConfirmation.open}
        onCancel={actions.deleteConfirmation.close}
        onConfirm={actions.deleteConfirmation.submit}
        confirmLoading={actions.deleteConfirmation.pending}
        confirmText="Xóa"
        danger
      >
        <p>Bạn có chắc muốn xóa CV <strong>{actions.title}</strong> không?</p>
        <p className="mt-1">CV, bản nháp, liên kết chia sẻ và file xuất sẽ bị xóa vĩnh viễn và không thể hoàn tác.</p>
      </ConfirmActionModal>
    </div>
  )
}
