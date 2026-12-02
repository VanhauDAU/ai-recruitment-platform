import { useState } from 'react'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import { COMPANY_GALLERY_LIMIT, validateCompanyImage } from './company-form'

const NO_IDS = []

/**
 * Tệp chờ gửi cùng form công ty: logo, ảnh thư viện mới, ảnh cũ đánh dấu xoá và giấy tờ chứng
 * minh tên thương mại (tệp hoặc website). Chỉ giữ `File`; URL xem trước do nơi hiển thị tạo và
 * thu hồi (`useObjectUrls`). `uploadState` là trạng thái phiên tải lên đang chạy.
 */
export function useCompanyUploads({ company, pendingRequest }) {
  const initialDeletions = pendingRequest?.changes?.gallery_deletions || NO_IDS
  const [logoFile, setLogoFile] = useState(null)
  const [galleryFiles, setGalleryFiles] = useState([])
  const [galleryDeletionIds, setGalleryDeletionIds] = useState(initialDeletions)
  const [tradeProof, setTradeProof] = useState(null)
  const [uploadState, setUploadState] = useState(null)
  const existingCount = (company?.images?.length || 0) - galleryDeletionIds.length
  const pendingCount = pendingRequest?.media_previews?.gallery_additions?.length || 0
  const deletionsChanged = JSON.stringify([...galleryDeletionIds].sort()) !== JSON.stringify([...initialDeletions].sort())

  function chooseLogo(file) {
    const error = validateCompanyImage(file)
    if (error) {
      message.error(error)
      return false
    }
    setLogoFile(file)
    return true
  }

  function addGalleryFiles(files) {
    const available = Math.max(0, COMPANY_GALLERY_LIMIT - existingCount - pendingCount - galleryFiles.length)
    const valid = []
    for (const file of files.slice(0, available)) {
      const error = validateCompanyImage(file)
      if (error) message.error(`${file.name}: ${error}`)
      else valid.push(file)
    }
    if (files.length > available) message.warning(m.employer_company_form_gallery_limit())
    if (valid.length) setGalleryFiles((current) => [...current, ...valid])
  }

  return {
    logoFile,
    chooseLogo,
    clearLogo: () => setLogoFile(null),
    galleryFiles,
    addGalleryFiles,
    removeGalleryFile: (index) => setGalleryFiles((current) => current.filter((_, item) => item !== index)),
    galleryDeletionIds,
    deleteGalleryImage: (id) => setGalleryDeletionIds((current) => (current.includes(id) ? current : [...current, id])),
    galleryCount: existingCount + pendingCount + galleryFiles.length,
    tradeProof,
    setTradeProof,
    uploadState,
    setUploadState,
    hasChanges: Boolean(logoFile || galleryFiles.length || deletionsChanged || tradeProof),
  }
}
