import { useQuery } from '@tanstack/react-query'
import { getSharedCvFile, getUploadedCvFile } from '../api/cv.api'
import { cvKeys } from '../api/cv.keys'

export function useUploadedCvFile({ publicId, shareToken, source }) {
  const own = shareToken
    ? { queryKey: cvKeys.sharedSourceFile(shareToken), load: () => getSharedCvFile(shareToken) }
    : { queryKey: cvKeys.sourceFile(publicId), load: () => getUploadedCvFile(publicId) }
  const { queryKey, load } = source || own
  return useQuery({ queryKey, queryFn: load, staleTime: Infinity })
}
