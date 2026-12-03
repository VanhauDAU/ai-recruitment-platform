import { useQuery } from '@tanstack/react-query'
import { getSharedCvFile, getUploadedCvFile } from '../api/cv.api'
import { cvKeys } from '../api/cv.keys'

/**
 * Tệp gốc (PDF; DOCX đã được máy chủ đổi sang PDF) của một CV tải lên, dạng Blob.
 * Chủ CV đọc theo `publicId`; người xem link chia sẻ đọc theo `shareToken`.
 * Nguồn khác (vd. nhà tuyển dụng đọc tệp của một hồ sơ) truyền `source = { queryKey, load }`.
 */
export function useUploadedCvFile({ publicId, shareToken, source }) {
  const own = shareToken
    ? { queryKey: cvKeys.sharedSourceFile(shareToken), load: () => getSharedCvFile(shareToken) }
    : { queryKey: cvKeys.sourceFile(publicId), load: () => getUploadedCvFile(publicId) }
  const { queryKey, load } = source || own
  return useQuery({ queryKey, queryFn: load, staleTime: Infinity })
}
